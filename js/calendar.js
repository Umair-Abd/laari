import {
  calendarMonthGrid,
  formatMonth,
  formatMonthShort,
  monthKey,
  shiftMonth,
  todayISO,
  addDays,
  isValidISO,
} from './model.js?v=12';
import { ICONS } from './icons.js?v=12';
import { escapeHTML } from './ui.js?v=12';

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/**
 * Apple-style inline calendar picker (UIDatePicker .inline style).
 * Supports month navigation, quick Today/Yesterday shortcuts, and Month/Year quick-jump.
 */
export function createInlineCalendar({ value, onChange } = {}) {
  let selectedISO = isValidISO(value) ? value : todayISO();
  let viewMonth = monthKey(selectedISO);
  let mode = 'days'; // 'days' | 'months'
  let visible = false;

  const wrap = document.createElement('div');
  wrap.className = 'cal-wrap';
  wrap.setAttribute('aria-hidden', 'true');

  const inner = document.createElement('div');
  inner.className = 'cal-inner';
  wrap.appendChild(inner);

  function render() {
    const today = todayISO();
    const yesterday = addDays(today, -1);

    const shortcutsHTML = `
      <div class="cal-shortcuts">
        <button type="button" class="cal-shortcut-btn ${selectedISO === today ? 'is-active' : ''}" data-cal-quick="today">Today</button>
        <button type="button" class="cal-shortcut-btn ${selectedISO === yesterday ? 'is-active' : ''}" data-cal-quick="yesterday">Yesterday</button>
      </div>
    `;

    if (mode === 'months') {
      const yr = Number(viewMonth.slice(0, 4));
      const curM = Number(viewMonth.slice(5, 7));
      const monthBtns = [];
      for (let m = 1; m <= 12; m += 1) {
        const key = `${String(yr).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
        const label = formatMonthShort(key);
        monthBtns.push(`
          <button type="button" class="cal-month-btn ${m === curM ? 'is-selected' : ''}" data-cal-month="${key}">${escapeHTML(label)}</button>
        `);
      }

      inner.innerHTML = `
        ${shortcutsHTML}
        <div class="cal-header">
          <button type="button" class="cal-title-btn is-open" data-cal-mode="days">
            <span>${yr}</span>
            ${ICONS.chevronRight}
          </button>
          <div class="cal-nav">
            <button type="button" class="cal-nav-btn" data-cal-yr="-1" aria-label="Previous year">${ICONS.chevronLeft}</button>
            <button type="button" class="cal-nav-btn" data-cal-yr="1" aria-label="Next year">${ICONS.chevronRight}</button>
          </div>
        </div>
        <div class="cal-months">${monthBtns.join('')}</div>
      `;
      return;
    }

    const grid = calendarMonthGrid(viewMonth);
    const blanks = Array.from({ length: grid.firstWeekday }, () => '<span class="cal-spacer"></span>').join('');
    const dayBtns = grid.days
      .map(({ day, iso }) => {
        const isSel = iso === selectedISO;
        const isToday = iso === today;
        const cls = ['cal-day', isSel ? 'is-selected' : '', isToday && !isSel ? 'is-today' : '']
          .filter(Boolean)
          .join(' ');
        return `<button type="button" class="${cls}" data-cal-iso="${iso}" aria-pressed="${isSel ? 'true' : 'false'}">${day}</button>`;
      })
      .join('');

    inner.innerHTML = `
      ${shortcutsHTML}
      <div class="cal-header">
        <button type="button" class="cal-title-btn" data-cal-mode="months">
          <span>${escapeHTML(formatMonth(viewMonth))}</span>
          ${ICONS.chevronRight}
        </button>
        <div class="cal-nav">
          <button type="button" class="cal-nav-btn" data-cal-shift="-1" aria-label="Previous month">${ICONS.chevronLeft}</button>
          <button type="button" class="cal-nav-btn" data-cal-shift="1" aria-label="Next month">${ICONS.chevronRight}</button>
        </div>
      </div>
      <div class="cal-weekdays">
        ${WEEKDAYS.map((w) => `<span>${w}</span>`).join('')}
      </div>
      <div class="cal-days">
        ${blanks}${dayBtns}
      </div>
    `;
  }

  inner.addEventListener('click', (e) => {
    const quickBtn = e.target.closest('[data-cal-quick]');
    if (quickBtn) {
      const today = todayISO();
      const target = quickBtn.dataset.calQuick === 'yesterday' ? addDays(today, -1) : today;
      selectedISO = target;
      viewMonth = monthKey(target);
      mode = 'days';
      render();
      if (onChange) onChange(target);
      return;
    }

    const modeBtn = e.target.closest('[data-cal-mode]');
    if (modeBtn) {
      mode = modeBtn.dataset.calMode;
      render();
      return;
    }

    const shiftBtn = e.target.closest('[data-cal-shift]');
    if (shiftBtn) {
      viewMonth = shiftMonth(viewMonth, Number(shiftBtn.dataset.calShift));
      render();
      return;
    }

    const yrBtn = e.target.closest('[data-cal-yr]');
    if (yrBtn) {
      const nextYr = Number(viewMonth.slice(0, 4)) + Number(yrBtn.dataset.calYr);
      if (nextYr >= 1970 && nextYr <= 2100) {
        viewMonth = `${String(nextYr).padStart(4, '0')}-${viewMonth.slice(5, 7)}`;
        render();
      }
      return;
    }

    const monthBtn = e.target.closest('[data-cal-month]');
    if (monthBtn) {
      viewMonth = monthBtn.dataset.calMonth;
      mode = 'days';
      render();
      return;
    }

    const dayBtn = e.target.closest('[data-cal-iso]');
    if (dayBtn) {
      selectedISO = dayBtn.dataset.calIso;
      render();
      if (onChange) onChange(selectedISO);
    }
  });

  function setVisible(show) {
    visible = Boolean(show);
    wrap.classList.toggle('is-open', visible);
    wrap.setAttribute('aria-hidden', visible ? 'false' : 'true');
  }

  function setValue(iso) {
    if (!isValidISO(iso)) return;
    selectedISO = iso;
    viewMonth = monthKey(iso);
    render();
  }

  render();

  return {
    el: wrap,
    setVisible,
    isVisible: () => visible,
    setValue,
    getValue: () => selectedISO,
  };
}
