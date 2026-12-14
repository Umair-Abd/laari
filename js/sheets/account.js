import {
  ACCOUNT_TYPES,
  IOS_COLORS,
  parseSignedAmount,
  centsToInput,
  getCurrencySymbol,
} from '../model.js?v=12';
import {
  getState,
  upsertAccount,
  deleteAccount,
  countAccountTransactions,
} from '../store.js?v=12';
import { ICONS } from '../icons.js?v=12';
import { openSheet, openAlert, showToast, escapeHTML, glyphHTML } from '../ui.js?v=12';
import { openCurrencySheet } from './currency.js?v=12';

function sanitizeSignedDecimal(raw) {
  const trimmed = raw.trim();
  const neg = trimmed.startsWith('-');
  let body = (neg ? trimmed.slice(1) : trimmed).replace(/[^0-9.]/g, '');
  const dotIdx = body.indexOf('.');
  if (dotIdx !== -1) {
    body = body.slice(0, dotIdx + 1) + body.slice(dotIdx + 1).replace(/\./g, '');
    const parts = body.split('.');
    body = `${parts[0]}.${parts[1].slice(0, 2)}`;
  }
  return (neg ? '-' : '') + body;
}

export function openAccountSheet(existingAccount = null) {
  const state = getState();
  const isEdit = Boolean(existingAccount);
  const txCount = isEdit ? countAccountTransactions(existingAccount.id) : 0;
  const currencyLocked = isEdit && txCount > 0;

  const draft = isEdit
    ? {
        name: existingAccount.name,
        type: existingAccount.type,
        emoji: existingAccount.emoji,
        color: existingAccount.color,
        currency: existingAccount.currency || state.settings.currency,
        openingStr: centsToInput(existingAccount.openingBalance || 0),
      }
    : {
        name: '',
        type: 'bank',
        emoji: '🏦',
        color: 'blue',
        currency: state.settings.currency,
        openingStr: '0.00',
      };

  const initialSnapshot = JSON.stringify(draft);

  const validate = () => {
    const errors = [];
    if (!draft.name.trim()) errors.push('Enter an account name');
    if (parseSignedAmount(draft.openingStr) === null) errors.push('Enter a valid opening balance');
    return errors;
  };

  openSheet({
    title: isEdit ? 'Edit Account' : 'New Account',
    primaryLabel: isEdit ? 'Save' : 'Add',
    primaryDisabled: validate().length > 0,
    isDirty: () => JSON.stringify(draft) !== initialSnapshot,
    onPrimary(handle) {
      if (validate().length > 0) return;
      const openingBalance = parseSignedAmount(draft.openingStr) ?? 0;
      upsertAccount({
        id: isEdit ? existingAccount.id : null,
        name: draft.name.trim(),
        type: draft.type,
        emoji: draft.emoji.trim() || '🏦',
        color: draft.color,
        currency: draft.currency,
        openingBalance,
      });
      handle.close(true);
      showToast(isEdit ? 'Account updated' : 'Account added');
    },
    onRenderBody(bodyEl, handle) {
      bodyEl.innerHTML = `
        <div style="display:flex; justify-content:center; padding:8px 0 16px;" data-acc-preview>
          ${glyphHTML(draft.emoji, draft.color, 64)}
        </div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="acc-name">Name</label>
            <input id="acc-name" type="text" class="form-control" placeholder="e.g. USD Card" value="${escapeHTML(draft.name)}" maxlength="40" autocomplete="off">
          </div>
          <div class="form-row">
            <label class="form-label" for="acc-type">Type</label>
            <select id="acc-type" class="form-control">
              ${ACCOUNT_TYPES.map(
                (t) => `<option value="${t.value}" ${t.value === draft.type ? 'selected' : ''}>${escapeHTML(t.label)}</option>`
              ).join('')}
            </select>
          </div>
          <button type="button" class="list-row ${currencyLocked ? '' : 'list-row-tap'} no-glyph inset-16" data-pick-acc-currency ${currencyLocked ? 'disabled' : ''}>
            <div class="row-main"><div class="row-title">Currency</div></div>
            <div class="row-trail">
              <span class="row-value" data-acc-cur-val>${escapeHTML(draft.currency)}</span>
              ${currencyLocked ? '' : `<span class="row-chevron">${ICONS.chevronRight}</span>`}
            </div>
          </button>
          <div class="form-row">
            <label class="form-label" for="acc-emoji">Emoji</label>
            <input id="acc-emoji" type="text" class="form-control" value="${escapeHTML(draft.emoji)}" maxlength="4">
          </div>
          <div class="form-row">
            <label class="form-label" for="acc-opening" data-opening-label>Opening (${escapeHTML(getCurrencySymbol(draft.currency))})</label>
            <input id="acc-opening" type="text" inputmode="decimal" class="form-control" value="${escapeHTML(draft.openingStr)}" placeholder="0.00">
          </div>
        </div>
        ${currencyLocked ? '<div class="section-footer">Currency can\'t be changed after transactions are added.</div>' : ''}
        <div class="section-header">Color</div>
        <div class="inset-group">
          <div class="swatch-grid" data-swatches>
            ${IOS_COLORS.map(
              (c) => `<button type="button" class="swatch-btn ${c === draft.color ? 'is-selected' : ''}" data-color="${c}" style="background:var(--ios-${c}); --swatch-color:var(--ios-${c});" aria-label="${c}"></button>`
            ).join('')}
          </div>
        </div>
        <div class="section-footer" data-acc-footer></div>
      `;

      if (isEdit) {
        const delDiv = document.createElement('div');
        delDiv.innerHTML = `
          <div class="spacer-24"></div>
          <div class="inset-group">
            <button type="button" class="list-row list-row-tap no-glyph row-destructive" data-delete-acc>Delete Account</button>
          </div>
        `;
        bodyEl.appendChild(delDiv);

        delDiv.querySelector('[data-delete-acc]').addEventListener('click', () => {
          const cur = getState();
          if (cur.accounts.length <= 1) {
            openAlert({
              title: 'Cannot Delete Account',
              message: 'You must keep at least one account in Laari.',
              buttons: [{ label: 'OK', role: 'cancel' }],
            });
            return;
          }
          const cnt = countAccountTransactions(existingAccount.id);
          const msg = cnt > 0
            ? `Deleting "${existingAccount.name}" will also permanently remove ${cnt} ${cnt === 1 ? 'transaction' : 'transactions'} linked to it.`
            : `Are you sure you want to delete "${existingAccount.name}"?`;

          openAlert({
            title: 'Delete Account?',
            message: msg,
            buttons: [
              { label: 'Cancel', role: 'cancel' },
              {
                label: 'Delete',
                role: 'destructive',
                onClick: () => {
                  const res = deleteAccount(existingAccount.id);
                  if (res.ok) {
                    handle.close(true);
                    showToast('Account deleted');
                  }
                },
              },
            ],
          });
        });
      }

      const previewEl = bodyEl.querySelector('[data-acc-preview]');
      const nameInput = bodyEl.querySelector('#acc-name');
      const typeSelect = bodyEl.querySelector('#acc-type');
      const curBtn = bodyEl.querySelector('[data-pick-acc-currency]');
      const curValEl = bodyEl.querySelector('[data-acc-cur-val]');
      const openingLabel = bodyEl.querySelector('[data-opening-label]');
      const emojiInput = bodyEl.querySelector('#acc-emoji');
      const openingInput = bodyEl.querySelector('#acc-opening');
      const swatchesEl = bodyEl.querySelector('[data-swatches]');
      const footerEl = bodyEl.querySelector('[data-acc-footer]');

      const updatePreview = () => {
        previewEl.innerHTML = glyphHTML(draft.emoji || '🏦', draft.color, 64);
      };

      const sync = () => {
        const errs = validate();
        handle.setPrimaryEnabled(errs.length === 0);
        footerEl.textContent = errs.join(' · ');
      };

      curBtn.addEventListener('click', () => {
        if (currencyLocked) return;
        openCurrencySheet(draft.currency, (code) => {
          draft.currency = code;
          curValEl.textContent = code;
          openingLabel.textContent = `Opening (${getCurrencySymbol(code)})`;
        });
      });

      nameInput.addEventListener('input', () => {
        draft.name = nameInput.value;
        sync();
      });

      typeSelect.addEventListener('change', () => {
        draft.type = typeSelect.value;
      });

      emojiInput.addEventListener('input', () => {
        draft.emoji = emojiInput.value;
        updatePreview();
      });

      openingInput.addEventListener('input', () => {
        const clean = sanitizeSignedDecimal(openingInput.value);
        if (clean !== openingInput.value) openingInput.value = clean;
        draft.openingStr = clean;
        sync();
      });

      swatchesEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-color]');
        if (!btn) return;
        draft.color = btn.dataset.color;
        swatchesEl.querySelectorAll('.swatch-btn').forEach((b) => {
          b.classList.toggle('is-selected', b.dataset.color === draft.color);
        });
        updatePreview();
      });

      sync();
      if (!isEdit) nameInput.focus();
    },
  });
}
