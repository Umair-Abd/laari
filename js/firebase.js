// Lazy-loaded Firebase Modular SDK (v11.10.0) over official Google CDN.
// Fails gracefully when offline so Ledger always works locally.

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBdDjvpTty1Aac-r-t6he_ijaBQW76Wyzk',
  authDomain: 'laari-1806d.firebaseapp.com',
  projectId: 'laari-1806d',
  storageBucket: 'laari-1806d.firebasestorage.app',
  messagingSenderId: '104957429451',
  appId: '1:104957429451:web:94b55c6043492be8ee3d4e',
};

const SDK_VERSION = '11.10.0';
const APP_URL = `https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-app.js`;
const AUTH_URL = `https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-auth.js`;
const FS_URL = `https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-firestore.js`;

let loadPromise = null;

export function isFirebaseConfigured() {
  return Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.appId);
}

export async function loadFirebase() {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase is not configured.');
  }
  if (!loadPromise) {
    loadPromise = (async () => {
      const [appMod, authMod, fsMod] = await Promise.all([
        import(APP_URL),
        import(AUTH_URL),
        import(FS_URL),
      ]);
      const app = appMod.getApps().length > 0
        ? appMod.getApp()
        : appMod.initializeApp(FIREBASE_CONFIG);
      const auth = authMod.getAuth(app);
      const db = fsMod.getFirestore(app);
      return { app, auth, db, authMod, fsMod };
    })().catch((err) => {
      loadPromise = null;
      throw err;
    });
  }
  return loadPromise;
}
