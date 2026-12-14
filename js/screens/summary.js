import {
  monthTotals,
  categoryBreakdown,
  monthlySeries,
  totalBalance,
  budgetStatus,
  upcomingRecurring,
  billsList,
  formatMoney,
  formatPeriod,
  formatShortDate,
  todayISO,
  periodKeyOf,
  periodRange,
  periodDaysLeft,
  shiftMonth,
  compareISO,
  txCurrency,
} from '../model.js?v=11';
import { getState, getDerived, setViewMonth } from '../store.js?v=11';
import { ICONS, GLYPH_ICONS } from '../icons.js?v=11';
import { renderDonutChart, renderSixMonthBars } from '../charts.js?v=11';
import { setupNavScroll, escapeHTML, glyphHTML } from '../ui.js?v=11';
import { openTransactionSheet } from '../sheets/transaction.js?v=11';

let bodyEl = null;
let appCtx = null;

export function mountSummary(panel, ctx) {
  appCtx = ctx;
  panel.innerHTML = `
    <header class="nav-bar" data-nav>
      <div class="nav-bar-inner">
        <div></div>
        <div class="nav-inline-title">Summary</div>
        <div class="nav-right"></div>
      </div>
    </header>
    <div class="tab-scroll" data-scroll>
      <div class="large-title-wrap"><h1 class="large-title">Summary</h1></div>
      <div data-summary-body></div>
    </div>
  `;

  const navEl = panel.querySelector('[data-nav]');
  const scrollEl = panel.querySelector('[data-scroll]');
  bodyEl = panel.querySelector('[data-summary-body]');
  setupNavScroll(scrollEl, navEl);

  panel.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const derived = getDerived();

    if (action === 'add-tx') {
      appCtx.openAddTransaction();
    } else if (action === 'prev-month') {
      setViewMonth(shiftMonth(btn.dataset.month, -1));
    } else if (action === 'next-month') {
      setViewMonth(shiftMonth(btn.dataset.month, 1));
    } else if (action === 'jump-today') {
      setViewMonth(periodKeyOf(todayISO(), derived.startDay));
    } else if (action === 'go-budgets') {
      appCtx.openPlanSegment('budgets');
    } else if (action === 'go-bills') {
      appCtx.openPlanSegment('bills');
    } else if (action === 'see-all') {
      appCtx.navigateToActivityFilter({ categoryId: null, accountId: null, tag: null, range: null, segment: 'all' });
    } else if (action === 'filter-cat') {
      const pKey = btn.dataset.month;
      const r = periodRange(pKey, derived.startDay);
      appCtx.navigateToActivityFilter({
        categoryId: btn.dataset.catId,
        accountId: null,
        tag: null,
        range: { start: r.start, end: r.end, label: formatPeriod(pKey, derived.startDay) },
        segment: 'expense',
      });
    } else if (action === 'edit-tx') {
      const tx = getState().transactions.find((t) => t.id === btn.dataset.txId);
      if (tx) openTransactionSheet(tx);
    }
  });
}

function renderRecentRow(tx, state, fx) {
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
    subtitle = `${hasSplits ? `Split (${tx.splits.length})` : (cat?.name || 'Other')} · ${acc?.name || 'Account'}`;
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
  `;
}

export function updateSummary(state, uiState) {
  if (!bodyEl) return;

  if (state.transactions.length === 0) {
    bodyEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${GLYPH_ICONS['💳']}</div>
        <h2 class="empty-title">No Transactions Yet</h2>
        <p class="empty-text">Add your first expense, income, or transfer to see your balance, spending breakdown, and trends.</p>
        <button type="button" class="btn-primary" data-action="add-tx">Add Transaction</button>
      </div>
    `;
    return;
  }

  const derived = getDerived();
  const { fx, startDay, txs, ratesInfo } = derived;
  const viewPeriod = uiState.viewMonth;
  const currency = state.settings.currency;
  const today = todayISO();
  const curPeriod = periodKeyOf(today, startDay);
  const periodLabel = formatPeriod(viewPeriod, startDay);

  const balance = totalBalance(state, fx);
  const hasForeignAccount = state.accounts.some((a) => (a.currency || currency) !== currency);
  const approxHint = ratesInfo.source === 'fallback' && hasForeignAccount
    ? '<div class="hero-approx">Approximate rates</div>'
    : '';

  const totals = monthTotals(txs, viewPeriod);
  const budgets = budgetStatus(state, viewPeriod, txs);
  const breakdown = categoryBreakdown(txs, viewPeriod, 'expense');
  const series = monthlySeries(txs, viewPeriod, 6);
  const upcoming = upcomingRecurring(state.transactions, today, 30);

  // Manual bills glance
  const allBills = billsList(state, today);
  const overdueBills = allBills.filter((b) => b.status === 'overdue');
  const dueSoonBills = allBills.filter((b) => b.status === 'due-soon');
  const urgentCount = overdueBills.length + dueSoonBills.length;

  let billsGlanceHTML = '';
  if (urgentCount > 0) {
    const isOver = overdueBills.length > 0;
    const parts = [`${urgentCount} ${urgentCount === 1 ? 'bill' : 'bills'} due`];
    if (overdueBills.length > 0) parts.push(`${overdueBills.length} overdue`);
    billsGlanceHTML = `
      <button type="button" class="card budget-prompt-card" data-action="go-bills">
        ${glyphHTML('🧾', isOver ? 'red' : 'orange', 36)}
        <div class="row-main">
          <div class="row-title" style="font-weight:600; color:var(--ios-${isOver ? 'red' : 'orange'});">${escapeHTML(parts.join(' · '))}</div>
          <div class="row-sub">Tap to review or mark as paid</div>
        </div>
        <span class="row-chevron">${ICONS.chevronRight}</span>
      </button>
    `;
  }

  const recent = [...state.transactions]
    .sort((a, b) => {
      const d = compareISO(b.date, a.date);
      if (d !== 0) return d;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    })
    .slice(0, 5);

  const netClass = totals.net > 0 ? 'is-pos' : totals.net < 0 ? 'is-neg' : '';

  let budgetCardHTML;
  if (budgets.overall) {
    const ov = budgets.overall;
    const widthPct = Math.min(100, Math.max(0, ov.pct));
    let subText;
    if (ov.left >= 0) {
      subText = `${formatMoney(ov.left, currency)} left of ${formatMoney(ov.budget, currency)}`;
    } else {
      subText = `Over by ${formatMoney(Math.abs(ov.left), currency)} of ${formatMoney(ov.budget, currency)}`;
    }
    if (viewPeriod === curPeriod) {
      const daysLeft = Math.max(1, periodDaysLeft(today, curPeriod, startDay));
      subText += ` · ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;
    }
    budgetCardHTML = `
      <button type="button" class="card" style="width:calc(100% - 32px); text-align:left;" data-action="go-budgets">
        <div class="budget-glance-head">
          <span class="budget-glance-title">Monthly Budget</span>
          <span class="budget-glance-pct tabular" style="color:var(--ios-${ov.level === 'over' ? 'red' : ov.level === 'warn' ? 'orange' : 'green'})">${Math.round(ov.pct)}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill level-${ov.level}" style="width:${widthPct.toFixed(1)}%"></div>
        </div>
        <div class="budget-glance-sub">${escapeHTML(subText)}</div>
      </button>
    `;
  } else {
    budgetCardHTML = `
      <button type="button" class="card budget-prompt-card" data-action="go-budgets">
        ${glyphHTML('🎯', 'blue', 36)}
        <div class="row-main">
          <div class="row-title" style="font-weight:600;">Set a Monthly Budget</div>
          <div class="row-sub">Track spending limits and daily pacing</div>
        </div>
        <span class="row-chevron">${ICONS.chevronRight}</span>
      </button>
    `;
  }

  const catMap = new Map(state.categories.map((c) => [c.id, c]));
  const top5 = breakdown.slice(0, 5);
  const donutCardHTML = `
    <div class="card">
      <h2 class="card-title">Spending by Category</h2>
      ${
        breakdown.length > 0
          ? `
            ${renderDonutChart(breakdown, state.categories, totals.expense, currency)}
            <div class="legend-list">
              ${top5
                .map((row) => {
                  const cat = catMap.get(row.categoryId);
                  return `
                    <button type="button" class="legend-row" data-action="filter-cat" data-cat-id="${escapeHTML(row.categoryId)}" data-month="${escapeHTML(viewPeriod)}">
                      ${glyphHTML(cat?.emoji || '📦', cat?.color || 'gray', 28)}
                      <span class="legend-name">${escapeHTML(cat?.name || 'Other')}</span>
                      <span class="legend-pct tabular">${Math.round(row.pct)}%</span>
                      <span class="legend-amt tabular">${escapeHTML(formatMoney(row.total, currency))}</span>
                      <span class="row-chevron">${ICONS.chevronRight}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          `
          : `<p class="row-sub" style="margin:6px 0 2px;">No expenses recorded in ${escapeHTML(periodLabel)}.</p>`
      }
    </div>
  `;

  const sixMonthCardHTML = `
    <div class="card">
      <h2 class="card-title">Last 6 Months</h2>
      ${renderSixMonthBars(series, viewPeriod)}
    </div>
  `;

  let upcomingHTML = '';
  if (upcoming.length > 0) {
    upcomingHTML = `
      <div class="section-header">Upcoming (Next 30 Days)</div>
      <div class="inset-group">
        ${upcoming
          .map((item) => {
            const cat = catMap.get(item.categoryId);
            const cur = txCurrency(item, state);
            const dueLabel = item.daysUntil === 0
              ? 'Due today'
              : item.daysUntil === 1
                ? 'Tomorrow'
                : `${formatShortDate(item.dueDate)} · in ${item.daysUntil} days`;
            const amtClass = item.type === 'income' ? 'is-income' : '';
            const amtStr = item.type === 'income'
              ? `+${formatMoney(item.amount, cur)}`
              : `−${formatMoney(item.amount, cur)}`;
            return `
              <button type="button" class="list-row list-row-tap" data-action="edit-tx" data-tx-id="${escapeHTML(item.id)}">
                ${glyphHTML(cat?.emoji || '🔁', cat?.color || 'blue', 34)}
                <div class="row-main">
                  <div class="row-title-row">
                    <span class="row-title">${escapeHTML(item.title || cat?.name || 'Recurring')}</span>
                    <span class="repeat-badge">${ICONS.repeat}</span>
                  </div>
                  <div class="row-sub">${escapeHTML(dueLabel)}</div>
                </div>
                <div class="row-trail">
                  <span class="row-amount tabular ${amtClass}">${escapeHTML(amtStr)}</span>
                </div>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }

  const recentHTML = `
    <div class="section-header">
      <span>Recent Transactions</span>
      <button type="button" class="section-link" data-action="see-all">See All</button>
    </div>
    <div class="inset-group">
      ${recent.map((tx) => renderRecentRow(tx, state, fx)).join('')}
    </div>
  `;

  bodyEl.innerHTML = `
    <div class="month-switcher">
      <button type="button" class="month-nav-btn" data-action="prev-month" data-month="${escapeHTML(viewPeriod)}" aria-label="Previous period">${ICONS.chevronLeft}</button>
      <button type="button" class="month-label-btn" data-action="jump-today" title="Jump to current period">${escapeHTML(periodLabel)}</button>
      <button type="button" class="month-nav-btn" data-action="next-month" data-month="${escapeHTML(viewPeriod)}" aria-label="Next period">${ICONS.chevronRight}</button>
    </div>

    <div class="card hero-card">
      <div class="hero-label">Total Balance</div>
      <div class="hero-balance tabular">${escapeHTML(formatMoney(balance, currency))}</div>
      ${approxHint}
      <div class="hero-tiles">
        <div class="hero-tile">
          <div class="hero-tile-head is-income">${ICONS.arrowDown}<span>Income</span></div>
          <div class="hero-tile-val tabular">${escapeHTML(formatMoney(totals.income, currency))}</div>
        </div>
        <div class="hero-tile">
          <div class="hero-tile-head is-expense">${ICONS.arrowUp}<span>Expenses</span></div>
          <div class="hero-tile-val tabular">${escapeHTML(formatMoney(totals.expense, currency))}</div>
        </div>
      </div>
      <div class="hero-net-row">
        <span class="hero-net-label">Net for ${escapeHTML(periodLabel)}</span>
        <span class="hero-net-val tabular ${netClass}">${escapeHTML(formatMoney(totals.net, currency, { sign: true }))}</span>
      </div>
    </div>

    ${billsGlanceHTML}
    ${budgetCardHTML}
    ${donutCardHTML}
    ${sixMonthCardHTML}
    ${upcomingHTML}
    ${recentHTML}
  `;
}
