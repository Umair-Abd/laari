import { parseAmount, centsToInput, getCurrencySymbol } from '../model.js?v=12';
import { getState, upsertBudget, deleteBudget } from '../store.js?v=12';
import { openSheet, openActionSheet, showToast, escapeHTML } from '../ui.js?v=12';

function sanitizeDecimalInput(raw) {
  let cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx !== -1) {
    cleaned = cleaned.slice(0, dotIdx + 1) + cleaned.slice(dotIdx + 1).replace(/\./g, '');
    const parts = cleaned.split('.');
    cleaned = `${parts[0]}.${parts[1].slice(0, 2)}`;
  }
  return cleaned;
}

export function openBudgetSheet(existingBudget = null) {
  const state = getState();
  const isEdit = Boolean(existingBudget);
  const symbol = getCurrencySymbol(state.settings.currency);

  const takenCats = new Set(state.budgets.map((b) => b.categoryId ?? '__overall__'));
  const options = [];
  if (isEdit) {
    if (existingBudget.categoryId === null) {
      options.push({ value: '', label: 'Overall Monthly Budget' });
    } else {
      const cat = state.categories.find((c) => c.id === existingBudget.categoryId);
      options.push({
        value: existingBudget.categoryId,
        label: cat ? `${cat.emoji} ${cat.name}` : 'Category',
      });
    }
  } else {
    if (!takenCats.has('__overall__')) {
      options.push({ value: '', label: 'Overall Monthly Budget' });
    }
    for (const cat of state.categories) {
      if (cat.kind === 'expense' && !takenCats.has(cat.id)) {
        options.push({ value: cat.id, label: `${cat.emoji} ${cat.name}` });
      }
    }
  }

  if (options.length === 0) {
    showToast('All categories already have a budget');
    return;
  }

  const draft = {
    categoryId: isEdit ? (existingBudget.categoryId ?? '') : options[0].value,
    amountStr: isEdit ? centsToInput(existingBudget.amount) : '',
  };
  const initialSnapshot = JSON.stringify(draft);

  const isValid = () => parseAmount(draft.amountStr) !== null;

  openSheet({
    title: isEdit ? 'Edit Budget' : 'New Budget',
    primaryLabel: isEdit ? 'Save' : 'Add',
    primaryDisabled: !isValid(),
    isDirty: () => JSON.stringify(draft) !== initialSnapshot,
    onPrimary(handle) {
      const cents = parseAmount(draft.amountStr);
      if (!cents) return;
      upsertBudget({
        id: isEdit ? existingBudget.id : null,
        categoryId: draft.categoryId === '' ? null : draft.categoryId,
        amount: cents,
      });
      handle.close(true);
      showToast(isEdit ? 'Budget updated' : 'Budget added');
    },
    onRenderBody(bodyEl, handle) {
      bodyEl.innerHTML = `
        <div class="amount-stage is-transfer">
          <span class="amount-currency">${escapeHTML(symbol)}</span>
          <input type="text" inputmode="decimal" class="amount-input" placeholder="0.00" aria-label="Monthly budget limit" value="${escapeHTML(draft.amountStr)}" autocomplete="off">
        </div>
        <div class="section-header">Applies To</div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="budget-cat">Budget</label>
            <select id="budget-cat" class="form-control" ${isEdit ? 'disabled' : ''}>
              ${options
                .map(
                  (o) => `<option value="${escapeHTML(o.value)}" ${o.value === draft.categoryId ? 'selected' : ''}>${escapeHTML(o.label)}</option>`
                )
                .join('')}
            </select>
          </div>
        </div>
        <div class="section-footer" data-budget-footer></div>
      `;

      if (isEdit) {
        const delDiv = document.createElement('div');
        delDiv.innerHTML = `
          <div class="spacer-24"></div>
          <div class="inset-group">
            <button type="button" class="list-row list-row-tap no-glyph row-destructive" data-delete-budget>Delete Budget</button>
          </div>
        `;
        bodyEl.appendChild(delDiv);
        delDiv.querySelector('[data-delete-budget]').addEventListener('click', () => {
          openActionSheet({
            title: 'Delete this budget?',
            actions: [
              {
                label: 'Delete Budget',
                role: 'destructive',
                onClick: () => {
                  deleteBudget(existingBudget.id);
                  handle.close(true);
                  showToast('Budget deleted');
                },
              },
            ],
          });
        });
      }

      const amountInput = bodyEl.querySelector('.amount-input');
      const catSelect = bodyEl.querySelector('#budget-cat');
      const footer = bodyEl.querySelector('[data-budget-footer]');

      const sync = () => {
        const ok = isValid();
        handle.setPrimaryEnabled(ok);
        footer.textContent = ok
          ? 'Monthly spending limit resets on the 1st of each month.'
          : 'Enter a monthly budget amount greater than zero.';
      };

      amountInput.addEventListener('input', () => {
        const clean = sanitizeDecimalInput(amountInput.value);
        if (clean !== amountInput.value) amountInput.value = clean;
        draft.amountStr = clean;
        sync();
      });

      catSelect.addEventListener('change', () => {
        draft.categoryId = catSelect.value;
      });

      sync();
      if (!isEdit) amountInput.focus();
    },
  });
}
