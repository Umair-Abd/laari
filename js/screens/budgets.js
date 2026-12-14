import {
  budgetStatus,
  formatMoney,
  formatPeriod,
  periodKeyOf,
  periodDaysLeft,
  todayISO,
} from '../model.js?v=11';
import { ICONS } from '../icons.js?v=11';
import { renderActivityRing } from '../charts.js?v=11';
import { escapeHTML, glyphHTML } from '../ui.js?v=11';

/**
 * Pure HTML renderer for the Budgets section inside the Plan tab.
 */
export function renderBudgetsSection(state, uiState, derived) {
  const { txs, startDay } = derived;
  const viewPeriod = uiState.viewMonth;
  const currency = state.settings.currency;
  const today = todayISO();
  const curPeriod = periodKeyOf(today, startDay);

  if (state.budgets.length === 0) {
    return `
      <div class="empty-state">
        <div class="empty-icon">🎯</div>
        <h2 class="empty-title">No Budgets Set</h2>
        <p class="empty-text">Create an overall period limit or category budgets to stay on top of your spending.</p>
        <button type="button" class="btn-primary" data-action="add-budget">Add Budget</button>
      </div>
    `;
  }

  const status = budgetStatus(state, viewPeriod, txs);
  const catMap = new Map(state.categories.map((c) => [c.id, c]));

  let overallHTML = '';
  if (status.overall) {
    const ov = status.overall;
    const isOver = ov.left < 0;
    const leftTitle = isOver
      ? `Over by ${formatMoney(Math.abs(ov.left), currency)}`
      : `${formatMoney(ov.left, currency)} left`;

    let dailyHint = '';
    if (viewPeriod === curPeriod && !isOver) {
      const daysLeft = Math.max(1, periodDaysLeft(today, curPeriod, startDay));
      const perDay = Math.floor(ov.left / daysLeft);
      dailyHint = `≈ ${formatMoney(perDay, currency)}/day for ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;
    }

    overallHTML = `
      <div class="card budget-hero-card" role="button" tabindex="0" data-action="edit-budget" data-budget-id="${escapeHTML(ov.id)}">
        ${renderActivityRing(ov.pct, ov.level)}
        <div class="budget-hero-info">
          <div class="budget-hero-title">Overall Budget</div>
          <div class="budget-hero-left tabular ${isOver ? 'is-over' : ''}">${escapeHTML(leftTitle)}</div>
          <div class="budget-hero-meta tabular">${escapeHTML(formatMoney(ov.spent, currency))} of ${escapeHTML(formatMoney(ov.budget, currency))}</div>
          ${dailyHint ? `<div class="budget-hero-meta tabular">${escapeHTML(dailyHint)}</div>` : ''}
        </div>
      </div>
    `;
  } else {
    overallHTML = `
      <button type="button" class="card budget-prompt-card" data-action="add-budget">
        ${glyphHTML('◎', 'green', 36)}
        <div class="row-main">
          <div class="row-title" style="font-weight:600;">Add Overall Budget</div>
          <div class="row-sub">See your total ring and daily spending pace</div>
        </div>
        <span class="row-chevron">${ICONS.chevronRight}</span>
      </button>
    `;
  }

  let catListHTML = '';
  if (status.categories.length > 0) {
    catListHTML = `
      <div class="section-header">Category Budgets</div>
      <div class="inset-group">
        ${status.categories
          .map((item) => {
            const cat = catMap.get(item.categoryId);
            const isOver = item.left < 0;
            const widthPct = Math.min(100, Math.max(0, item.pct));
            const statusText = isOver
              ? `Over by ${formatMoney(Math.abs(item.left), currency)}`
              : `${formatMoney(item.spent, currency)} of ${formatMoney(item.budget, currency)}`;
            return `
              <button type="button" class="list-row list-row-tap budget-row inset-16" data-action="edit-budget" data-budget-id="${escapeHTML(item.id)}">
                <div class="budget-row-top">
                  ${glyphHTML(cat?.emoji || '📦', cat?.color || 'gray', 32)}
                  <div class="row-main">
                    <div class="row-title">${escapeHTML(cat?.name || 'Category')}</div>
                    <div class="budget-row-status tabular ${isOver ? 'is-over' : ''}">${escapeHTML(statusText)}</div>
                  </div>
                  <div class="row-trail">
                    <span class="row-value tabular" style="font-size:15px;">${Math.round(item.pct)}%</span>
                    <span class="row-chevron">${ICONS.chevronRight}</span>
                  </div>
                </div>
                <div class="progress-track">
                  <div class="progress-fill level-${item.level}" style="width:${widthPct.toFixed(1)}%"></div>
                </div>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }

  return `
    <div class="month-switcher">
      <button type="button" class="month-nav-btn" data-action="prev-month" data-month="${escapeHTML(viewPeriod)}" aria-label="Previous period">${ICONS.chevronLeft}</button>
      <button type="button" class="month-label-btn" data-action="jump-today" title="Jump to current period">${escapeHTML(formatPeriod(viewPeriod, startDay))}</button>
      <button type="button" class="month-nav-btn" data-action="next-month" data-month="${escapeHTML(viewPeriod)}" aria-label="Next period">${ICONS.chevronRight}</button>
    </div>
    ${overallHTML}
    ${catListHTML}
  `;
}
