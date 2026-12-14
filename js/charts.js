import { formatMoney, formatMonthShort } from './model.js?v=10';

function escapeAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Render an Apple-style Donut chart for category spending.
 */
export function renderDonutChart(breakdown, categories, totalExpense, currency) {
  const size = 188;
  const cx = size / 2;
  const cy = size / 2;
  const r = 74;
  const strokeWidth = 18;
  const C = 2 * Math.PI * r;
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const nonZero = breakdown.filter((b) => b.total > 0);
  const gap = nonZero.length > 1 ? 3 : 0;

  let offset = 0;
  const segments = nonZero.map((item) => {
    const cat = catMap.get(item.categoryId);
    const color = cat ? cat.color : 'gray';
    const rawLen = (item.pct / 100) * C;
    const segLen = Math.max(rawLen - gap, 1.5);
    const dashOffset = -offset;
    offset += rawLen;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ios-${escapeAttr(color)})" stroke-width="${strokeWidth}" stroke-dasharray="${segLen.toFixed(2)} ${(C - segLen).toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" />`;
  });

  if (segments.length === 0) {
    segments.push(
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--fill-3)" stroke-width="${strokeWidth}" />`
    );
  }

  const compact = totalExpense >= 10_000_000;
  const totalStr = formatMoney(totalExpense, currency, { compact });

  return `
    <div class="donut-wrap">
      <svg class="donut-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="Spending by category donut chart">
        ${segments.join('')}
      </svg>
      <div class="donut-center">
        <div class="donut-total tabular">${escapeAttr(totalStr)}</div>
        <div class="donut-sub">Spent</div>
      </div>
    </div>
  `;
}

/**
 * Render paired Income / Expense bars for N months (6 months on Summary, 12 months on Reports Year view).
 */
export function renderMonthBars(series, focusKey = null) {
  const width = 340;
  const height = 148;
  const topPad = 14;
  const bottomPad = 24;
  const plotH = height - topPad - bottomPad;
  const maxVal = Math.max(
    1,
    ...series.map((s) => Math.max(s.income, s.expense))
  );

  const count = Math.max(1, series.length);
  const slotW = width / count;
  const barW = Math.max(4, Math.min(13, slotW / 2 - 3));
  const pairGap = count > 8 ? 2 : 4;
  const radius = Math.min(4, barW / 2);
  const labelSize = count > 8 ? 9.5 : 11;

  const groups = series.map((item, idx) => {
    const xCenter = idx * slotW + slotW / 2;
    const isFocus = focusKey ? item.key === focusKey : true;
    const opacity = isFocus ? 1 : 0.62;

    const incH = item.income > 0 ? Math.max(4, (item.income / maxVal) * plotH) : 0;
    const expH = item.expense > 0 ? Math.max(4, (item.expense / maxVal) * plotH) : 0;

    const incX = xCenter - barW - pairGap / 2;
    const expX = xCenter + pairGap / 2;
    const baseY = topPad + plotH;

    const incBar = incH > 0
      ? `<rect x="${incX.toFixed(1)}" y="${(baseY - incH).toFixed(1)}" width="${barW.toFixed(1)}" height="${incH.toFixed(1)}" rx="${radius.toFixed(1)}" fill="var(--ios-green)" opacity="${opacity}"/>`
      : `<rect x="${incX.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" fill="var(--fill-3)"/>`;

    const expBar = expH > 0
      ? `<rect x="${expX.toFixed(1)}" y="${(baseY - expH).toFixed(1)}" width="${barW.toFixed(1)}" height="${expH.toFixed(1)}" rx="${radius.toFixed(1)}" fill="var(--ios-red)" opacity="${opacity}"/>`
      : `<rect x="${expX.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" fill="var(--fill-3)"/>`;

    const rawLabel = formatMonthShort(item.key);
    const label = count > 8 ? rawLabel.slice(0, 1) : rawLabel;
    const labelWeight = isFocus ? '600' : '400';
    const labelFill = isFocus ? 'var(--label)' : 'var(--label-2)';

    return `
      <g>
        ${incBar}
        ${expBar}
        <text x="${xCenter.toFixed(1)}" y="${height - 6}" text-anchor="middle" font-size="${labelSize}" font-weight="${labelWeight}" fill="${labelFill}">${escapeAttr(label)}</text>
      </g>
    `;
  });

  const baseY = topPad + plotH;
  return `
    <div class="bar-chart-wrap">
      <svg class="bar-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Monthly income and expenses bar chart">
        <line x1="6" y1="${baseY}" x2="${width - 6}" y2="${baseY}" stroke="var(--separator)" stroke-width="0.7" opacity="0.5"/>
        ${groups.join('')}
      </svg>
      <div class="bar-legend">
        <span class="bar-legend-item"><span class="bar-dot" style="background:var(--ios-green)"></span>Income</span>
        <span class="bar-legend-item"><span class="bar-dot" style="background:var(--ios-red)"></span>Expenses</span>
      </div>
    </div>
  `;
}

export function renderSixMonthBars(series, focusKey) {
  return renderMonthBars(series, focusKey);
}

/**
 * Render an Apple Activity-style progress ring for overall budget or savings goal.
 */
export function renderActivityRing(pct, level = 'ok', opts = {}) {
  const { subLabel = 'spent', colorVar: customColor } = opts;
  const size = 124;
  const cx = size / 2;
  const cy = size / 2;
  const r = 49;
  const strokeWidth = 13;
  const C = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(pct, 100));
  const dashOffset = C * (1 - clamped / 100);
  const colorVar = customColor || (level === 'over' ? 'var(--ios-red)' : level === 'warn' ? 'var(--ios-orange)' : 'var(--ios-green)');
  const displayPct = Math.round(pct);

  return `
    <div class="ring-wrap">
      <svg class="ring-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${displayPct} percent ${escapeAttr(subLabel)}">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colorVar}" stroke-opacity="0.2" stroke-width="${strokeWidth}"/>
        <circle class="ring-progress" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colorVar}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>
      </svg>
      <div class="ring-center">
        <div class="ring-pct tabular">${displayPct}%</div>
        <div class="ring-sub">${escapeAttr(subLabel)}</div>
      </div>
    </div>
  `;
}
