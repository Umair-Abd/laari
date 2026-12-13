import { ICONS } from './icons.js?v=6';
import { openAlert, escapeHTML } from './ui.js?v=6';

const LOCK_KEY = 'ledger.lock';
const PBKDF2_ITERATIONS = 150000;
const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return base64ToBytes(padded);
}

export function isCryptoAvailable() {
  return Boolean(globalThis.crypto && globalThis.crypto.subtle);
}

export async function isFaceIdAvailable() {
  try {
    if (!window.PublicKeyCredential || typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
      return false;
    }
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function loadLockConfig() {
  const defaults = {
    enabled: false,
    salt: null,
    hash: null,
    iterations: PBKDF2_ITERATIONS,
    faceId: null,
    requireAfter: 0,
  };
  try {
    const raw = localStorage.getItem(LOCK_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      ...defaults,
      enabled: Boolean(parsed.enabled && parsed.salt && parsed.hash),
      salt: parsed.salt || null,
      hash: parsed.hash || null,
      iterations: Number.isInteger(parsed.iterations) ? parsed.iterations : PBKDF2_ITERATIONS,
      faceId: parsed.faceId && parsed.faceId.credentialId ? { credentialId: parsed.faceId.credentialId } : null,
      requireAfter: [0, 60, 300, 900].includes(parsed.requireAfter) ? parsed.requireAfter : 0,
    };
  } catch {
    return defaults;
  }
}

export function saveLockConfig(cfg) {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function clearLockConfig() {
  try {
    localStorage.removeItem(LOCK_KEY);
  } catch {
    // ignore
  }
}

async function deriveHash(pin, saltBytes, iterations = PBKDF2_ITERATIONS) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return bytesToBase64(new Uint8Array(bits));
}

export async function setPasscode(pin) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hash = await deriveHash(pin, salt, PBKDF2_ITERATIONS);
  const prev = loadLockConfig();
  const next = {
    ...prev,
    enabled: true,
    salt: bytesToBase64(salt),
    hash,
    iterations: PBKDF2_ITERATIONS,
  };
  saveLockConfig(next);
  return next;
}

export async function verifyPasscode(pin) {
  const cfg = loadLockConfig();
  if (!cfg.enabled || !cfg.salt || !cfg.hash) return true;
  const computed = await deriveHash(pin, base64ToBytes(cfg.salt), cfg.iterations);
  return computed === cfg.hash;
}

export function disablePasscode() {
  clearLockConfig();
}

export function setRequireAfter(seconds) {
  const cfg = loadLockConfig();
  cfg.requireAfter = seconds;
  saveLockConfig(cfg);
  return cfg;
}

export async function enableFaceId() {
  const challenge = new Uint8Array(32);
  const userId = new Uint8Array(16);
  crypto.getRandomValues(challenge);
  crypto.getRandomValues(userId);

  const cred = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'Ledger' },
      user: { id: userId, name: 'ledger', displayName: 'Ledger' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'discouraged',
      },
      timeout: 60000,
    },
  });
  if (!cred || !cred.rawId) throw new Error('Face ID registration cancelled');
  const cfg = loadLockConfig();
  cfg.faceId = { credentialId: bytesToBase64Url(new Uint8Array(cred.rawId)) };
  saveLockConfig(cfg);
  return cfg;
}

export function disableFaceId() {
  const cfg = loadLockConfig();
  cfg.faceId = null;
  saveLockConfig(cfg);
  return cfg;
}

export async function authenticateFaceId() {
  const cfg = loadLockConfig();
  if (!cfg.faceId?.credentialId) return false;
  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [
        { type: 'public-key', id: base64UrlToBytes(cfg.faceId.credentialId) },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  });
  return true;
}

// --- Full-screen Lock & Passcode Prompt UI ---

let activeLockOverlay = null;
let privacyCoverEl = null;

export function isLockVisible() {
  return Boolean(activeLockOverlay);
}

export function showPrivacyCover() {
  if (privacyCoverEl) return;
  const shell = document.getElementById('app-shell');
  if (!shell) return;
  privacyCoverEl = document.createElement('div');
  privacyCoverEl.className = 'privacy-cover';
  privacyCoverEl.innerHTML = `<div class="onboarding-icon">${ICONS.chartBar}</div>`;
  shell.appendChild(privacyCoverEl);
}

export function hidePrivacyCover() {
  if (privacyCoverEl && privacyCoverEl.parentNode) {
    privacyCoverEl.parentNode.removeChild(privacyCoverEl);
  }
  privacyCoverEl = null;
}

function createPasscodeOverlay({
  title,
  subtitle = '',
  showCancel = false,
  showForgot = false,
  showFaceId = false,
  onDigitComplete,
  onCancel,
  onForgot,
  onFaceId,
}) {
  const shell = document.getElementById('app-shell');
  const overlay = document.createElement('div');
  overlay.className = 'lock-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');

  overlay.innerHTML = `
    <div class="lock-top-bar">
      ${showCancel ? '<button type="button" class="sheet-nav-btn" data-lock-cancel>Cancel</button>' : '<span></span>'}
    </div>
    <div class="lock-center">
      <div class="lock-icon">${ICONS.chartBar}</div>
      <div class="lock-title" data-lock-title>${escapeHTML(title)}</div>
      <div class="lock-sub" data-lock-sub>${escapeHTML(subtitle)}</div>
      <div class="lock-dots" data-lock-dots>
        <span class="lock-dot"></span>
        <span class="lock-dot"></span>
        <span class="lock-dot"></span>
        <span class="lock-dot"></span>
        <span class="lock-dot"></span>
        <span class="lock-dot"></span>
      </div>
      <div class="lock-pad" data-lock-pad>
        ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(
          (d) => `<button type="button" class="lock-key" data-key="${d}">${d}</button>`
        ).join('')}
        ${showFaceId
          ? `<button type="button" class="lock-key lock-key-aux" data-key="faceid" aria-label="Unlock with Face ID">${ICONS.faceId}</button>`
          : '<span></span>'}
        <button type="button" class="lock-key" data-key="0">0</button>
        <button type="button" class="lock-key lock-key-aux" data-key="back" aria-label="Delete">${ICONS.backspace}</button>
      </div>
    </div>
    <div class="lock-footer">
      ${showForgot ? '<button type="button" class="btn-plain" data-lock-forgot>Forgot Passcode?</button>' : ''}
    </div>
  `;

  shell.appendChild(overlay);

  let code = '';
  let busy = false;
  let lockoutUntil = 0;
  let lockoutTimer = null;

  const titleEl = overlay.querySelector('[data-lock-title]');
  const subEl = overlay.querySelector('[data-lock-sub]');
  const dotsEl = overlay.querySelector('[data-lock-dots]');
  const dots = Array.from(dotsEl.querySelectorAll('.lock-dot'));

  const renderDots = () => {
    dots.forEach((dot, i) => dot.classList.toggle('is-filled', i < code.length));
  };

  const setMessage = (t, s = '') => {
    if (t !== undefined) titleEl.textContent = t;
    subEl.textContent = s;
  };

  const shakeAndClear = (msg = '') => {
    code = '';
    renderDots();
    if (msg) subEl.textContent = msg;
    dotsEl.classList.remove('is-shaking');
    void dotsEl.offsetWidth;
    dotsEl.classList.add('is-shaking');
  };

  const startLockout = (seconds) => {
    lockoutUntil = Date.now() + seconds * 1000;
    const tick = () => {
      const rem = Math.ceil((lockoutUntil - Date.now()) / 1000);
      if (rem <= 0) {
        lockoutUntil = 0;
        clearInterval(lockoutTimer);
        lockoutTimer = null;
        subEl.textContent = '';
        return;
      }
      subEl.textContent = `Try again in ${rem}s`;
    };
    tick();
    lockoutTimer = setInterval(tick, 500);
  };

  const handleDigit = async (digit) => {
    if (busy || lockoutUntil > Date.now()) return;
    if (code.length >= 6) return;
    code += digit;
    renderDots();
    if (code.length === 6) {
      const submitted = code;
      busy = true;
      try {
        await onDigitComplete(submitted, api);
      } finally {
        busy = false;
      }
    }
  };

  const handleBack = () => {
    if (busy || lockoutUntil > Date.now()) return;
    if (code.length > 0) {
      code = code.slice(0, -1);
      renderDots();
    }
  };

  overlay.querySelector('[data-lock-pad]').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-key]');
    if (!btn) return;
    const k = btn.dataset.key;
    if (k === 'back') handleBack();
    else if (k === 'faceid') {
      if (onFaceId) onFaceId(api);
    } else {
      handleDigit(k);
    }
  });

  const cancelBtn = overlay.querySelector('[data-lock-cancel]');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
      api.destroy();
      if (onCancel) onCancel();
    });
  }

  const forgotBtn = overlay.querySelector('[data-lock-forgot]');
  if (forgotBtn) {
    forgotBtn.addEventListener('click', () => {
      if (onForgot) onForgot(api);
    });
  }

  const onKeyDown = (e) => {
    if (document.querySelector('.modal-layer-alert')) return;
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      handleDigit(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handleBack();
    } else if (e.key === 'Escape' && showCancel) {
      e.preventDefault();
      api.destroy();
      if (onCancel) onCancel();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  const api = {
    el: overlay,
    clear() {
      code = '';
      renderDots();
    },
    setMessage,
    shakeAndClear,
    startLockout,
    destroy() {
      document.removeEventListener('keydown', onKeyDown);
      if (lockoutTimer) clearInterval(lockoutTimer);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    },
  };

  return api;
}

export function showLockScreen({ onUnlock, onForgotErase } = {}) {
  if (activeLockOverlay) return;
  const cfg = loadLockConfig();
  if (!cfg.enabled) {
    hidePrivacyCover();
    if (onUnlock) onUnlock();
    return;
  }

  let failures = 0;

  activeLockOverlay = createPasscodeOverlay({
    title: 'Enter Passcode',
    showCancel: false,
    showForgot: true,
    showFaceId: Boolean(cfg.faceId?.credentialId),
    async onDigitComplete(pin, api) {
      const ok = await verifyPasscode(pin);
      if (ok) {
        activeLockOverlay = null;
        api.destroy();
        hidePrivacyCover();
        if (onUnlock) onUnlock();
      } else {
        failures += 1;
        if (failures >= MAX_ATTEMPTS) {
          failures = 0;
          api.shakeAndClear();
          api.startLockout(LOCKOUT_SECONDS);
        } else {
          api.shakeAndClear('Incorrect passcode');
        }
      }
    },
    async onFaceId(api) {
      try {
        const ok = await authenticateFaceId();
        if (ok) {
          activeLockOverlay = null;
          api.destroy();
          hidePrivacyCover();
          if (onUnlock) onUnlock();
        }
      } catch {
        // User cancelled or Face ID failed — stay on passcode pad
      }
    },
    onForgot(api) {
      openAlert({
        title: 'Reset Ledger?',
        message: 'Erase all data on this device to remove the passcode and start fresh?',
        topMost: true,
        buttons: [
          { label: 'Cancel', role: 'cancel' },
          {
            label: 'Erase All Data',
            role: 'destructive',
            onClick: () => {
              activeLockOverlay = null;
              api.destroy();
              hidePrivacyCover();
              if (onForgotErase) onForgotErase();
            },
          },
        ],
      });
    },
  });
}

export function openPasscodeSetup({ onSuccess, onCancel } = {}) {
  let firstPin = null;
  createPasscodeOverlay({
    title: 'Create a Passcode',
    subtitle: 'Enter a 6-digit passcode',
    showCancel: true,
    async onDigitComplete(pin, api) {
      if (!firstPin) {
        firstPin = pin;
        api.clear();
        api.setMessage('Confirm Passcode', 'Re-enter your 6-digit passcode');
      } else if (pin === firstPin) {
        await setPasscode(pin);
        api.destroy();
        if (onSuccess) onSuccess();
      } else {
        firstPin = null;
        api.setMessage('Create a Passcode', '');
        api.shakeAndClear("Passcodes didn't match");
      }
    },
    onCancel,
  });
}

export function openPasscodeVerify({ title = 'Enter Current Passcode', onSuccess, onCancel } = {}) {
  let failures = 0;
  createPasscodeOverlay({
    title,
    showCancel: true,
    async onDigitComplete(pin, api) {
      const ok = await verifyPasscode(pin);
      if (ok) {
        api.destroy();
        if (onSuccess) onSuccess();
      } else {
        failures += 1;
        if (failures >= MAX_ATTEMPTS) {
          failures = 0;
          api.shakeAndClear();
          api.startLockout(LOCKOUT_SECONDS);
        } else {
          api.shakeAndClear('Incorrect passcode');
        }
      }
    },
    onCancel,
  });
}
