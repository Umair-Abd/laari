import {
  periodRange,
  periodKeyOf,
  formatPeriod,
  shiftMonth,
  todayISO,
  rangeTotals,
  rangeCategoryBreakdown,
  accountFlows,
  tagTotals,
  yearSeries,
  formatMoney,
} from '../model.js?v=11';
import { getDerived, setReportsState } from '../store.js?v=11';
import { ICONS } from '../icons.js?v=11';
import { renderMonthBars } from '../charts.js?v=11';
import { setupNavScroll, createSegmentedControl, escapeHTML, glyphHTML } from '../ui.js?v=11';

let bodyEl = null;
let segControl = null;
let appCtx = null;
let currentRange = null;

export function mountReports(panel, ctx) {
  appCtx = ctx;
  panel.innerHTML = `
    <header class="nav-bar" data-nav>
      <div class="nav-bar-inner">
        <div></div>
        <div class="nav-inline-title">Reports</div>
        <div class="nav-right"></div>
      </div>
    </header>
    <div class="tab-scroll" data-scroll>
      <div class="large-title-wrap"><h1 class="large-title">Reports</h1></div>
      <div class="sheet-pad" style="margin-bottom:14px;" data-reports-seg></div>
      <div data-reports-body></div>
    </div>
  `;

  const navEl = panel.querySelector('[data-nav]');
  const scrollEl = panel.querySelector('[data-scroll]');
  const segMount = panel.querySelector('[data-reports-seg]');
  bodyEl = panel.querySelector('[data-reports-body]');
  setupNavScroll(scrollEl, navEl);

  segControl = createSegmentedControl({
    options: [
      { value: 'month', label: 'Month' },
      { value: 'year', label: 'Year' },
    ],
    value: 'month',
    ariaLabel: 'Report timeframe',
    onChange(val) {
      setReportsState({ reportsMode: val });
    },
  });
  segMount.appendChild(segControl.el);

  panel.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const derived = getDerived();

    if (action === 'rep-prev') {
      if (btn.dataset.mode === 'year') {
        setReportsState({ reportsYear: Number(btn.dataset.year) - 1 });
      } else {
        setReportsState({ reportsPeriod: shiftMonth(btn.dataset.period, -1) });
      }
    } else if (action === 'rep-next') {
      if (btn.dataset.mode === 'year') {
        setReportsState({ reportsYear: Number(btn.dataset.year) + 1 });
      } else {
        setReportsState({ reportsPeriod: shiftMonth(btn.dataset.period, 1) });
      }
    } else if (action === 'rep-jump') {
      const today = todayISO();
      if (btn.dataset.mode === 'year') {
        setReportsState({ reportsYear: Number(today.slice(0, 4)) });
      } else {
        setReportsState({ reportsPeriod: periodKeyOf(today, derived.startDay) });
      }
    } else if (action === 'drill-cat') {
      appCtx.navigateToActivityFilter({
        categoryId: btn.dataset.catId,
        accountId: null,
        tag: null,
        range: currentRange,
        segment: btn.dataset.kind || 'expense',
      });
    } else if (action === 'drill-acc') {
      appCtx.navigateToActivityFilter({
        categoryId: null,
        accountId: btn.dataset.accId,
        tag: null,
        range: currentRange,
        segment: 'all',
      });
    } else if (action === 'drill-tag') {
      appCtx.navigateToActivityFilter({
        categoryId: null,
        accountId: null,
        tag: btn.dataset.tag,
        range: currentRange,
        segment: 'expense',
      });
    }
  });
}

function renderBreakdownCard(title, rows, catMap, currency, kind) {
  if (rows.length === 0) return '';
  return `
    <div class="section-header">${title}</div>
    <div class="inset-group">
      ${rows
        .map((r) => {
          const cat = catMap.get(r.categoryId);
          const color = cat?.color || 'gray';
          return `
            <button type="button" class="list-row list-row-tap budget-row inset-16" data-action="drill-cat" data-cat-id="${escapeHTML(r.categoryId)}" data-kind="${escapeHTML(kind)}">
              <div class="budget-row-top">
                ${glyphHTML(cat?.emoji || '📦', color, 30)}
                <div class="row-main">
                  <div class="row-title">${escapeHTML(cat?.name || 'Other')}</div>
                </div>
                <div class="row-trail">
                  <span class="legend-pct tabular">${Math.round(r.pct)}%</span>
                  <span class="row-amount tabular">${escapeHTML(formatMoney(r.total, currency))}</span>
                  <span class="row-chevron">${ICONS.chevronRight}</span>
                </div>
              </div>
              <div class="progress-track" style="height:5px;">
                <div class="progress-fill" style="width:${Math.max(2, Math.min(100, r.pct)).toFixed(1)}%; background:var(--ios-${escapeHTML(color)});"></div>
              </div>
            </button>
          `;
        })
        .join('')}
    </div>
  `;
}

export function updateReports(state, uiState) {
  if (!bodyEl) return;

  const mode = uiState.reportsMode || 'month';
  if (segControl && segControl.getValue() !== mode) {
    segControl.setValue(mode);
  }

  const derived = getDerived();
  const { txs, startDay } = derived;
  const currency = state.settings.currency;

  let start;
  let end;
  let periodLabel;
  if (mode === 'year') {
    const yr = uiState.reportsYear;
    start = `${yr}-01-01`;
    end = `${yr}-12-31`;
    periodLabel = String(yr);
  } else {
    const pKey = uiState.reportsPeriod;
    const r = periodRange(pKey, startDay);
    start = r.start;
    end = r.end;
    periodLabel = formatPeriod(pKey, startDay);
  }
  currentRange = { start, end, label: periodLabel };

  const switcherHTML = `
    <div class="month-switcher">
      <button type="button" class="month-nav-btn" data-action="rep-prev" data-mode="${mode}" data-period="${escapeHTML(uiState.reportsPeriod)}" data-year="${uiState.reportsYear}" aria-label="Previous">${ICONS.chevronLeft}</button>
      <button type="button" class="month-label-btn" data-action="rep-jump" data-mode="${mode}" title="Jump to current">${escapeHTML(periodLabel)}</button>
      <button type="button" class="month-nav-btn" data-action="rep-next" data-mode="${mode}" data-period="${escapeHTML(uiState.reportsPeriod)}" data-year="${uiState.reportsYear}" aria-label="Next">${ICONS.chevronRight}</button>
    </div>
  `;

  const totals = rangeTotals(txs, start, end);
  const expRows = rangeCategoryBreakdown(txs, start, end, 'expense');
  const incRows = rangeCategoryBreakdown(txs, start, end, 'income');
  const flows = accountFlows(state, start, end);
  const tags = tagTotals(txs, start, end);
  const hasAnyInRange = totals.income > 0 || totals.expense > 0 || flows.some((f) => f.inflow > 0 || f.outflow > 0);

  if (!hasAnyInRange) {
    bodyEl.innerHTML = `
      ${switcherHTML}
      <div class="empty-state">
        <div class="empty-icon">${ICONS.chartBar}</div>
        <h2 class="empty-title">No Activity</h2>
        <p class="empty-text">There are no transactions recorded for ${escapeHTML(periodLabel)}.</p>
      </div>
    `;
    return;
  }

  const savingsRate = totals.income > 0
    ? `${Math.round((totals.net / totals.income) * 100)}%`
    : '—';
  const netClass = totals.net > 0 ? 'is-pos' : totals.net < 0 ? 'is-neg' : '';

  const yearBarsHTML = mode === 'year'
    ? `
      <div class="card">
        <h2 class="card-title">Monthly Breakdown (${uiState.reportsYear})</h2>
        ${renderMonthBars(yearSeries(txs, uiState.reportsYear), null)}
      </div>
    `
    : '';

  const catMap = new Map(state.categories.map((c) => [c.id, c]));
  const accMap = new Map(state.accounts.map((a) => [a.id, a]));

  const accountsHTML = `
    <div class="section-header">Accounts</div>
    <div class="inset-group">
      ${flows
        .map((f) => {
          const acc = accMap.get(f.accountId);
          if (!acc) return '';
          const cur = acc.currency || currency;
          return `
            <button type="button" class="list-row list-row-tap" data-action="drill-acc" data-acc-id="${escapeHTML(acc.id)}">
              ${glyphHTML(acc.emoji, acc.color, 32)}
              <div class="row-main">
                <div class="row-title">${escapeHTML(acc.name)}</div>
                <div class="row-sub tabular">In ${escapeHTML(formatMoney(f.inflow, cur))} · Out ${escapeHTML(formatMoney(f.outflow, cur))}</div>
              </div>
              <div class="row-trail">
                <span class="row-chevron">${ICONS.chevronRight}</span>
              </div>
            </button>
          `;
        })
        .join('')}
    </div>
  `;

  const tagsHTML = tags.length > 0
    ? `
      <div class="section-header">Tags</div>
      <div class="inset-group">
        ${tags
          .map(
            (t) => `
          <button type="button" class="list-row list-row-tap no-glyph" data-action="drill-tag" data-tag="${escapeHTML(t.tag)}">
            <div class="row-main">
              <div class="row-title">#${escapeHTML(t.tag)}</div>
              <div class="row-sub">${t.count} ${t.count === 1 ? 'transaction' : 'transactions'}</div>
            </div>
            <div class="row-trail">
              <span class="row-amount tabular">${escapeHTML(formatMoney(t.total, currency))}</span>
              <span class="row-chevron">${ICONS.chevronRight}</span>
            </div>
          </button>
        `
          )
          .join('')}
      </div>
    `
    : '';

  bodyEl.innerHTML = `
    ${switcherHTML}
    <div class="card hero-card">
      <div class="hero-tiles" style="margin-top:0;">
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
        <span class="hero-net-label">Net</span>
        <span class="hero-net-val tabular ${netClass}">${escapeHTML(formatMoney(totals.net, currency, { sign: true }))}</span>
      </div>
      <div class="hero-net-row" style="margin-top:8px; padding-top:8px;">
        <span class="hero-net-label">Savings Rate</span>
        <span class="hero-net-val tabular">${escapeHTML(savingsRate)}</span>
      </div>
    </div>

    ${yearBarsHTML}
    ${renderBreakdownCard('Spending by Category', expRows, catMap, currency, 'expense')}
    ${renderBreakdownCard('Income Sources', incRows, catMap, currency, 'income')}
    ${accountsHTML}
    ${tagsHTML}
  `;
}
