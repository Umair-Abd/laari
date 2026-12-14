import { rateFor } from '../model.js?v=11';
import { getState, getDerived, setManualRate } from '../store.js?v=11';
import { openSheet, showToast, escapeHTML } from '../ui.js?v=11';

export function openManualRateSheet(code) {
  const state = getState();
  const derived = getDerived();
  const main = state.settings.currency;
  const hasManual = Boolean(state.settings.manualRates?.[code]);
  const autoRate = rateFor(code, { main, usdRates: derived.usdRates, manualRates: {} });
  const curRate = hasManual ? state.settings.manualRates[code] : autoRate;

  let valStr = Number(curRate.toFixed(4)).toString();

  const parseRate = (s) => {
    const n = Number(s);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  openSheet({
    title: `${code} to ${main}`,
    primaryLabel: 'Save',
    primaryDisabled: parseRate(valStr) === null,
    onPrimary(handle) {
      const r = parseRate(valStr);
      if (!r) return;
      setManualRate(code, r);
      handle.close(true);
      showToast(`Manual rate saved for ${code}`);
    },
    onRenderBody(bodyEl, handle) {
      bodyEl.innerHTML = `
        <div class="section-header" style="padding-top:4px;">Manual Exchange Rate</div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="rate-val">1 ${escapeHTML(code)} =</label>
            <input id="rate-val" type="text" inputmode="decimal" class="form-control tabular" value="${escapeHTML(valStr)}" autocomplete="off">
            <span style="color:var(--label-2); font-size:15px;">${escapeHTML(main)}</span>
          </div>
        </div>
        <div class="section-footer">Automatic rate: 1 ${escapeHTML(code)} = ${autoRate.toFixed(4)} ${escapeHTML(main)}</div>
        ${
          hasManual
            ? `
          <div class="spacer-24"></div>
          <div class="inset-group">
            <button type="button" class="list-row list-row-tap no-glyph row-primary-link" data-use-auto>
              <div class="row-main"><div class="row-title" style="color:var(--ios-blue); text-align:center;">Use Automatic Rate</div></div>
            </button>
          </div>
        `
            : ''
        }
      `;

      const input = bodyEl.querySelector('#rate-val');
      input.addEventListener('input', () => {
        valStr = input.value.replace(/[^0-9.]/g, '');
        if (valStr !== input.value) input.value = valStr;
        handle.setPrimaryEnabled(parseRate(valStr) !== null);
      });

      const autoBtn = bodyEl.querySelector('[data-use-auto]');
      if (autoBtn) {
        autoBtn.addEventListener('click', () => {
          setManualRate(code, null);
          handle.close(true);
          showToast(`Using automatic rate for ${code}`);
        });
      }

      input.focus();
    },
  });
}
