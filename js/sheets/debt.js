import {
  parseAmount,
  formatMoney,
  formatShortDate,
  debtBalance,
  todayISO,
  compareISO,
  getCurrencySymbol,
} from '../model.js?v=11';
import {
  getState,
  upsertDebt,
  deleteDebt,
  addDebtEntry,
  deleteDebtEntry,
} from '../store.js?v=11';
import { ICONS } from '../icons.js?v=11';
import {
  openSheet,
  openAlert,
  openActionSheet,
  createSegmentedControl,
  createSwitch,
  showToast,
  escapeHTML,
  glyphHTML,
} from '../ui.js?v=11';
import { openCurrencySheet } from './currency.js?v=11';

function sanitizeDecimal(raw) {
  let cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx !== -1) {
    cleaned = cleaned.slice(0, dotIdx + 1) + cleaned.slice(dotIdx + 1).replace(/\./g, '');
    const parts = cleaned.split('.');
    cleaned = `${parts[0]}.${parts[1].slice(0, 2)}`;
  }
  return cleaned;
}

export function openDebtCreateSheet() {
  const state = getState();
  const draft = {
    direction: 'lent',
    person: '',
    amountStr: '',
    currency: state.settings.currency,
    date: todayISO(),
    accountId: '',
    hasDueDate: false,
    dueDate: todayISO(),
    note: '',
  };

  const initialSnapshot = JSON.stringify(draft);

  const validate = () => {
    const errs = [];
    if (!draft.person.trim()) errs.push('Enter a person name');
    if (!parseAmount(draft.amountStr)) errs.push('Enter an amount');
    return errs;
  };

  openSheet({
    title: 'New Debt / IOU',
    primaryLabel: 'Add',
    primaryDisabled: true,
    isDirty: () => JSON.stringify(draft) !== initialSnapshot,
    onPrimary(handle) {
      if (validate().length > 0) return;
      upsertDebt({
        person: draft.person.trim(),
        direction: draft.direction,
        currency: draft.currency,
        note: draft.note,
        dueDate: draft.hasDueDate ? draft.dueDate : null,
        initialEntry: {
          amount: parseAmount(draft.amountStr),
          date: draft.date,
          accountId: draft.accountId || null,
          note: draft.note,
        },
      });
      handle.close(true);
      showToast('IOU recorded');
    },
    onRenderBody(bodyEl, handle) {
      const segWrap = document.createElement('div');
      segWrap.className = 'sheet-pad';

      const formDiv = document.createElement('div');
      formDiv.innerHTML = `
        <div class="amount-stage is-income" data-debt-stage>
          <span class="amount-currency" data-debt-sym>${escapeHTML(getCurrencySymbol(draft.currency))}</span>
          <input type="text" inputmode="decimal" class="amount-input" placeholder="0.00" aria-label="Amount" autocomplete="off">
        </div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="debt-person">Person</label>
            <input id="debt-person" type="text" class="form-control" placeholder="Name" maxlength="40" autocomplete="off">
          </div>
          <button type="button" class="list-row list-row-tap no-glyph inset-16" data-debt-cur-btn>
            <div class="row-main"><div class="row-title">Currency</div></div>
            <div class="row-trail">
              <span class="row-value" data-debt-cur-val>${escapeHTML(draft.currency)}</span>
              <span class="row-chevron">${ICONS.chevronRight}</span>
            </div>
          </button>
          <div class="form-row">
            <label class="form-label" for="debt-date">Date</label>
            <input id="debt-date" type="date" class="form-control" value="${escapeHTML(draft.date)}">
          </div>
          <div class="form-row">
            <label class="form-label" for="debt-acc">Account</label>
            <select id="debt-acc" class="form-control"></select>
          </div>
          <div class="form-row">
            <span class="form-label" style="flex:1;">Due Date</span>
            <div data-due-switch></div>
          </div>
          <div class="form-row" data-due-row style="display:none;">
            <label class="form-label" for="debt-due">Date</label>
            <input id="debt-due" type="date" class="form-control" value="${escapeHTML(draft.dueDate)}">
          </div>
          <div class="form-row">
            <label class="form-label" for="debt-note">Note</label>
            <input id="debt-note" type="text" class="form-control" placeholder="What it's for (optional)" maxlength="120">
          </div>
        </div>
        <div class="section-footer" data-debt-footer></div>
      `;

      bodyEl.append(segWrap, formDiv);

      const stage = formDiv.querySelector('[data-debt-stage]');
      const symEl = formDiv.querySelector('[data-debt-sym]');
      const amountInput = formDiv.querySelector('.amount-input');
      const personInput = formDiv.querySelector('#debt-person');
      const curBtn = formDiv.querySelector('[data-debt-cur-btn]');
      const curVal = formDiv.querySelector('[data-debt-cur-val]');
      const dateInput = formDiv.querySelector('#debt-date');
      const accSelect = formDiv.querySelector('#debt-acc');
      const dueRow = formDiv.querySelector('[data-due-row]');
      const dueInput = formDiv.querySelector('#debt-due');
      const noteInput = formDiv.querySelector('#debt-note');
      const footer = formDiv.querySelector('[data-debt-footer]');

      const populateAccounts = () => {
        const matching = getState().accounts.filter((a) => (a.currency || state.settings.currency) === draft.currency);
        if (!matching.some((a) => a.id === draft.accountId)) {
          draft.accountId = '';
        }
        accSelect.innerHTML = [
          `<option value="">Don't Link to an Account</option>`,
          ...matching.map(
            (a) => `<option value="${escapeHTML(a.id)}" ${a.id === draft.accountId ? 'selected' : ''}>${escapeHTML(a.emoji)} ${escapeHTML(a.name)}</option>`
          ),
        ].join('');
      };

      const sync = () => {
        const errs = validate();
        handle.setPrimaryEnabled(errs.length === 0);
        footer.textContent = errs.join(' · ');
      };

      const seg = createSegmentedControl({
        options: [
          { value: 'lent', label: 'I Lent' },
          { value: 'borrowed', label: 'I Borrowed' },
        ],
        value: draft.direction,
        ariaLabel: 'Debt direction',
        onChange(val) {
          draft.direction = val;
          stage.className = `amount-stage is-${val === 'lent' ? 'income' : 'expense'}`;
        },
      });
      segWrap.appendChild(seg.el);

      const dueSw = createSwitch({
        checked: false,
        ariaLabel: 'Set due date',
        onChange(val) {
          draft.hasDueDate = val;
          dueRow.style.display = val ? 'flex' : 'none';
        },
      });
      formDiv.querySelector('[data-due-switch]').appendChild(dueSw.el);

      curBtn.addEventListener('click', () => {
        openCurrencySheet(draft.currency, (code) => {
          draft.currency = code;
          curVal.textContent = code;
          symEl.textContent = getCurrencySymbol(code);
          populateAccounts();
        });
      });

      amountInput.addEventListener('input', () => {
        const clean = sanitizeDecimal(amountInput.value);
        if (clean !== amountInput.value) amountInput.value = clean;
        draft.amountStr = clean;
        sync();
      });
      personInput.addEventListener('input', () => {
        draft.person = personInput.value;
        sync();
      });
      dateInput.addEventListener('change', () => { draft.date = dateInput.value; });
      accSelect.addEventListener('change', () => { draft.accountId = accSelect.value; });
      dueInput.addEventListener('change', () => { draft.dueDate = dueInput.value; });
      noteInput.addEventListener('input', () => { draft.note = noteInput.value; });

      populateAccounts();
      sync();
      amountInput.focus();
    },
  });
}

export function openDebtEditSheet(debt, { onSaved } = {}) {
  const draft = {
    person: debt.person,
    note: debt.note || '',
    hasDueDate: Boolean(debt.dueDate),
    dueDate: debt.dueDate || todayISO(),
  };

  openSheet({
    title: 'Edit Debt',
    primaryLabel: 'Save',
    primaryDisabled: !draft.person.trim(),
    onPrimary(handle) {
      if (!draft.person.trim()) return;
      upsertDebt({
        id: debt.id,
        person: draft.person.trim(),
        note: draft.note,
        dueDate: draft.hasDueDate ? draft.dueDate : null,
      });
      handle.close(true);
      showToast('Debt updated');
      if (onSaved) onSaved();
    },
    onRenderBody(bodyEl, handle) {
      bodyEl.innerHTML = `
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="ed-person">Person</label>
            <input id="ed-person" type="text" class="form-control" value="${escapeHTML(draft.person)}" maxlength="40">
          </div>
          <div class="form-row">
            <span class="form-label" style="flex:1;">Due Date</span>
            <div data-ed-due-sw></div>
          </div>
          <div class="form-row" data-ed-due-row style="display:${draft.hasDueDate ? 'flex' : 'none'}">
            <label class="form-label" for="ed-due">Date</label>
            <input id="ed-due" type="date" class="form-control" value="${escapeHTML(draft.dueDate)}">
          </div>
          <div class="form-row">
            <label class="form-label" for="ed-note">Note</label>
            <input id="ed-note" type="text" class="form-control" value="${escapeHTML(draft.note)}" maxlength="120">
          </div>
        </div>
      `;

      const personInput = bodyEl.querySelector('#ed-person');
      const dueRow = bodyEl.querySelector('[data-ed-due-row]');
      const dueInput = bodyEl.querySelector('#ed-due');
      const noteInput = bodyEl.querySelector('#ed-note');

      const sw = createSwitch({
        checked: draft.hasDueDate,
        ariaLabel: 'Due date',
        onChange(val) {
          draft.hasDueDate = val;
          dueRow.style.display = val ? 'flex' : 'none';
        },
      });
      bodyEl.querySelector('[data-ed-due-sw]').appendChild(sw.el);

      personInput.addEventListener('input', () => {
        draft.person = personInput.value;
        handle.setPrimaryEnabled(draft.person.trim().length > 0);
      });
      dueInput.addEventListener('change', () => { draft.dueDate = dueInput.value; });
      noteInput.addEventListener('input', () => { draft.note = noteInput.value; });
    },
  });
}

export function openDebtEntrySheet(debtId, entryType = 'repayment', { onDone } = {}) {
  const state = getState();
  const debt = state.debts.find((d) => d.id === debtId);
  if (!debt) return;

  const bal = debtBalance(debt);
  const symbol = getCurrencySymbol(debt.currency);
  const matchingAccounts = state.accounts.filter((a) => (a.currency || state.settings.currency) === debt.currency);

  const draft = {
    amountStr: '',
    date: todayISO(),
    accountId: '',
    note: '',
  };

  const validate = () => {
    const cents = parseAmount(draft.amountStr);
    if (!cents) return 'Enter an amount';
    if (entryType === 'repayment' && cents > bal) {
      return `Repayment cannot exceed remaining balance (${formatMoney(bal, debt.currency)})`;
    }
    return '';
  };

  openSheet({
    title: entryType === 'repayment' ? 'Record Repayment' : 'Add More',
    primaryLabel: 'Save',
    primaryDisabled: true,
    onPrimary(handle) {
      if (validate()) return;
      addDebtEntry(debtId, {
        type: entryType,
        amount: parseAmount(draft.amountStr),
        date: draft.date,
        accountId: draft.accountId || null,
        note: draft.note,
      });
      handle.close(true);
      showToast(entryType === 'repayment' ? 'Repayment recorded' : 'Amount added');
      if (onDone) onDone();
    },
    onRenderBody(bodyEl, handle) {
      bodyEl.innerHTML = `
        <div class="amount-stage is-${entryType === 'repayment' ? 'income' : 'transfer'}">
          <span class="amount-currency">${escapeHTML(symbol)}</span>
          <input type="text" inputmode="decimal" class="amount-input" placeholder="0.00" aria-label="Amount" autocomplete="off">
        </div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="de-date">Date</label>
            <input id="de-date" type="date" class="form-control" value="${escapeHTML(draft.date)}">
          </div>
          <div class="form-row">
            <label class="form-label" for="de-acc">Account</label>
            <select id="de-acc" class="form-control">
              <option value="">Don't Link to an Account</option>
              ${matchingAccounts.map((a) => `<option value="${escapeHTML(a.id)}">${escapeHTML(a.emoji)} ${escapeHTML(a.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-row">
            <label class="form-label" for="de-note">Note</label>
            <input id="de-note" type="text" class="form-control" placeholder="Optional note" maxlength="100">
          </div>
        </div>
        <div class="section-footer" data-de-footer></div>
      `;

      const amountInput = bodyEl.querySelector('.amount-input');
      const dateInput = bodyEl.querySelector('#de-date');
      const accSelect = bodyEl.querySelector('#de-acc');
      const noteInput = bodyEl.querySelector('#de-note');
      const footer = bodyEl.querySelector('[data-de-footer]');

      const sync = () => {
        const err = validate();
        handle.setPrimaryEnabled(!err);
        footer.textContent = err || `Remaining balance: ${formatMoney(bal, debt.currency)}`;
      };

      amountInput.addEventListener('input', () => {
        const clean = sanitizeDecimal(amountInput.value);
        if (clean !== amountInput.value) amountInput.value = clean;
        draft.amountStr = clean;
        sync();
      });
      dateInput.addEventListener('change', () => { draft.date = dateInput.value; });
      accSelect.addEventListener('change', () => { draft.accountId = accSelect.value; });
      noteInput.addEventListener('input', () => { draft.note = noteInput.value; });

      sync();
      amountInput.focus();
    },
  });
}

export function openDebtDetailSheet(debtId) {
  let detailHandle = null;
  let contentEl = null;

  const renderDetail = () => {
    const state = getState();
    const debt = state.debts.find((d) => d.id === debtId);
    if (!debt) {
      if (detailHandle) detailHandle.close(true);
      return;
    }

    const bal = debtBalance(debt);
    const isLent = debt.direction === 'lent';
    const settled = bal <= 0;
    const accMap = new Map(state.accounts.map((a) => [a.id, a]));
    detailHandle.setTitle(debt.person);

    const entries = [...(debt.entries || [])].sort((a, b) => compareISO(b.date, a.date));

    contentEl.innerHTML = `
      <div class="card" style="text-align:center;">
        <div style="margin-bottom:8px;">
          ${glyphHTML(debt.person.slice(0, 1).toUpperCase(), isLent ? 'green' : 'red', 48)}
        </div>
        <div class="row-sub">${settled ? 'Settled' : (isLent ? 'Owes you' : 'You owe')}</div>
        <div class="tabular" style="font-family:var(--font-rounded); font-size:32px; line-height:38px; font-weight:700; margin-top:2px; color:${settled ? 'var(--label-2)' : (isLent ? 'var(--ios-green)' : 'var(--ios-red)')};">
          ${escapeHTML(formatMoney(Math.max(0, bal), debt.currency))}
        </div>
        ${debt.dueDate && !settled ? `<div class="row-sub" style="margin-top:4px;">Due ${escapeHTML(formatShortDate(debt.dueDate))}</div>` : ''}
        ${debt.note ? `<div class="row-sub" style="margin-top:2px;">${escapeHTML(debt.note)}</div>` : ''}

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:14px;">
          <button type="button" class="btn-primary" style="height:44px; border-radius:11px;" data-debt-act="repayment" ${settled ? 'disabled' : ''}>Record Repayment</button>
          <button type="button" class="btn-secondary" data-debt-act="principal">Add More</button>
        </div>
      </div>

      <div class="section-header">History</div>
      <div class="inset-group">
        ${entries
          .map((e) => {
            const acc = e.accountId ? accMap.get(e.accountId) : null;
            const title = e.type === 'repayment' ? 'Repayment' : (isLent ? 'Lent' : 'Borrowed');
            const subParts = [formatShortDate(e.date)];
            if (acc) subParts.push(acc.name);
            if (e.note) subParts.push(e.note);
            return `
              <button type="button" class="list-row list-row-tap no-glyph" data-del-entry="${escapeHTML(e.id)}">
                <div class="row-main">
                  <div class="row-title">${escapeHTML(title)}</div>
                  <div class="row-sub">${escapeHTML(subParts.join(' · '))}</div>
                </div>
                <div class="row-trail">
                  <span class="row-amount tabular ${e.type === 'repayment' ? 'is-income' : ''}">${e.type === 'repayment' ? '−' : '+'}${escapeHTML(formatMoney(e.amount, debt.currency))}</span>
                </div>
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="spacer-24"></div>
      <div class="inset-group">
        <button type="button" class="list-row list-row-tap no-glyph row-primary-link" data-debt-act="edit">
          <div class="row-main"><div class="row-title" style="color:var(--ios-blue); text-align:center;">Edit Details</div></div>
        </button>
        <button type="button" class="list-row list-row-tap no-glyph row-destructive" data-debt-act="delete">
          Delete Debt
        </button>
      </div>
    `;
  };

  detailHandle = openSheet({
    title: 'Debt',
    hidePrimary: true,
    onRenderBody(bodyEl, handle) {
      detailHandle = handle;
      contentEl = bodyEl;
      bodyEl.addEventListener('click', (e) => {
        const actBtn = e.target.closest('[data-debt-act]');
        if (actBtn) {
          const act = actBtn.dataset.debtAct;
          if (act === 'repayment' || act === 'principal') {
            openDebtEntrySheet(debtId, act, { onDone: renderDetail });
          } else if (act === 'edit') {
            const d = getState().debts.find((x) => x.id === debtId);
            if (d) openDebtEditSheet(d, { onSaved: renderDetail });
          } else if (act === 'delete') {
            const d = getState().debts.find((x) => x.id === debtId);
            if (!d) return;
            openAlert({
              title: `Delete "${d.person}"?`,
              message: 'This will remove this debt and its repayment history.',
              buttons: [
                { label: 'Cancel', role: 'cancel' },
                {
                  label: 'Delete',
                  role: 'destructive',
                  onClick: () => {
                    deleteDebt(debtId);
                    detailHandle.close(true);
                    showToast('Debt deleted');
                  },
                },
              ],
            });
          }
          return;
        }

        const entryBtn = e.target.closest('[data-del-entry]');
        if (entryBtn) {
          const d = getState().debts.find((x) => x.id === debtId);
          if (!d || d.entries.length <= 1) {
            showToast('Delete the debt to remove its only entry');
            return;
          }
          const eid = entryBtn.dataset.delEntry;
          openActionSheet({
            title: 'Delete this entry?',
            actions: [
              {
                label: 'Delete Entry',
                role: 'destructive',
                onClick: () => {
                  deleteDebtEntry(debtId, eid);
                  showToast('Entry deleted');
                  renderDetail();
                },
              },
            ],
          });
        }
      });

      renderDetail();
    },
  });
}
