import {
  signInWithGoogle,
  signInWithEmail,
  signUpWithEmail,
  sendPasswordReset,
  translateFirebaseError,
} from '../sync.js?v=11';
import {
  openSheet,
  createSegmentedControl,
  showToast,
} from '../ui.js?v=11';

const GOOGLE_G_SVG = `
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
    <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"/>
    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"/>
  </svg>
`;

export function openAuthSheet({ onSignedIn } = {}) {
  let mode = 'signin'; // 'signin' | 'signup'
  let busy = false;

  openSheet({
    title: 'Cloud Sync',
    hidePrimary: true,
    onRenderBody(bodyEl, handle) {
      bodyEl.innerHTML = `
        <div class="sheet-pad">
          <p class="row-sub" style="text-align:center; margin:0 0 16px;">
            Sign in to back up and sync your finances across devices in real time.
          </p>
          <button type="button" class="google-btn" data-auth-google>
            ${GOOGLE_G_SVG}
            <span>Continue with Google</span>
          </button>

          <div class="auth-divider"><span>or</span></div>

          <div data-auth-seg style="margin-bottom:14px;"></div>
        </div>

        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="auth-email">Email</label>
            <input id="auth-email" type="email" class="form-control" placeholder="you@example.com" autocomplete="email" autocapitalize="none">
          </div>
          <div class="form-row">
            <label class="form-label" for="auth-pass">Password</label>
            <input id="auth-pass" type="password" class="form-control" placeholder="Required" autocomplete="current-password">
          </div>
          <div class="form-row" data-confirm-row style="display:none;">
            <label class="form-label" for="auth-confirm">Confirm</label>
            <input id="auth-confirm" type="password" class="form-control" placeholder="Re-enter password" autocomplete="new-password">
          </div>
        </div>

        <div class="section-footer section-footer-error" data-auth-error style="min-height:22px;"></div>

        <div class="sheet-pad" style="margin-top:8px;">
          <button type="button" class="btn-primary" data-auth-submit>Sign In</button>
          <button type="button" class="btn-plain" data-auth-forgot style="margin-top:6px;">Forgot Password?</button>
        </div>
      `;

      const googleBtn = bodyEl.querySelector('[data-auth-google]');
      const segMount = bodyEl.querySelector('[data-auth-seg]');
      const emailInput = bodyEl.querySelector('#auth-email');
      const passInput = bodyEl.querySelector('#auth-pass');
      const confirmRow = bodyEl.querySelector('[data-confirm-row]');
      const confirmInput = bodyEl.querySelector('#auth-confirm');
      const errorEl = bodyEl.querySelector('[data-auth-error]');
      const submitBtn = bodyEl.querySelector('[data-auth-submit]');
      const forgotBtn = bodyEl.querySelector('[data-auth-forgot]');

      const setBusy = (next) => {
        busy = next;
        googleBtn.disabled = next;
        submitBtn.disabled = next;
        submitBtn.textContent = next
          ? (mode === 'signup' ? 'Creating Account…' : 'Signing In…')
          : (mode === 'signup' ? 'Create Account' : 'Sign In');
      };

      const seg = createSegmentedControl({
        options: [
          { value: 'signin', label: 'Sign In' },
          { value: 'signup', label: 'Create Account' },
        ],
        value: 'signin',
        ariaLabel: 'Authentication mode',
        onChange(val) {
          mode = val;
          confirmRow.style.display = val === 'signup' ? 'flex' : 'none';
          forgotBtn.style.display = val === 'signin' ? 'inline-flex' : 'none';
          passInput.setAttribute('autocomplete', val === 'signup' ? 'new-password' : 'current-password');
          errorEl.textContent = '';
          setBusy(false);
        },
      });
      segMount.appendChild(seg.el);

      googleBtn.addEventListener('click', async () => {
        if (busy) return;
        errorEl.textContent = '';
        setBusy(true);
        try {
          const user = await signInWithGoogle();
          if (user) {
            handle.close(true);
            showToast(`Signed in as ${user.email || 'Google user'}`);
            if (onSignedIn) onSignedIn(user);
          }
        } catch (err) {
          errorEl.textContent = translateFirebaseError(err);
          setBusy(false);
        }
      });

      const submitForm = async () => {
        if (busy) return;
        const email = emailInput.value.trim();
        const pass = passInput.value;
        errorEl.textContent = '';

        if (!email || !email.includes('@')) {
          errorEl.textContent = 'Please enter a valid email address.';
          return;
        }
        if (pass.length < 6) {
          errorEl.textContent = 'Password must be at least 6 characters.';
          return;
        }
        if (mode === 'signup' && pass !== confirmInput.value) {
          errorEl.textContent = 'Passwords do not match.';
          return;
        }

        setBusy(true);
        try {
          const user = mode === 'signup'
            ? await signUpWithEmail(email, pass)
            : await signInWithEmail(email, pass);
          handle.close(true);
          showToast(mode === 'signup' ? 'Account created & syncing' : `Signed in as ${user.email}`);
          if (onSignedIn) onSignedIn(user);
        } catch (err) {
          errorEl.textContent = translateFirebaseError(err);
          setBusy(false);
        }
      };

      submitBtn.addEventListener('click', submitForm);
      confirmInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submitForm();
      });
      passInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && mode === 'signin') submitForm();
      });

      forgotBtn.addEventListener('click', async () => {
        if (busy) return;
        const email = emailInput.value.trim();
        errorEl.textContent = '';
        if (!email || !email.includes('@')) {
          errorEl.textContent = 'Enter your email above to receive a reset link.';
          emailInput.focus();
          return;
        }
        try {
          await sendPasswordReset(email);
          showToast('Password reset email sent');
        } catch (err) {
          errorEl.textContent = translateFirebaseError(err);
        }
      });
    },
  });
}
