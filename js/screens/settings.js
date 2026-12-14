import {
  accountBalance,
  formatMoney,
  toCSV,
  validateBackup,
  todayISO,
  ordinalDay,
  rateFor,
} from '../model.js?v=12';
import {
  getState,
  getDerived,
  setSettings,
  replaceState,
  loadSampleData,
  eraseAll,
} from '../store.js?v=12';
import { refreshRates } from '../rates.js?v=12';
import {
  isCryptoAvailable,
  isFaceIdAvailable,
  loadLockConfig,
  disablePasscode,
  setRequireAfter,
  enableFaceId,
  disableFaceId,
  openPasscodeSetup,
  openPasscodeVerify,
} from '../lock.js?v=12';
import { ICONS } from '../icons.js?v=12';
import {
  setupNavScroll,
  PushNavigator,
  createSegmentedControl,
  createSwitch,
  openAlert,
  openActionSheet,
  showToast,
  exportFile,
  escapeHTML,
  glyphHTML,
} from '../ui.js?v=12';
import { openCurrencySheet } from '../sheets/currency.js?v=12';
import { openAccountSheet } from '../sheets/account.js?v=12';
import { openCategorySheet } from '../sheets/category.js?v=12';
import { openManualRateSheet } from '../sheets/rate.js?v=12';
import { openAuthSheet } from '../sheets/auth.js?v=12';
import { getSyncStatus, subscribeSync, syncNow, signOutUser } from '../sync.js?v=12';

let bodyEl = null;
let pushNav = null;
let fileInputEl = null;

const THEME_LABELS = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

const REQUIRE_AFTER_OPTIONS = [
  { value: 0, label: 'Immediately' },
  { value: 60, label: 'After 1 minute' },
  { value: 300, label: 'After 5 minutes' },
  { value: 900, label: 'After 15 minutes' },
];

export function resetSettingsNav() {
  if (pushNav) pushNav.popAll();
}

function pushAppearancePage() {
  let listEl = null;
  const render = (state) => {
    if (!listEl) return;
    const current = state.settings.theme;
    const options = [
      { value: 'system', label: 'System' },
      { value: 'light', label: 'Light' },
      { value: 'dark', label: 'Dark' },
    ];
    listEl.innerHTML = options
      .map(
        (opt) => `
      <button type="button" class="list-row list-row-tap no-glyph" data-theme-opt="${opt.value}">
        <div class="row-main"><div class="row-title">${opt.label}</div></div>
        <div class="row-trail">${current === opt.value ? `<span class="row-check">${ICONS.checkmark}</span>` : ''}</div>
      </button>
    `
      )
      .join('');
  };

  pushNav.push({
    title: 'Appearance',
    backTitle: 'Settings',
    onMount(scrollEl) {
      scrollEl.innerHTML = `
        <div class="inset-group" data-theme-list></div>
        <div class="section-footer">System automatically matches your device appearance.</div>
      `;
      listEl = scrollEl.querySelector('[data-theme-list]');
      listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-theme-opt]');
        if (!btn) return;
        setSettings({ theme: btn.dataset.themeOpt });
      });
      render(getState());
    },
    onUpdate: render,
  });
}

function pushBudgetStartDayPage() {
  let listEl = null;
  const render = (state) => {
    if (!listEl) return;
    const curDay = state.settings.budgetStartDay || 1;
    const items = [];
    for (let d = 1; d <= 28; d += 1) {
      const label = d === 1 ? '1st (Calendar Month)' : ordinalDay(d);
      items.push(`
        <button type="button" class="list-row list-row-tap no-glyph" data-start-day="${d}">
          <div class="row-main"><div class="row-title">${label}</div></div>
          <div class="row-trail">${curDay === d ? `<span class="row-check">${ICONS.checkmark}</span>` : ''}</div>
        </button>
      `);
    }
    listEl.innerHTML = items.join('');
  };

  pushNav.push({
    title: 'Month Starts On',
    backTitle: 'Settings',
    onMount(scrollEl) {
      scrollEl.innerHTML = `
        <div class="section-footer" style="padding-top:0; padding-bottom:12px;">Budgets and monthly totals run from this day — e.g. your payday.</div>
        <div class="inset-group" data-day-list></div>
      `;
      listEl = scrollEl.querySelector('[data-day-list]');
      listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-start-day]');
        if (!btn) return;
        const d = Number(btn.dataset.startDay);
        setSettings({ budgetStartDay: d });
        showToast(`Month starts on the ${ordinalDay(d)}`);
      });
      render(getState());
    },
    onUpdate: render,
  });
}

function pushExchangeRatesPage() {
  let contentEl = null;
  const render = (state) => {
    if (!contentEl) return;
    const derived = getDerived();
    const main = state.settings.currency;
    const usedSet = new Set();
    for (const a of state.accounts) {
      if (a.currency && a.currency !== main) usedSet.add(a.currency);
    }
    for (const d of state.debts || []) {
      if (d.currency && d.currency !== main) usedSet.add(d.currency);
    }
    for (const l of state.loans || []) {
      if (l.currency && l.currency !== main) usedSet.add(l.currency);
    }
    const usedCodes = Array.from(usedSet).sort();

    let statusText = 'Using approximate built-in rates';
    if (derived.ratesInfo.source === 'live' && derived.ratesInfo.fetchedAt) {
      try {
        const dt = new Date(derived.ratesInfo.fetchedAt);
        statusText = `Last updated ${dt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`;
      } catch {
        statusText = 'Live exchange rates loaded';
      }
    }

    const rowsHTML = usedCodes.length === 0
      ? `<div class="list-row no-glyph"><div class="row-main"><div class="row-sub">All your accounts and debts use ${escapeHTML(main)}. Add a foreign-currency account to view or override its rate.</div></div></div>`
      : usedCodes
          .map((code) => {
            const isManual = Boolean(state.settings.manualRates?.[code]);
            const r = rateFor(code, { main, usdRates: derived.usdRates, manualRates: state.settings.manualRates });
            return `
              <button type="button" class="list-row list-row-tap no-glyph" data-edit-rate="${escapeHTML(code)}">
                <div class="row-main">
                  <div class="row-title-row">
                    <span class="row-title tabular">1 ${escapeHTML(code)} = ${r.toFixed(4)} ${escapeHTML(main)}</span>
                    ${isManual ? '<span class="status-pill is-blue">Manual</span>' : ''}
                  </div>
                </div>
                <div class="row-trail"><span class="row-chevron">${ICONS.chevronRight}</span></div>
              </button>
            `;
          })
          .join('');

    contentEl.innerHTML = `
      <div class="inset-group">
        <div class="list-row no-glyph">
          <div class="row-main">
            <div class="row-title">Status</div>
            <div class="row-sub">${escapeHTML(statusText)}</div>
          </div>
        </div>
        <button type="button" class="list-row list-row-tap no-glyph row-primary-link" data-refresh-rates>
          <div class="row-main"><div class="row-title" style="color:var(--ios-blue);">Update Now</div></div>
        </button>
      </div>

      <div class="section-header">Active Currencies</div>
      <div class="inset-group">${rowsHTML}</div>
      <div class="section-footer">
        Tap a currency to set a manual override.
        <br>
        <a class="ext-link" href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a>
      </div>
    `;
  };

  pushNav.push({
    title: 'Exchange Rates',
    backTitle: 'Settings',
    onMount(scrollEl) {
      contentEl = scrollEl;
      scrollEl.addEventListener('click', async (e) => {
        if (e.target.closest('[data-refresh-rates]')) {
          await refreshRates({ force: true });
          render(getState());
          return;
        }
        const rateBtn = e.target.closest('[data-edit-rate]');
        if (rateBtn) {
          openManualRateSheet(rateBtn.dataset.editRate);
        }
      });
      render(getState());
    },
    onUpdate: render,
  });
}

function pushSecurityPage() {
  let contentEl = null;
  let faceIdSupported = false;

  const render = () => {
    if (!contentEl) return;
    const cryptoOk = isCryptoAvailable();
    const cfg = loadLockConfig();

    contentEl.innerHTML = `
      ${!cryptoOk ? '<div class="section-footer section-footer-error" style="padding-top:0; padding-bottom:12px;">Requires HTTPS (secure context) to enable app lock.</div>' : ''}
      <div class="inset-group">
        <div class="form-row">
          <span class="form-label" style="flex:1;">Require Passcode</span>
          <div data-passcode-sw></div>
        </div>
        ${
          cfg.enabled
            ? `
          <button type="button" class="list-row list-row-tap no-glyph inset-16" data-change-passcode>
            <div class="row-main"><div class="row-title" style="color:var(--ios-blue);">Change Passcode</div></div>
          </button>
        `
            : ''
        }
      </div>

      ${
        cfg.enabled
          ? `
        <div class="spacer-16"></div>
        <div class="inset-group">
          ${
            faceIdSupported
              ? `
            <div class="form-row">
              <span class="form-label" style="flex:1;">Unlock with Face ID</span>
              <div data-faceid-sw></div>
            </div>
          `
              : ''
          }
          <div class="form-row">
            <label class="form-label" for="lock-timeout" style="min-width:130px;">Require Passcode</label>
            <select id="lock-timeout" class="form-control">
              ${REQUIRE_AFTER_OPTIONS.map(
                (o) => `<option value="${o.value}" ${o.value === cfg.requireAfter ? 'selected' : ''}>${o.label}</option>`
              ).join('')}
            </select>
          </div>
        </div>
      `
          : ''
      }

      <div class="section-footer">This lock keeps others out of the app. Data on this device isn't encrypted.</div>
    `;

    const passSw = createSwitch({
      checked: cfg.enabled,
      disabled: !cryptoOk,
      ariaLabel: 'Require Passcode',
      onChange(next, ctrl) {
        if (next) {
          ctrl.setChecked(false);
          openPasscodeSetup({
            onSuccess: () => {
              showToast('Passcode enabled');
              render();
              updateSettings(getState());
            },
          });
        } else {
          ctrl.setChecked(true);
          openPasscodeVerify({
            title: 'Turn Off Passcode',
            onSuccess: () => {
              disablePasscode();
              showToast('Passcode disabled');
              render();
              updateSettings(getState());
            },
          });
        }
      },
    });
    contentEl.querySelector('[data-passcode-sw]').appendChild(passSw.el);

    const changeBtn = contentEl.querySelector('[data-change-passcode]');
    if (changeBtn) {
      changeBtn.addEventListener('click', () => {
        openPasscodeVerify({
          title: 'Enter Current Passcode',
          onSuccess: () => {
            openPasscodeSetup({
              onSuccess: () => {
                showToast('Passcode updated');
                render();
              },
            });
          },
        });
      });
    }

    const faceMount = contentEl.querySelector('[data-faceid-sw]');
    if (faceMount) {
      const fSw = createSwitch({
        checked: Boolean(cfg.faceId?.credentialId),
        ariaLabel: 'Unlock with Face ID',
        async onChange(next, ctrl) {
          if (next) {
            try {
              await enableFaceId();
              showToast('Face ID enabled');
              render();
            } catch {
              ctrl.setChecked(false);
              showToast('Face ID setup was cancelled');
            }
          } else {
            disableFaceId();
            showToast('Face ID disabled');
            render();
          }
        },
      });
      faceMount.appendChild(fSw.el);
    }

    const timeoutSel = contentEl.querySelector('#lock-timeout');
    if (timeoutSel) {
      timeoutSel.addEventListener('change', () => {
        setRequireAfter(Number(timeoutSel.value));
      });
    }
  };

  pushNav.push({
    title: 'Passcode & Face ID',
    backTitle: 'Settings',
    onMount(scrollEl) {
      contentEl = scrollEl;
      render();
      isFaceIdAvailable().then((ok) => {
        if (ok !== faceIdSupported) {
          faceIdSupported = ok;
          render();
        }
      });
    },
    onUpdate: render,
  });
}

function pushAccountsPage() {
  let listEl = null;
  const render = (state) => {
    if (!listEl) return;
    listEl.innerHTML = state.accounts
      .map((acc) => {
        const cur = acc.currency || state.settings.currency;
        const bal = accountBalance(state, acc.id);
        return `
          <button type="button" class="list-row list-row-tap" data-edit-acc="${escapeHTML(acc.id)}">
            ${glyphHTML(acc.emoji, acc.color, 34)}
            <div class="row-main">
              <div class="row-title">${escapeHTML(acc.name)}</div>
              <div class="row-sub" style="text-transform:capitalize;">${escapeHTML(acc.type)} · ${escapeHTML(cur)}</div>
            </div>
            <div class="row-trail">
              <span class="row-amount tabular">${escapeHTML(formatMoney(bal, cur))}</span>
              <span class="row-chevron">${ICONS.chevronRight}</span>
            </div>
          </button>
        `;
      })
      .join('');
  };

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'nav-icon-btn';
  addBtn.setAttribute('aria-label', 'Add account');
  addBtn.innerHTML = ICONS.plus;
  addBtn.addEventListener('click', () => openAccountSheet());

  pushNav.push({
    title: 'Accounts',
    backTitle: 'Settings',
    rightButton: addBtn,
    onMount(scrollEl) {
      scrollEl.innerHTML = `
        <div class="inset-group" data-accounts-list></div>
        <div class="spacer-16"></div>
        <div class="inset-group">
          <button type="button" class="list-row list-row-tap no-glyph row-primary-link" data-add-acc>
            <div class="row-main"><div class="row-title" style="color:var(--ios-blue);">Add Account</div></div>
          </button>
        </div>
      `;
      listEl = scrollEl.querySelector('[data-accounts-list]');
      listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-edit-acc]');
        if (!btn) return;
        const acc = getState().accounts.find((a) => a.id === btn.dataset.editAcc);
        if (acc) openAccountSheet(acc);
      });
      scrollEl.querySelector('[data-add-acc]').addEventListener('click', () => openAccountSheet());
      render(getState());
    },
    onUpdate: render,
  });
}

function pushCategoriesPage() {
  let listEl = null;
  let activeKind = 'expense';

  const render = (state) => {
    if (!listEl) return;
    const cats = state.categories.filter((c) => c.kind === activeKind);
    listEl.innerHTML = cats
      .map(
        (cat) => `
      <button type="button" class="list-row list-row-tap" data-edit-cat="${escapeHTML(cat.id)}">
        ${glyphHTML(cat.emoji, cat.color, 34)}
        <div class="row-main">
          <div class="row-title">${escapeHTML(cat.name)}</div>
          ${cat.isOther ? '<div class="row-sub">Default fallback category</div>' : ''}
        </div>
        <div class="row-trail">
          <span class="row-chevron">${ICONS.chevronRight}</span>
        </div>
      </button>
    `
      )
      .join('');
  };

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'nav-icon-btn';
  addBtn.setAttribute('aria-label', 'Add category');
  addBtn.innerHTML = ICONS.plus;
  addBtn.addEventListener('click', () => openCategorySheet({ kind: activeKind }));

  pushNav.push({
    title: 'Categories',
    backTitle: 'Settings',
    rightButton: addBtn,
    onMount(scrollEl) {
      scrollEl.innerHTML = `
        <div class="sheet-pad" style="margin-bottom:14px;" data-cat-seg></div>
        <div class="inset-group" data-cats-list></div>
        <div class="spacer-16"></div>
        <div class="inset-group">
          <button type="button" class="list-row list-row-tap no-glyph row-primary-link" data-add-cat>
            <div class="row-main"><div class="row-title" style="color:var(--ios-blue);">Add Category</div></div>
          </button>
        </div>
      `;
      const seg = createSegmentedControl({
        options: [
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income' },
        ],
        value: activeKind,
        ariaLabel: 'Category kind',
        onChange(val) {
          activeKind = val;
          render(getState());
        },
      });
      scrollEl.querySelector('[data-cat-seg]').appendChild(seg.el);
      listEl = scrollEl.querySelector('[data-cats-list]');
      listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-edit-cat]');
        if (!btn) return;
        const cat = getState().categories.find((c) => c.id === btn.dataset.editCat);
        if (cat) openCategorySheet({ existing: cat });
      });
      scrollEl.querySelector('[data-add-cat]').addEventListener('click', () => {
        openCategorySheet({ kind: activeKind });
      });
      render(getState());
    },
    onUpdate: render,
  });
}

export function mountSettings(panel) {
  pushNav = new PushNavigator(panel);

  panel.innerHTML = `
    <header class="nav-bar" data-nav>
      <div class="nav-bar-inner">
        <div></div>
        <div class="nav-inline-title">Settings</div>
        <div class="nav-right"></div>
      </div>
    </header>
    <div class="tab-scroll" data-scroll>
      <div class="large-title-wrap"><h1 class="large-title">Settings</h1></div>
      <div data-settings-body></div>
      <input type="file" accept=".json,application/json" style="display:none" data-restore-input>
    </div>
  `;

  const navEl = panel.querySelector('[data-nav]');
  const scrollEl = panel.querySelector('[data-scroll]');
  bodyEl = panel.querySelector('[data-settings-body]');
  fileInputEl = panel.querySelector('[data-restore-input]');
  setupNavScroll(scrollEl, navEl);

  subscribeSync(() => updateSettings(getState()));

  fileInputEl.addEventListener('change', async () => {
    const file = fileInputEl.files?.[0];
    fileInputEl.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = validateBackup(parsed);
      if (!result.ok) {
        openAlert({
          title: 'Invalid Backup',
          message: result.error,
          buttons: [{ label: 'OK', role: 'cancel' }],
        });
        return;
      }
      openAlert({
        title: 'Replace All Data?',
        message: `This will replace your current data with ${result.state.transactions.length} transactions and ${result.state.accounts.length} accounts from the backup.`,
        buttons: [
          { label: 'Cancel', role: 'cancel' },
          {
            label: 'Restore',
            role: 'destructive',
            onClick: () => {
              replaceState(result.state);
              showToast('Backup restored');
            },
          },
        ],
      });
    } catch {
      openAlert({
        title: 'Could Not Read File',
        message: 'Please select a valid Laari JSON backup file.',
        buttons: [{ label: 'OK', role: 'cancel' }],
      });
    }
  });

  bodyEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const state = getState();

    if (action === 'cloud-signin') {
      openAuthSheet();
    } else if (action === 'cloud-sync-now') {
      const ok = await syncNow();
      if (ok) showToast('Synced to cloud');
    } else if (action === 'cloud-signout') {
      openActionSheet({
        title: 'Sign Out of Cloud Sync?',
        message: 'Your synced data stays safely in the cloud.',
        actions: [
          {
            label: 'Sign Out (Keep Local Data)',
            onClick: async () => {
              await signOutUser({ clearLocal: false });
              showToast('Signed out');
            },
          },
          {
            label: 'Sign Out & Clear This Device',
            role: 'destructive',
            onClick: async () => {
              await signOutUser({ clearLocal: true });
              showToast('Signed out & device cleared');
            },
          },
        ],
      });
    } else if (action === 'currency') {
      openCurrencySheet(state.settings.currency, (code) => {
        setSettings({ currency: code });
        showToast(`Main currency set to ${code}`);
      });
    } else if (action === 'appearance') {
      pushAppearancePage();
    } else if (action === 'start-day') {
      pushBudgetStartDayPage();
    } else if (action === 'rates') {
      pushExchangeRatesPage();
    } else if (action === 'security') {
      pushSecurityPage();
    } else if (action === 'accounts') {
      pushAccountsPage();
    } else if (action === 'categories') {
      pushCategoriesPage();
    } else if (action === 'export-csv') {
      const csv = toCSV(state);
      const ok = await exportFile(csv, `laari-${todayISO()}.csv`, 'text/csv;charset=utf-8');
      if (ok) showToast('CSV exported');
    } else if (action === 'backup-json') {
      const json = JSON.stringify(state, null, 2);
      const ok = await exportFile(json, `laari-backup-${todayISO()}.json`, 'application/json');
      if (ok) showToast('Backup saved');
    } else if (action === 'restore-json') {
      fileInputEl.click();
    } else if (action === 'load-sample') {
      openAlert({
        title: 'Load Sample Data?',
        message: 'This will replace your current transactions, accounts, budgets, goals, and debts with sample data.',
        buttons: [
          { label: 'Cancel', role: 'cancel' },
          {
            label: 'Load Sample Data',
            onClick: () => {
              loadSampleData();
              showToast('Sample data loaded');
            },
          },
        ],
      });
    } else if (action === 'erase-all') {
      openActionSheet({
        title: 'Erase All Data?',
        message: 'All transactions, accounts, categories, budgets, goals, debts, and passcode settings on this device will be permanently removed.',
        actions: [
          {
            label: 'Erase All Data',
            role: 'destructive',
            onClick: () => {
              eraseAll();
              showToast('All data erased');
            },
          },
        ],
        cancelLabel: 'Cancel',
      });
    }
  });
}

export function updateSettings(state) {
  if (!bodyEl) return;
  const startDay = state.settings.budgetStartDay || 1;
  const startLabel = startDay === 1 ? '1st' : ordinalDay(startDay);
  const lockCfg = loadLockConfig();
  const sync = getSyncStatus();

  let cloudHTML = '';
  if (!sync.user) {
    cloudHTML = `
      <div class="section-header" style="padding-top:8px;">Cloud Sync</div>
      <div class="inset-group">
        <button type="button" class="list-row list-row-tap" data-action="cloud-signin">
          ${glyphHTML('☁️', 'blue', 30)}
          <div class="row-main">
            <div class="row-title" style="color:var(--ios-blue);">Sign In to Sync</div>
            <div class="row-sub">Back up &amp; sync across your devices</div>
          </div>
          <div class="row-trail"><span class="row-chevron">${ICONS.chevronRight}</span></div>
        </button>
      </div>
    `;
  } else {
    let statusSub = 'Connected';
    if (sync.status === 'syncing' || sync.status === 'connecting') statusSub = 'Syncing…';
    else if (sync.status === 'offline') statusSub = 'Offline · Changes saved on device';
    else if (sync.status === 'error') statusSub = sync.error || 'Sync error';
    else if (sync.status === 'synced' && sync.lastSyncedAt) {
      try {
        const t = new Date(sync.lastSyncedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
        statusSub = `Synced · ${t}`;
      } catch {
        statusSub = 'Synced';
      }
    }
    cloudHTML = `
      <div class="section-header" style="padding-top:8px;">Cloud Sync</div>
      <div class="inset-group">
        <div class="list-row">
          ${glyphHTML('☁️', sync.status === 'error' ? 'red' : 'green', 30)}
          <div class="row-main">
            <div class="row-title">${escapeHTML(sync.user.email || sync.user.displayName || 'Signed In')}</div>
            <div class="row-sub" style="${sync.status === 'error' ? 'color:var(--ios-red);' : ''}">${escapeHTML(statusSub)}</div>
          </div>
        </div>
        <button type="button" class="list-row list-row-tap no-glyph inset-16" data-action="cloud-sync-now">
          <div class="row-main"><div class="row-title" style="color:var(--ios-blue);">Sync Now</div></div>
        </button>
        <button type="button" class="list-row list-row-tap no-glyph inset-16 row-destructive" data-action="cloud-signout">
          Sign Out
        </button>
      </div>
    `;
  }

  bodyEl.innerHTML = `
    ${cloudHTML}
    <div class="section-header">General</div>
    <div class="inset-group">
      <button type="button" class="list-row list-row-tap" data-action="currency">
        ${glyphHTML('💱', 'green', 30)}
        <div class="row-main"><div class="row-title">Main Currency</div></div>
        <div class="row-trail">
          <span class="row-value">${escapeHTML(state.settings.currency)}</span>
          <span class="row-chevron">${ICONS.chevronRight}</span>
        </div>
      </button>
      <button type="button" class="list-row list-row-tap" data-action="appearance">
        ${glyphHTML('🌗', 'indigo', 30)}
        <div class="row-main"><div class="row-title">Appearance</div></div>
        <div class="row-trail">
          <span class="row-value">${escapeHTML(THEME_LABELS[state.settings.theme] || 'System')}</span>
          <span class="row-chevron">${ICONS.chevronRight}</span>
        </div>
      </button>
      <button type="button" class="list-row list-row-tap" data-action="start-day">
        ${glyphHTML('📅', 'red', 30)}
        <div class="row-main"><div class="row-title">Month Starts On</div></div>
        <div class="row-trail">
          <span class="row-value">${escapeHTML(startLabel)}</span>
          <span class="row-chevron">${ICONS.chevronRight}</span>
        </div>
      </button>
      <button type="button" class="list-row list-row-tap" data-action="rates">
        ${glyphHTML('🌐', 'teal', 30)}
        <div class="row-main"><div class="row-title">Exchange Rates</div></div>
        <div class="row-trail">
          <span class="row-chevron">${ICONS.chevronRight}</span>
        </div>
      </button>
    </div>
    <div class="section-footer">Totals are converted to this currency. Account currencies don't change.</div>

    <div class="section-header">Security</div>
    <div class="inset-group">
      <button type="button" class="list-row list-row-tap" data-action="security">
        ${glyphHTML('🔒', 'gray', 30)}
        <div class="row-main"><div class="row-title">Passcode &amp; Face ID</div></div>
        <div class="row-trail">
          <span class="row-value">${lockCfg.enabled ? 'On' : 'Off'}</span>
          <span class="row-chevron">${ICONS.chevronRight}</span>
        </div>
      </button>
    </div>

    <div class="section-header">Manage</div>
    <div class="inset-group">
      <button type="button" class="list-row list-row-tap" data-action="accounts">
        ${glyphHTML('🏦', 'blue', 30)}
        <div class="row-main"><div class="row-title">Accounts</div></div>
        <div class="row-trail">
          <span class="row-value tabular">${state.accounts.length}</span>
          <span class="row-chevron">${ICONS.chevronRight}</span>
        </div>
      </button>
      <button type="button" class="list-row list-row-tap" data-action="categories">
        ${glyphHTML('🏷️', 'orange', 30)}
        <div class="row-main"><div class="row-title">Categories</div></div>
        <div class="row-trail">
          <span class="row-value tabular">${state.categories.length}</span>
          <span class="row-chevron">${ICONS.chevronRight}</span>
        </div>
      </button>
    </div>

    <div class="section-header">Data</div>
    <div class="inset-group">
      <button type="button" class="list-row list-row-tap no-glyph" data-action="export-csv">
        <div class="row-main"><div class="row-title">Export CSV</div></div>
        <div class="row-trail"><span class="row-chevron">${ICONS.chevronRight}</span></div>
      </button>
      <button type="button" class="list-row list-row-tap no-glyph" data-action="backup-json">
        <div class="row-main"><div class="row-title">Back Up Data (JSON)</div></div>
        <div class="row-trail"><span class="row-chevron">${ICONS.chevronRight}</span></div>
      </button>
      <button type="button" class="list-row list-row-tap no-glyph" data-action="restore-json">
        <div class="row-main"><div class="row-title">Restore from Backup</div></div>
        <div class="row-trail"><span class="row-chevron">${ICONS.chevronRight}</span></div>
      </button>
      <button type="button" class="list-row list-row-tap no-glyph" data-action="load-sample">
        <div class="row-main"><div class="row-title">Load Sample Data</div></div>
        <div class="row-trail"><span class="row-chevron">${ICONS.chevronRight}</span></div>
      </button>
    </div>

    <div class="spacer-24"></div>
    <div class="inset-group">
      <button type="button" class="list-row list-row-tap no-glyph row-destructive" data-action="erase-all">
        Erase All Data
      </button>
    </div>

    <div class="settings-footer">Laari 2.0 · Private personal finance tracker.</div>
  `;

  if (pushNav) pushNav.updateAll(state);
}
