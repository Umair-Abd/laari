import { getCurrencyList } from '../model.js?v=12';
import { ICONS } from '../icons.js?v=12';
import { openSheet, escapeHTML } from '../ui.js?v=12';

export function openCurrencySheet(currentCode, onSelect) {
  const allCurrencies = getCurrencyList();

  openSheet({
    title: 'Currency',
    hidePrimary: true,
    onRenderBody(bodyEl, handle) {
      bodyEl.innerHTML = `
        <div class="sheet-pad" style="margin-bottom:12px;">
          <div class="search-box">
            ${ICONS.search}
            <input type="search" class="search-input" placeholder="Search currency" aria-label="Search currency" autocomplete="off">
            <button type="button" class="search-clear" aria-label="Clear search">${ICONS.xmarkCircle}</button>
          </div>
        </div>
        <div class="inset-group" data-currency-list></div>
      `;

      const input = bodyEl.querySelector('.search-input');
      const clearBtn = bodyEl.querySelector('.search-clear');
      const listEl = bodyEl.querySelector('[data-currency-list]');

      const renderList = (query = '') => {
        const q = query.trim().toLowerCase();
        const filtered = q
          ? allCurrencies.filter(
              (c) =>
                c.code.toLowerCase().includes(q) ||
                c.name.toLowerCase().includes(q) ||
                c.symbol.toLowerCase().includes(q)
            )
          : allCurrencies;

        if (filtered.length === 0) {
          listEl.innerHTML = `<div class="list-row no-glyph"><div class="row-main"><div class="row-sub">No matching currencies</div></div></div>`;
          return;
        }

        listEl.innerHTML = filtered
          .map(
            (c) => `
          <button type="button" class="list-row list-row-tap no-glyph" data-code="${escapeHTML(c.code)}">
            <div class="row-main">
              <div class="row-title">${escapeHTML(c.code)} · ${escapeHTML(c.name)}</div>
              <div class="row-sub">Symbol: ${escapeHTML(c.symbol)}</div>
            </div>
            <div class="row-trail">
              ${c.code === currentCode ? `<span class="row-check">${ICONS.checkmark}</span>` : ''}
            </div>
          </button>
        `
          )
          .join('');
      };

      input.addEventListener('input', () => {
        clearBtn.classList.toggle('is-visible', input.value.length > 0);
        renderList(input.value);
      });

      clearBtn.addEventListener('click', () => {
        input.value = '';
        clearBtn.classList.remove('is-visible');
        renderList('');
        input.focus();
      });

      listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-code]');
        if (!btn) return;
        const code = btn.dataset.code;
        if (onSelect) onSelect(code);
        handle.close(true);
      });

      renderList('');
    },
  });
}
