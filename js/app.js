import {
  loadStore,
  getState,
  getUIState,
  subscribe,
  setStorageErrorHandler,
  tickRecurring,
  setActivityFilter,
  setPlanSegment,
  eraseAll,
} from './store.js?v=12';
import { loadCachedRates, refreshRates } from './rates.js?v=12';
import {
  loadLockConfig,
  showLockScreen,
  showPrivacyCover,
  hidePrivacyCover,
  isLockVisible,
} from './lock.js?v=12';
import { ICONS } from './icons.js?v=12';
import { showToast } from './ui.js?v=12';
import { mountOnboarding, updateOnboarding } from './screens/onboarding.js?v=12';
import { mountSummary, updateSummary } from './screens/summary.js?v=12';
import { mountActivity, updateActivity } from './screens/activity.js?v=12';
import { mountPlan, updatePlan, triggerPlanAdd } from './screens/plan.js?v=12';
import { mountReports, updateReports } from './screens/reports.js?v=12';
import { mountSettings, updateSettings, resetSettingsNav } from './screens/settings.js?v=12';
import { openTransactionSheet } from './sheets/transaction.js?v=12';
import { initSync } from './sync.js?v=12';

const TABS = [
  { id: 'summary', label: 'Summary', icon: ICONS.pie },
  { id: 'activity', label: 'Transactions', icon: ICONS.list },
  { id: 'plan', label: 'Plan', icon: ICONS.gauge },
  { id: 'reports', label: 'Reports', icon: ICONS.chartBar },
  { id: 'settings', label: 'Settings', icon: ICONS.gear },
];

let activeTab = 'summary';
let hiddenAt = null;
const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

function applyTheme(pref) {
  const effective = pref === 'system'
    ? (systemDarkQuery.matches ? 'dark' : 'light')
    : pref;
  document.documentElement.setAttribute('data-theme', effective);

  const color = effective === 'dark' ? '#071117' : '#F2F7F4';
  const metaLight = document.getElementById('theme-color-light');
  const metaDark = document.getElementById('theme-color-dark');
  if (pref === 'system') {
    if (metaLight) {
      metaLight.setAttribute('media', '(prefers-color-scheme: light)');
      metaLight.setAttribute('content', '#F2F7F4');
    }
    if (metaDark) {
      metaDark.setAttribute('media', '(prefers-color-scheme: dark)');
      metaDark.setAttribute('content', '#071117');
    }
  } else {
    if (metaLight) {
      metaLight.removeAttribute('media');
      metaLight.setAttribute('content', color);
    }
    if (metaDark) {
      metaDark.setAttribute('media', '(prefers-color-scheme: dark)');
      metaDark.setAttribute('content', color);
    }
  }
}

export function switchTab(tabId) {
  if (!TABS.some((t) => t.id === tabId)) return;
  activeTab = tabId;
  document.querySelectorAll('.tab-panel').forEach((p) => {
    p.classList.toggle('is-active', p.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isSel = btn.dataset.tab === tabId;
    btn.classList.toggle('is-active', isSel);
    btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
  });
  updateFabAriaLabel();
}

export function openPlanSegment(seg) {
  setPlanSegment(seg);
  switchTab('plan');
}

export function navigateToActivityFilter({
  categoryId = null,
  accountId = null,
  tag = null,
  range = null,
  segment = 'all',
} = {}) {
  setActivityFilter({ categoryId, accountId, tag, range, segment });
  switchTab('activity');
}

export function triggerAddTransaction() {
  openTransactionSheet();
}

const PLAN_ADD_LABELS = {
  budgets: 'Add Budget',
  bills: 'Add Bill',
  goals: 'Add Goal',
  debts: 'Add IOU',
  loans: 'Add Bank Loan',
};

function updateFabAriaLabel(uiState) {
  const fab = document.getElementById('fab-add');
  if (!fab) return;
  if (activeTab === 'plan') {
    const seg = uiState?.planSegment || getUIState().planSegment;
    fab.setAttribute('aria-label', PLAN_ADD_LABELS[seg] || 'Add Plan Item');
  } else {
    fab.setAttribute('aria-label', 'Add Transaction');
  }
}

function updateFabVisibility(state) {
  const fab = document.getElementById('fab-add');
  if (!fab) return;
  const shouldHide = !state.settings.onboarded || isLockVisible();
  fab.classList.toggle('is-hidden', shouldHide);
}

function buildTabBar() {
  const bar = document.getElementById('tab-bar');
  bar.innerHTML = TABS.map((t) => `
    <button type="button" class="tab-btn ${t.id === activeTab ? 'is-active' : ''}" data-tab="${t.id}" role="tab" aria-selected="${t.id === activeTab ? 'true' : 'false'}">
      ${t.icon}
      <span class="tab-btn-label">${t.label}</span>
    </button>
  `).join('');

  bar.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    const id = btn.dataset.tab;
    if (id === 'settings' && activeTab === 'settings') {
      resetSettingsNav();
    }
    switchTab(id);
  });

  const fab = document.getElementById('fab-add');
  fab.innerHTML = ICONS.plus;
  fab.addEventListener('click', () => {
    if (activeTab === 'plan') triggerPlanAdd();
    else triggerAddTransaction();
  });
}

function renderAll(state, uiState) {
  applyTheme(state.settings.theme);

  const onboardingRoot = document.getElementById('onboarding-root');
  if (!state.settings.onboarded) {
    onboardingRoot.classList.remove('is-hidden');
    updateOnboarding(state);
    resetSettingsNav();
  } else {
    onboardingRoot.classList.add('is-hidden');
  }

  updateSummary(state, uiState);
  updateActivity(state, uiState);
  updatePlan(state, uiState);
  updateReports(state, uiState);
  updateSettings(state, uiState);
  updateFabVisibility(state);
  updateFabAriaLabel(uiState);
}

function maybeLockApp() {
  const cfg = loadLockConfig();
  if (!cfg.enabled) {
    hidePrivacyCover();
    return;
  }
  showLockScreen({
    onUnlock: () => updateFabVisibility(getState()),
    onForgotErase: () => {
      eraseAll();
      updateFabVisibility(getState());
      showToast('All data erased');
    },
  });
  updateFabVisibility(getState());
}

let swRegistration = null;

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          swRegistration = reg;
          reg.update().catch(() => {});
        })
        .catch(() => {});
    } catch {
      // ignore
    }
  }
}

function bootstrap() {
  document.addEventListener('touchstart', () => {}, { passive: true });
  setStorageErrorHandler((msg) => showToast(msg));

  loadCachedRates();
  const initialState = loadStore();
  buildTabBar();

  const ctx = {
    switchTab,
    openPlanSegment,
    navigateToActivityFilter,
    openAddTransaction: triggerAddTransaction,
  };

  mountOnboarding(document.getElementById('onboarding-root'));
  mountSummary(document.getElementById('panel-summary'), ctx);
  mountActivity(document.getElementById('panel-activity'), ctx);
  mountPlan(document.getElementById('panel-plan'), ctx);
  mountReports(document.getElementById('panel-reports'), ctx);
  mountSettings(document.getElementById('panel-settings'), ctx);

  subscribe((state, uiState) => renderAll(state, uiState));
  renderAll(initialState, getUIState());

  // Enforce lock immediately on boot before user interacts
  maybeLockApp();

  // Refresh live FX rates silently in the background
  refreshRates({ force: false });

  const onSystemThemeChange = () => {
    const s = getState();
    if (s.settings.theme === 'system') applyTheme('system');
  };
  if (typeof systemDarkQuery.addEventListener === 'function') {
    systemDarkQuery.addEventListener('change', onSystemThemeChange);
  } else if (typeof systemDarkQuery.addListener === 'function') {
    systemDarkQuery.addListener(onSystemThemeChange);
  }

  document.addEventListener('visibilitychange', () => {
    const cfg = loadLockConfig();
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      if (cfg.enabled) {
        showPrivacyCover();
      }
    } else if (document.visibilityState === 'visible') {
      tickRecurring();
      refreshRates({ force: false });
      if (swRegistration) swRegistration.update().catch(() => {});
      if (cfg.enabled) {
        const elapsedSec = hiddenAt ? (Date.now() - hiddenAt) / 1000 : cfg.requireAfter;
        if (elapsedSec >= cfg.requireAfter) {
          maybeLockApp();
        } else {
          hidePrivacyCover();
        }
      } else {
        hidePrivacyCover();
      }
      hiddenAt = null;
    }
  });

  registerServiceWorker();
  initSync();
  window.__ledgerBooted = true;
}

try {
  bootstrap();
} catch (err) {
  console.error('Bootstrap error:', err);
  if (typeof window.__ledgerShowBootError === 'function') {
    window.__ledgerShowBootError(err?.message || String(err));
  }
}
