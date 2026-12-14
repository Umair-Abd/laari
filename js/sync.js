import { validateBackup } from './model.js?v=11';
import {
  getState,
  onLocalMutation,
  applyRemoteState,
  eraseAll,
} from './store.js?v=11';
import { loadFirebase, isFirebaseConfigured } from './firebase.js?v=11';

const DIRTY_KEY = 'ledger.syncDirty';
const PUSH_DEBOUNCE_MS = 800;

let syncState = {
  status: 'signed-out', // 'signed-out' | 'connecting' | 'syncing' | 'synced' | 'offline' | 'error'
  user: null,
  lastSyncedAt: null,
  error: null,
};

const syncListeners = new Set();
let fbCtx = null;
let unsubSnapshot = null;
let pushTimer = null;
let initialized = false;

function notifySync() {
  for (const fn of syncListeners) {
    try {
      fn(syncState);
    } catch (err) {
      console.error('Sync subscriber error:', err);
    }
  }
}

function setSyncState(patch) {
  syncState = { ...syncState, ...patch };
  notifySync();
}

export function getSyncStatus() {
  return syncState;
}

export function subscribeSync(fn) {
  syncListeners.add(fn);
  return () => syncListeners.delete(fn);
}

function setDirtyFlag(val) {
  try {
    if (val) localStorage.setItem(DIRTY_KEY, '1');
    else localStorage.removeItem(DIRTY_KEY);
  } catch {
    // ignore
  }
}

function isDirtyFlag() {
  try {
    return localStorage.getItem(DIRTY_KEY) === '1';
  } catch {
    return false;
  }
}

// Strip undefined values recursively (Firestore rejects undefined fields)
function stripUndefined(val) {
  if (Array.isArray(val)) return val.map(stripUndefined);
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out;
  }
  return val;
}

function serializeForCloud(state) {
  return stripUndefined({
    version: 2,
    settings: state.settings,
    settingsUpdatedAt: state.settingsUpdatedAt || '',
    accounts: state.accounts || [],
    categories: state.categories || [],
    transactions: state.transactions || [],
    budgets: state.budgets || [],
    goals: state.goals || [],
    debts: state.debts || [],
    loans: state.loans || [],
    tombstones: state.tombstones || {},
    syncedAt: new Date().toISOString(),
  });
}

export function translateFirebaseError(err) {
  const code = err?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in Firebase Auth settings.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in was cancelled.';
  }
  if (code === 'auth/network-request-failed' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return 'No internet connection. Changes are saved on this device.';
  }
  if (code === 'permission-denied') {
    return 'Firestore permission denied. Check Security Rules.';
  }
  return err?.message || 'Sync error occurred.';
}

async function ensureFirebase() {
  if (!fbCtx) {
    fbCtx = await loadFirebase();
  }
  return fbCtx;
}

function getUserDocRef(ctx, uid) {
  return ctx.fsMod.doc(ctx.db, 'users', uid, 'ledger', 'state');
}

async function pushLocalToCloud() {
  if (!syncState.user || !fbCtx) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setDirtyFlag(true);
    setSyncState({ status: 'offline', error: null });
    return false;
  }

  setSyncState({ status: 'syncing', error: null });
  try {
    const ref = getUserDocRef(fbCtx, syncState.user.uid);
    const payload = serializeForCloud(getState());
    await fbCtx.fsMod.setDoc(ref, payload);
    setDirtyFlag(false);
    setSyncState({ status: 'synced', lastSyncedAt: new Date().toISOString(), error: null });
    return true;
  } catch (err) {
    setDirtyFlag(true);
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    setSyncState({
      status: isOffline ? 'offline' : 'error',
      error: isOffline ? null : translateFirebaseError(err),
    });
    return false;
  }
}

function schedulePush() {
  if (!syncState.user) return;
  setDirtyFlag(true);
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    pushLocalToCloud();
  }, PUSH_DEBOUNCE_MS);
}

async function handleSignedInUser(user) {
  if (unsubSnapshot) {
    unsubSnapshot();
    unsubSnapshot = null;
  }

  setSyncState({
    status: 'connecting',
    user: { uid: user.uid, email: user.email || '', displayName: user.displayName || '' },
    error: null,
  });

  try {
    const ctx = await ensureFirebase();
    const ref = getUserDocRef(ctx, user.uid);

    // 1. Initial fetch & merge
    const snap = await ctx.fsMod.getDoc(ref);
    if (snap.exists()) {
      const validated = validateBackup(snap.data());
      if (validated.ok) {
        const res = applyRemoteState(validated.state);
        if (res.localHadNewer || isDirtyFlag()) {
          await pushLocalToCloud();
        } else {
          setDirtyFlag(false);
          setSyncState({ status: 'synced', lastSyncedAt: new Date().toISOString(), error: null });
        }
      } else {
        await pushLocalToCloud();
      }
    } else {
      await pushLocalToCloud();
    }

    // 2. Real-time listener for changes from other devices
    unsubSnapshot = ctx.fsMod.onSnapshot(
      ref,
      (docSnap) => {
        if (!docSnap.exists()) return;
        if (docSnap.metadata.hasPendingWrites) return;
        const validated = validateBackup(docSnap.data());
        if (!validated.ok) return;
        const res = applyRemoteState(validated.state);
        if (res.localHadNewer) {
          schedulePush();
        } else {
          setDirtyFlag(false);
          setSyncState({ status: 'synced', lastSyncedAt: new Date().toISOString(), error: null });
        }
      },
      (err) => {
        setSyncState({ status: 'error', error: translateFirebaseError(err) });
      }
    );
  } catch (err) {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    setSyncState({
      status: isOffline ? 'offline' : 'error',
      error: isOffline ? null : translateFirebaseError(err),
    });
  }
}

function handleSignedOut() {
  if (pushTimer) {
    clearTimeout(pushTimer);
    pushTimer = null;
  }
  if (unsubSnapshot) {
    unsubSnapshot();
    unsubSnapshot = null;
  }
  setDirtyFlag(false);
  setSyncState({ status: 'signed-out', user: null, lastSyncedAt: null, error: null });
}

export async function initSync() {
  if (initialized || !isFirebaseConfigured()) return;
  initialized = true;

  onLocalMutation(() => {
    if (syncState.user) {
      schedulePush();
    }
  });

  window.addEventListener('online', () => {
    if (syncState.user && isDirtyFlag()) {
      pushLocalToCloud();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && syncState.user && isDirtyFlag()) {
      pushLocalToCloud();
    }
  });

  try {
    const ctx = await ensureFirebase();
    await ctx.authMod.getRedirectResult(ctx.auth).catch(() => {});
    ctx.authMod.onAuthStateChanged(ctx.auth, (user) => {
      if (user) {
        handleSignedInUser(user);
      } else {
        handleSignedOut();
      }
    });
  } catch {
    // Offline on boot — stay silent; local app continues normally
  }
}

export async function signInWithGoogle() {
  const ctx = await ensureFirebase();
  const provider = new ctx.authMod.GoogleAuthProvider();
  try {
    const res = await ctx.authMod.signInWithPopup(ctx.auth, provider);
    return res.user;
  } catch (err) {
    if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-environment') {
      await ctx.authMod.signInWithRedirect(ctx.auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signInWithEmail(email, password) {
  const ctx = await ensureFirebase();
  const res = await ctx.authMod.signInWithEmailAndPassword(ctx.auth, email.trim(), password);
  return res.user;
}

export async function signUpWithEmail(email, password) {
  const ctx = await ensureFirebase();
  const res = await ctx.authMod.createUserWithEmailAndPassword(ctx.auth, email.trim(), password);
  return res.user;
}

export async function sendPasswordReset(email) {
  const ctx = await ensureFirebase();
  await ctx.authMod.sendPasswordResetEmail(ctx.auth, email.trim());
}

export async function syncNow() {
  if (!syncState.user) return false;
  return pushLocalToCloud();
}

export async function signOutUser({ clearLocal = false } = {}) {
  try {
    const ctx = await ensureFirebase();
    await ctx.authMod.signOut(ctx.auth);
  } finally {
    handleSignedOut();
    if (clearLocal) {
      eraseAll();
    }
  }
}
