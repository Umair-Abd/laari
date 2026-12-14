import {
  searchMatch,
  txAllocations,
  txCurrency,
  compareISO,
  formatDayHeader,
  formatMoney,
  todayISO,
} from '../model.js?v=11';
import {
  getState,
  getDerived,
  setActivityFilter,
  clearActivityChipFilters,
  deleteTransaction,
  restoreTransaction,
} from '../store.js?v=11';
import { ICONS, GLYPH_ICONS } from '../icons.js?v=11';
import {
  setupNavScroll,
  createSegmentedControl,
  attachSwipeRows,
  showToast,
  escapeHTML,
  glyphHTML,
} from '../ui.js?v=11';
import { openTransactionSheet } from '../sheets/transaction.js?v=11';

let chipsEl = null;
let listEl = null;
let segControl = null;
let searchInputEl = null;
let clearBtnEl = null;
let searchRowEl = null;
let appCtx = null;

export function mountActivity(panel, ctx) {
  appCtx = ctx;
  panel.innerHTML = `
    <header class="nav-bar" data-nav>
      <div class="nav-bar-inner">
        <div></div>
        <div class="nav-inline-title">Transactions</div>
        <div class="nav-right"></div>
      </div>
    </header>
    <div class="tab-scroll" data-scroll>
      <div class="large-title-wrap"><h1 class="large-title">Transactions</h1></div>
      <div class="activity-controls">
        <div class="search-row" data-search-row>
          <div class="search-box">
            ${ICONS.search}
            <input type="search" class="search-input" placeholder="Search" aria-label="Search transactions" autocomplete="off">
            <button type="button" class="search-clear" aria-label="Clear search">${ICONS.xmarkCircle}</button>
          </div>
          <button type="button" class="search-cancel">Cancel</button>
        </div>
        <div data-seg-mount></div>
      </div>
      <div class="filter-chips" data-activity-chips></div>
      <div data-activity-list></div>
    </div>
  `;

  const navEl = panel.querySelector('[data-nav]');
  const scrollEl = panel.querySelector('[data-scroll]');
  searchRowEl = panel.querySelector('[data-search-row]');
  searchInputEl = panel.querySelector('.search-input');
  clearBtnEl = panel.querySelector('.search-clear');
  const cancelBtn = panel.querySelector('.search-cancel');
  const segMount = panel.querySelector('[data-seg-mount]');
  chipsEl = panel.querySelector('[data-activity-chips]');
  listEl = panel.querySelector('[data-activity-list]');

  setupNavScroll(scrollEl, navEl);

  segControl = createSegmentedControl({
    options: [
      { value: 'all', label: 'All' },
      { value: 'expense', label: 'Expenses' },
      { value: 'income', label: 'Income' },
      { value: 'transfer', label: 'Transfers' },
    ],
    value: 'all',
    ariaLabel: 'Filter by transaction type',
    onChange(val) {
      setActivityFilter({ segment: val });
    },
  });
  segMount.appendChild(segControl.el);

  searchInputEl.addEventListener('focus', () => {
    searchRowEl.classList.add('is-focused');
  });

  searchInputEl.addEventListener('blur', () => {
    if (!searchInputEl.value) {
      searchRowEl.classList.remove('is-focused');
    }
  });

  searchInputEl.addEventListener('input', () => {
    clearBtnEl.classList.toggle('is-visible', searchInputEl.value.length > 0);
    setActivityFilter({ query: searchInputEl.value });
  });

  clearBtnEl.addEventListener('click', () => {
    searchInputEl.value = '';
    clearBtnEl.classList.remove('is-visible');
    setActivityFilter({ query: '' });
    searchInputEl.focus();
  });

  cancelBtn.addEventListener('click', () => {
    searchInputEl.value = '';
    clearBtnEl.classList.remove('is-visible');
    searchRowEl.classList.remove('is-focused');
    searchInputEl.blur();
    setActivityFilter({ query: '' });
  });

  attachSwipeRows(listEl, {
    onDelete(id) {
      const removed = deleteTransaction(id);
      if (removed) {
        showToast('Transaction deleted', {
          actionLabel: 'Undo',
          onAction: () => restoreTransaction(removed),
        });
      }
    },
  });

  panel.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'add-tx') {
      appCtx.openAddTransaction();
    } else if (action === 'clear-cat') {
      setActivityFilter({ categoryId: null });
    } else if (action === 'clear-acc') {
      setActivityFilter({ accountId: null });
    } else if (action === 'clear-tag') {
      setActivityFilter({ tag: null });
    } else if (action === 'clear-range') {
      setActivityFilter({ range: null });
    } else if (action === 'reset-filters') {
      searchInputEl.value = '';
      clearBtnEl.classList.remove('is-visible');
      searchRowEl.classList.remove('is-focused');
      clearActivityChipFilters();
      setActivityFilter({ segment: 'all', query: '' });
    } else if (action === 'edit-tx') {
      const tx = getState().transactions.find((t) => t.id === btn.dataset.txId);
      if (tx) openTransactionSheet(tx);
    }
  });
}

function renderTransactionRow(tx, state, fx) {
  const mainCur = state.settings.currency;
  const cur = txCurrency(tx, state);
  const hasSplits = Array.isArray(tx.splits) && tx.splits.length >= 2;
  const cat = tx.categoryId ? state.categories.find((c) => c.id === tx.categoryId) : null;
  const acc = state.accounts.find((a) => a.id === tx.accountId);
  const toAcc = tx.toAccountId ? state.accounts.find((a) => a.id === tx.toAccountId) : null;

  let glyph;
  let title;
  let subtitle;
  let amountClass = '';
  let amountStr;

  if (tx.type === 'transfer') {
    glyph = glyphHTML('⇄', 'blue', 34);
    title = tx.title || 'Transfer';
    subtitle = `${acc?.name || 'Account'} → ${toAcc?.name || 'Account'}`;
    amountClass = 'is-transfer';
    amountStr = formatMoney(tx.amount, cur);
  } else {
    glyph = hasSplits ? glyphHTML('✂️', 'purple', 34) : glyphHTML(cat?.emoji || '📦', cat?.color || 'gray', 34);
    title = tx.title || (hasSplits ? 'Split Transaction' : (cat?.name || 'Transaction'));
    const parts = [hasSplits ? `Split (${tx.splits.length})` : (cat?.name || 'Other'), acc?.name || 'Account'];
    if (tx.tags && tx.tags.length > 0) {
      parts.push(tx.tags.map((t) => `#${t}`).join(' '));
    }
    subtitle = parts.join(' · ');
    if (tx.type === 'income') {
      amountClass = 'is-income';
      amountStr = `+${formatMoney(tx.amount, cur)}`;
    } else {
      amountStr = `−${formatMoney(tx.amount, cur)}`;
    }
  }

  const foreignNote = cur !== mainCur
    ? `<div class="row-amount-approx tabular">≈ ${escapeHTML(formatMoney(fx(tx.amount, cur), mainCur))}</div>`
    : '';
  const isRecurring = tx.repeat !== 'never' || Boolean(tx.seriesId);

  return `
    <div class="swipe-row" data-tx-id="${escapeHTML(tx.id)}">
      <div class="swipe-actions">
        <button type="button" class="swipe-delete-btn" aria-label="Delete transaction">
          ${ICONS.trash}
          <span>Delete</span>
        </button>
      </div>
      <div class="swipe-content">
        <button type="button" class="list-row list-row-tap" data-action="edit-tx" data-tx-id="${escapeHTML(tx.id)}">
          ${glyph}
          <div class="row-main">
            <div class="row-title-row">
              <span class="row-title">${escapeHTML(title)}</span>
              ${isRecurring ? `<span class="repeat-badge" title="Recurring">${ICONS.repeat}</span>` : ''}
            </div>
            <div class="row-sub">${escapeHTML(subtitle)}</div>
          </div>
          <div class="row-trail row-trail-col">
            <span class="row-amount tabular ${amountClass}">${escapeHTML(amountStr)}</span>
            ${foreignNote}
          </div>
        </button>
      </div>
    </div>
  `;
}

export function updateActivity(state, uiState) {
  if (!listEl || !chipsEl) return;

  const { segment, query, categoryId, accountId, tag, range } = uiState.activity;
  const { fx } = getDerived();

  if (segControl && segControl.getValue() !== segment) {
    segControl.setValue(segment);
  }
  if (searchInputEl && document.activeElement !== searchInputEl && searchInputEl.value !== query) {
    searchInputEl.value = query;
    clearBtnEl.classList.toggle('is-visible', query.length > 0);
    if (!query) searchRowEl.classList.remove('is-focused');
  }

  // Removable filter chips
  const chips = [];
  if (categoryId) {
    const cat = state.categories.find((c) => c.id === categoryId);
    if (cat) {
      chips.push(`<button type="button" class="filter-chip" data-action="clear-cat">${escapeHTML(cat.emoji)} ${escapeHTML(cat.name)} ${ICONS.xmark}</button>`);
    }
  }
  if (accountId) {
    const acc = state.accounts.find((a) => a.id === accountId);
    if (acc) {
      chips.push(`<button type="button" class="filter-chip" data-action="clear-acc">${escapeHTML(acc.emoji)} ${escapeHTML(acc.name)} ${ICONS.xmark}</button>`);
    }
  }
  if (tag) {
    chips.push(`<button type="button" class="filter-chip" data-action="clear-tag">#${escapeHTML(tag)} ${ICONS.xmark}</button>`);
  }
  if (range) {
    chips.push(`<button type="button" class="filter-chip" data-action="clear-range">${escapeHTML(range.label || `${range.start} – ${range.end}`)} ${ICONS.xmark}</button>`);
  }
  chipsEl.innerHTML = chips.join('');
  chipsEl.style.display = chips.length > 0 ? 'flex' : 'none';

  if (state.transactions.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${GLYPH_ICONS['🧾']}</div>
        <h2 class="empty-title">No Transactions</h2>
        <p class="empty-text">Tap the plus button to record your first expense, income, or transfer.</p>
        <button type="button" class="btn-primary" data-action="add-tx">Add Transaction</button>
      </div>
    `;
    return;
  }

  const filtered = state.transactions.filter((tx) => {
    if (segment !== 'all' && tx.type !== segment) return false;
    if (categoryId) {
      const allocs = txAllocations(tx);
      if (!allocs.some((a) => a.categoryId === categoryId)) return false;
    }
    if (accountId && tx.accountId !== accountId && tx.toAccountId !== accountId) return false;
    if (tag && !(tx.tags || []).includes(tag)) return false;
    if (range) {
      if (compareISO(tx.date, range.start) < 0 || compareISO(tx.date, range.end) > 0) return false;
    }
    if (query && !searchMatch(tx, query, state)) return false;
    return true;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔍</div>
        <h2 class="empty-title">No Results</h2>
        <p class="empty-text">No transactions match your current search or filter.</p>
        <button type="button" class="btn-plain" data-action="reset-filters">Clear Filters</button>
      </div>
    `;
    return;
  }

  filtered.sort((a, b) => {
    const d = compareISO(b.date, a.date);
    if (d !== 0) return d;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  const mainCurrency = state.settings.currency;
  const groups = [];
  const byDate = new Map();
  for (const tx of filtered) {
    if (!byDate.has(tx.date)) {
      const grp = { date: tx.date, items: [], net: 0 };
      byDate.set(tx.date, grp);
      groups.push(grp);
    }
    const g = byDate.get(tx.date);
    g.items.push(tx);
    const mainAmt = fx(tx.amount, txCurrency(tx, state));
    if (tx.type === 'income') g.net += mainAmt;
    else if (tx.type === 'expense') g.net -= mainAmt;
  }

  const today = todayISO();

  listEl.innerHTML = groups
    .map((g) => {
      const dayLabel = formatDayHeader(g.date, today);
      const netStr = g.net !== 0 ? formatMoney(g.net, mainCurrency, { sign: true }) : '';
      return `
        <div class="section-header">
          <span>${escapeHTML(dayLabel)}</span>
          ${netStr ? `<span class="tabular">${escapeHTML(netStr)}</span>` : ''}
        </div>
        <div class="inset-group">
          ${g.items.map((tx) => renderTransactionRow(tx, state, fx)).join('')}
        </div>
      `;
    })
    .join('');
}
