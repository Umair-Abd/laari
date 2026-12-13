import { getCurrencySymbol } from '../model.js?v=7';
import { getState, setSettings, loadSampleData } from '../store.js?v=7';
import { ICONS } from '../icons.js?v=7';
import { escapeHTML } from '../ui.js?v=7';
import { openCurrencySheet } from '../sheets/currency.js?v=7';
import { openAuthSheet } from '../sheets/auth.js?v=7';

let rootEl = null;

export function mountOnboarding(el) {
  rootEl = el;
  rootEl.innerHTML = `
    <div>
      <div class="onboarding-hero">
        <div class="onboarding-icon">${ICONS.chartBar}</div>
        <h1 class="onboarding-title">Welcome to Ledger</h1>
      </div>

      <div class="onboarding-features">
        <div class="onboarding-feat">
          <div class="onboarding-feat-icon" style="background:var(--ios-blue-tint); color:var(--ios-blue);">${ICONS.list}</div>
          <div>
            <div class="onboarding-feat-title">Track every transaction</div>
            <div class="onboarding-feat-desc">Log expenses, income, transfers, and recurring bills effortlessly.</div>
          </div>
        </div>
        <div class="onboarding-feat">
          <div class="onboarding-feat-icon" style="background:var(--ios-green-tint); color:var(--ios-green);">${ICONS.gauge}</div>
          <div>
            <div class="onboarding-feat-title">Set smart budgets</div>
            <div class="onboarding-feat-desc">Watch monthly limits and category pacing at a glance.</div>
          </div>
        </div>
        <div class="onboarding-feat">
          <div class="onboarding-feat-icon" style="background:var(--ios-indigo-tint); color:var(--ios-indigo);">${ICONS.lock}</div>
          <div>
            <div class="onboarding-feat-title">Private &amp; optional sync</div>
            <div class="onboarding-feat-desc">Works offline on your device, with optional encrypted-transport cloud sync.</div>
          </div>
        </div>
      </div>

      <div class="onboarding-currency">
        <div class="inset-group">
          <button type="button" class="list-row list-row-tap no-glyph" data-action="pick-currency">
            <div class="row-main">
              <div class="row-title">Currency</div>
            </div>
            <div class="row-trail">
              <span class="row-value" data-currency-val></span>
              <span class="row-chevron">${ICONS.chevronRight}</span>
            </div>
          </button>
        </div>
      </div>
    </div>

    <div class="onboarding-actions">
      <button type="button" class="btn-primary" data-action="continue">Continue</button>
      <button type="button" class="btn-plain" data-action="sample">Explore with Sample Data</button>
      <button type="button" class="btn-plain" data-action="signin-restore">Sign In to Restore Sync</button>
    </div>
  `;

  rootEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'pick-currency') {
      const cur = getState().settings.currency;
      openCurrencySheet(cur, (code) => {
        setSettings({ currency: code });
      });
    } else if (action === 'continue') {
      setSettings({ onboarded: true });
    } else if (action === 'sample') {
      loadSampleData();
    } else if (action === 'signin-restore') {
      openAuthSheet({
        onSignedIn() {
          setSettings({ onboarded: true });
        },
      });
    }
  });
}

export function updateOnboarding(state) {
  if (!rootEl) return;
  const valEl = rootEl.querySelector('[data-currency-val]');
  if (valEl) {
    const code = state.settings.currency;
    const sym = getCurrencySymbol(code);
    valEl.textContent = sym === code ? code : `${code} (${sym})`;
  }
}
