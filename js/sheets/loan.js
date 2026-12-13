import {
  IOS_COLORS,
  parseAmount,
  centsToInput,
  computeMonthlyEMI,
  splitInstallment,
  loanStatus,
  formatMoney,
  formatShortDate,
  formatMonthYearShort,
  addMonthsClamped,
  todayISO,
  parseISO,
  compareISO,
  ordinalDay,
  getCurrencySymbol,
} from '../model.js?v=7';
import {
  getState,
  upsertLoan,
  deleteLoan,
  recordLoanPayment,
  undoLoanPayment,
  deleteLoanPayment,
} from '../store.js?v=7';
import { ICONS } from '../icons.js?v=7';
import { renderActivityRing } from '../charts.js?v=7';
import {
  openSheet,
  openAlert,
  openActionSheet,
  createSegmentedControl,
  showToast,
  escapeHTML,
  glyphHTML,
} from '../ui.js?v=7';
import { openCurrencySheet } from './currency.js?v=7';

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

function sanitizePercent(raw) {
  let cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx !== -1) {
    cleaned = cleaned.slice(0, dotIdx + 1) + cleaned.slice(dotIdx + 1).replace(/\./g, '');
    const parts = cleaned.split('.');
    cleaned = `${parts[0]}.${parts[1].slice(0, 3)}`;
  }
  return cleaned;
}

export function openLoanEditSheet(existingLoan = null, { onSaved, onDeleted } = {}) {
  const state = getState();
  const isEdit = Boolean(existingLoan);
  const hasPayments = isEdit && (existingLoan.payments || []).length > 0;
  const today = todayISO();
  const defaultDueDay = Math.min(28, parseISO(today).d);

  const draft = isEdit
    ? {
        name: existingLoan.name,
        lender: existingLoan.lender || '',
        emoji: existingLoan.emoji || '🏛️',
        color: existingLoan.color || 'indigo',
        currency: existingLoan.currency || state.settings.currency,
        principalStr: centsToInput(existingLoan.principal),
        aprStr: String(existingLoan.apr ?? 0),
        termStr: String(existingLoan.termMonths ?? 12),
        emiStr: centsToInput(existingLoan.emi),
        startDate: existingLoan.startDate || today,
        dueDay: existingLoan.dueDay || 1,
        nextDueDate: existingLoan.nextDueDate || addMonthsClamped(today, 1, existingLoan.dueDay || 1),
        accountId: existingLoan.accountId || '',
        categoryId: existingLoan.categoryId || 'cat-exp-bills',
        note: existingLoan.note || '',
      }
    : {
        name: '',
        lender: '',
        emoji: '🏛️',
        color: 'indigo',
        currency: state.settings.currency,
        principalStr: '',
        aprStr: '9.5',
        termStr: '60',
        emiStr: '',
        startDate: today,
        dueDay: defaultDueDay,
        nextDueDate: addMonthsClamped(today, 1, defaultDueDay),
        accountId: state.accounts.find((a) => (a.currency || state.settings.currency) === state.settings.currency)?.id || '',
        categoryId: 'cat-exp-bills',
        note: '',
      };

  const initialSnapshot = JSON.stringify(draft);
  let emiManuallyEdited = isEdit;

  const parseApr = (s) => {
    if (s.trim() === '') return 0;
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 && n <= 200 ? n : null;
  };
  const parseTerm = (s) => {
    const n = Number(s);
    return Number.isInteger(n) && n >= 1 && n <= 600 ? n : null;
  };

  const validate = () => {
    const errs = [];
    if (!draft.name.trim()) errs.push('Enter a loan name');
    if (!parseAmount(draft.principalStr)) errs.push('Enter principal amount');
    if (parseApr(draft.aprStr) === null) errs.push('Enter valid APR %');
    if (!parseTerm(draft.termStr)) errs.push('Term must be 1–600 months');
    if (!parseAmount(draft.emiStr)) errs.push('Enter monthly EMI');
    return errs;
  };

  openSheet({
    title: isEdit ? 'Edit Bank Loan' : 'New Bank Loan',
    primaryLabel: isEdit ? 'Save' : 'Add',
    primaryDisabled: validate().length > 0,
    isDirty: () => JSON.stringify(draft) !== initialSnapshot,
    onPrimary(handle) {
      if (validate().length > 0) return;
      upsertLoan({
        id: isEdit ? existingLoan.id : null,
        name: draft.name.trim(),
        lender: draft.lender.trim(),
        emoji: draft.emoji.trim() || '🏛️',
        color: draft.color,
        currency: draft.currency,
        principal: parseAmount(draft.principalStr),
        apr: parseApr(draft.aprStr) ?? 0,
        termMonths: parseTerm(draft.termStr),
        emi: parseAmount(draft.emiStr),
        startDate: draft.startDate,
        dueDay: Number(draft.dueDay),
        nextDueDate: isEdit && existingLoan.nextDueDate === null ? null : draft.nextDueDate,
        accountId: draft.accountId || null,
        categoryId: draft.categoryId || 'cat-exp-bills',
        note: draft.note,
      });
      handle.close(true);
      showToast(isEdit ? 'Loan updated' : 'Bank loan added');
      if (onSaved) onSaved();
    },
    onRenderBody(bodyEl, handle) {
      const expenseCats = state.categories.filter((c) => c.kind === 'expense');
      const dueDayOpts = [];
      for (let d = 1; d <= 28; d += 1) {
        dueDayOpts.push(`<option value="${d}" ${d === Number(draft.dueDay) ? 'selected' : ''}>${ordinalDay(d)} of month</option>`);
      }

      bodyEl.innerHTML = `
        <div style="display:flex; justify-content:center; padding:8px 0 16px;" data-loan-preview>
          ${glyphHTML(draft.emoji, draft.color, 64)}
        </div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="loan-name">Name</label>
            <input id="loan-name" type="text" class="form-control" placeholder="e.g. Housing Loan" value="${escapeHTML(draft.name)}" maxlength="40" autocomplete="off">
          </div>
          <div class="form-row">
            <label class="form-label" for="loan-lender">Bank</label>
            <input id="loan-lender" type="text" class="form-control" placeholder="e.g. Bank of Maldives" value="${escapeHTML(draft.lender)}" maxlength="40" autocomplete="off">
          </div>
          <button type="button" class="list-row ${hasPayments ? '' : 'list-row-tap'} no-glyph inset-16" data-loan-cur-btn ${hasPayments ? 'disabled' : ''}>
            <div class="row-main"><div class="row-title">Currency</div></div>
            <div class="row-trail">
              <span class="row-value" data-loan-cur-val>${escapeHTML(draft.currency)}</span>
              ${hasPayments ? '' : `<span class="row-chevron">${ICONS.chevronRight}</span>`}
            </div>
          </button>
        </div>

        <div class="section-header">Terms</div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="loan-principal" data-principal-lbl>Principal (${escapeHTML(getCurrencySymbol(draft.currency))})</label>
            <input id="loan-principal" type="text" inputmode="decimal" class="form-control tabular" placeholder="0.00" value="${escapeHTML(draft.principalStr)}" autocomplete="off">
          </div>
          <div class="form-row">
            <label class="form-label" for="loan-apr">APR (%)</label>
            <input id="loan-apr" type="text" inputmode="decimal" class="form-control tabular" placeholder="0" value="${escapeHTML(draft.aprStr)}" autocomplete="off">
          </div>
          <div class="form-row">
            <label class="form-label" for="loan-term">Term (Months)</label>
            <input id="loan-term" type="text" inputmode="numeric" class="form-control tabular" placeholder="60" value="${escapeHTML(draft.termStr)}" autocomplete="off">
          </div>
          <div class="form-row">
            <label class="form-label" for="loan-emi" data-emi-lbl>Monthly EMI (${escapeHTML(getCurrencySymbol(draft.currency))})</label>
            <input id="loan-emi" type="text" inputmode="decimal" class="form-control tabular" placeholder="0.00" value="${escapeHTML(draft.emiStr)}" autocomplete="off">
          </div>
        </div>
        <div class="section-footer" data-emi-hint></div>

        <div class="section-header">Schedule &amp; Payments</div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="loan-start">Start Date</label>
            <input id="loan-start" type="date" class="form-control" value="${escapeHTML(draft.startDate)}">
          </div>
          <div class="form-row">
            <label class="form-label" for="loan-due-day">Due Day</label>
            <select id="loan-due-day" class="form-control">${dueDayOpts.join('')}</select>
          </div>
          <div class="form-row">
            <label class="form-label" for="loan-next-due">Next Due</label>
            <input id="loan-next-due" type="date" class="form-control" value="${escapeHTML(draft.nextDueDate || '')}">
          </div>
          <div class="form-row">
            <label class="form-label" for="loan-acc">Account</label>
            <select id="loan-acc" class="form-control"></select>
          </div>
          <div class="form-row">
            <label class="form-label" for="loan-cat">Category</label>
            <select id="loan-cat" class="form-control">
              ${expenseCats.map((c) => `<option value="${escapeHTML(c.id)}" ${c.id === draft.categoryId ? 'selected' : ''}>${escapeHTML(c.emoji)} ${escapeHTML(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-row">
            <label class="form-label" for="loan-emoji">Emoji</label>
            <input id="loan-emoji" type="text" class="form-control" value="${escapeHTML(draft.emoji)}" maxlength="4">
          </div>
          <div class="form-row">
            <label class="form-label" for="loan-note">Note</label>
            <input id="loan-note" type="text" class="form-control" placeholder="Optional note" value="${escapeHTML(draft.note)}" maxlength="120">
          </div>
        </div>

        <div class="section-header">Color</div>
        <div class="inset-group">
          <div class="swatch-grid" data-swatches>
            ${IOS_COLORS.map(
              (c) => `<button type="button" class="swatch-btn ${c === draft.color ? 'is-selected' : ''}" data-color="${c}" style="background:var(--ios-${c}); --swatch-color:var(--ios-${c});" aria-label="${c}"></button>`
            ).join('')}
          </div>
        </div>
        <div class="section-footer section-footer-error" data-loan-footer></div>
      `;

      if (isEdit) {
        const delDiv = document.createElement('div');
        delDiv.innerHTML = `
          <div class="spacer-24"></div>
          <div class="inset-group">
            <button type="button" class="list-row list-row-tap no-glyph row-destructive" data-delete-loan>Delete Loan</button>
          </div>
        `;
        bodyEl.appendChild(delDiv);

        delDiv.querySelector('[data-delete-loan]').addEventListener('click', () => {
          openAlert({
            title: `Delete "${existingLoan.name}"?`,
            message: 'This removes the loan tracker. Past expense transactions in your history will be kept.',
            buttons: [
              { label: 'Cancel', role: 'cancel' },
              {
                label: 'Delete',
                role: 'destructive',
                onClick: () => {
                  deleteLoan(existingLoan.id);
                  handle.close(true);
                  showToast('Loan deleted');
                  if (onDeleted) onDeleted();
                },
              },
            ],
          });
        });
      }

      const previewEl = bodyEl.querySelector('[data-loan-preview]');
      const nameInput = bodyEl.querySelector('#loan-name');
      const lenderInput = bodyEl.querySelector('#loan-lender');
      const curBtn = bodyEl.querySelector('[data-loan-cur-btn]');
      const curVal = bodyEl.querySelector('[data-loan-cur-val]');
      const principalLbl = bodyEl.querySelector('[data-principal-lbl]');
      const principalInput = bodyEl.querySelector('#loan-principal');
      const aprInput = bodyEl.querySelector('#loan-apr');
      const termInput = bodyEl.querySelector('#loan-term');
      const emiLbl = bodyEl.querySelector('[data-emi-lbl]');
      const emiInput = bodyEl.querySelector('#loan-emi');
      const emiHint = bodyEl.querySelector('[data-emi-hint]');
      const startInput = bodyEl.querySelector('#loan-start');
      const dueDaySel = bodyEl.querySelector('#loan-due-day');
      const nextDueInput = bodyEl.querySelector('#loan-next-due');
      const accSelect = bodyEl.querySelector('#loan-acc');
      const catSelect = bodyEl.querySelector('#loan-cat');
      const emojiInput = bodyEl.querySelector('#loan-emoji');
      const noteInput = bodyEl.querySelector('#loan-note');
      const swatchesEl = bodyEl.querySelector('[data-swatches]');
      const footerEl = bodyEl.querySelector('[data-loan-footer]');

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

      const updateCalculatedEMI = () => {
        const p = parseAmount(draft.principalStr);
        const a = parseApr(draft.aprStr);
        const t = parseTerm(draft.termStr);
        if (p && a !== null && t) {
          const calc = computeMonthlyEMI(p, a, t);
          emiHint.textContent = `Calculated EMI: ${formatMoney(calc, draft.currency)}`;
          if (!emiManuallyEdited) {
            draft.emiStr = centsToInput(calc);
            emiInput.value = draft.emiStr;
          }
        } else {
          emiHint.textContent = 'Enter principal, APR %, and term to calculate EMI.';
        }
      };

      const sync = () => {
        const errs = validate();
        handle.setPrimaryEnabled(errs.length === 0);
        footerEl.textContent = errs.join(' · ');
      };

      curBtn.addEventListener('click', () => {
        if (hasPayments) return;
        openCurrencySheet(draft.currency, (code) => {
          draft.currency = code;
          curVal.textContent = code;
          const sym = getCurrencySymbol(code);
          principalLbl.textContent = `Principal (${sym})`;
          emiLbl.textContent = `Monthly EMI (${sym})`;
          populateAccounts();
          updateCalculatedEMI();
        });
      });

      nameInput.addEventListener('input', () => { draft.name = nameInput.value; sync(); });
      lenderInput.addEventListener('input', () => { draft.lender = lenderInput.value; });

      principalInput.addEventListener('input', () => {
        const clean = sanitizeDecimal(principalInput.value);
        if (clean !== principalInput.value) principalInput.value = clean;
        draft.principalStr = clean;
        updateCalculatedEMI();
        sync();
      });

      aprInput.addEventListener('input', () => {
        const clean = sanitizePercent(aprInput.value);
        if (clean !== aprInput.value) aprInput.value = clean;
        draft.aprStr = clean;
        updateCalculatedEMI();
        sync();
      });

      termInput.addEventListener('input', () => {
        const clean = termInput.value.replace(/[^0-9]/g, '').slice(0, 3);
        if (clean !== termInput.value) termInput.value = clean;
        draft.termStr = clean;
        updateCalculatedEMI();
        sync();
      });

      emiInput.addEventListener('input', () => {
        const clean = sanitizeDecimal(emiInput.value);
        if (clean !== emiInput.value) emiInput.value = clean;
        draft.emiStr = clean;
        emiManuallyEdited = true;
        sync();
      });

      startInput.addEventListener('change', () => { draft.startDate = startInput.value; });
      dueDaySel.addEventListener('change', () => {
        draft.dueDay = Number(dueDaySel.value);
        if (!isEdit) {
          draft.nextDueDate = addMonthsClamped(draft.startDate, 1, draft.dueDay);
          nextDueInput.value = draft.nextDueDate;
        }
      });
      nextDueInput.addEventListener('change', () => { draft.nextDueDate = nextDueInput.value || null; });
      accSelect.addEventListener('change', () => { draft.accountId = accSelect.value; });
      catSelect.addEventListener('change', () => { draft.categoryId = catSelect.value; });
      emojiInput.addEventListener('input', () => {
        draft.emoji = emojiInput.value;
        previewEl.innerHTML = glyphHTML(draft.emoji || '🏛️', draft.color, 64);
      });
      noteInput.addEventListener('input', () => { draft.note = noteInput.value; });

      swatchesEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-color]');
        if (!btn) return;
        draft.color = btn.dataset.color;
        swatchesEl.querySelectorAll('.swatch-btn').forEach((b) => {
          b.classList.toggle('is-selected', b.dataset.color === draft.color);
        });
        previewEl.innerHTML = glyphHTML(draft.emoji || '🏛️', draft.color, 64);
      });

      populateAccounts();
      updateCalculatedEMI();
      sync();
      if (!isEdit) nameInput.focus();
    },
  });
}

export function openLoanPaymentSheet(loanId, initialMode = 'installment', { onDone } = {}) {
  const state = getState();
  const loan = (state.loans || []).find((l) => l.id === loanId);
  if (!loan) return;

  const st = loanStatus(loan, todayISO());
  if (st.paidOff) {
    showToast('This loan is already paid off');
    return;
  }

  const cur = loan.currency || state.settings.currency;
  const symbol = getCurrencySymbol(cur);
  const matchingAccounts = state.accounts.filter((a) => (a.currency || state.settings.currency) === cur);
  const expenseCats = state.categories.filter((c) => c.kind === 'expense');

  const draft = {
    mode: initialMode === 'prepayment' ? 'prepayment' : 'installment',
    amountStr: initialMode === 'prepayment' ? '' : centsToInput(st.nextPayment.total),
    date: todayISO(),
    accountId: matchingAccounts.some((a) => a.id === loan.accountId) ? loan.accountId : '',
    categoryId: loan.categoryId || 'cat-exp-bills',
    note: '',
  };

  const validate = () => {
    const cents = parseAmount(draft.amountStr);
    if (!cents) return 'Enter a payment amount';
    if (draft.mode === 'prepayment' && cents > st.remaining) {
      return `Prepayment cannot exceed remaining principal (${formatMoney(st.remaining, cur)})`;
    }
    return '';
  };

  openSheet({
    title: draft.mode === 'prepayment' ? 'Extra Prepayment' : 'Record EMI Payment',
    primaryLabel: 'Save',
    primaryDisabled: Boolean(validate()),
    onPrimary(handle) {
      if (validate()) return;
      const cents = parseAmount(draft.amountStr);
      const undoInfo = recordLoanPayment(loanId, {
        type: draft.mode,
        date: draft.date,
        amount: cents,
        accountId: draft.accountId || null,
        categoryId: draft.categoryId,
        note: draft.note,
      });
      handle.close(true);
      if (undoInfo) {
        showToast('Loan payment recorded', {
          actionLabel: 'Undo',
          onAction: () => {
            undoLoanPayment(loanId, undoInfo);
            if (onDone) onDone();
          },
        });
      }
      if (onDone) onDone();
    },
    onRenderBody(bodyEl, handle) {
      const segWrap = document.createElement('div');
      segWrap.className = 'sheet-pad';

      const formDiv = document.createElement('div');
      formDiv.innerHTML = `
        <div class="amount-stage is-expense">
          <span class="amount-currency">${escapeHTML(symbol)}</span>
          <input type="text" inputmode="decimal" class="amount-input" placeholder="0.00" aria-label="Payment amount" value="${escapeHTML(draft.amountStr)}" autocomplete="off">
        </div>
        <div class="section-footer" style="text-align:center; padding-top:0; padding-bottom:12px;" data-lp-split></div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="lp-date">Date</label>
            <input id="lp-date" type="date" class="form-control" value="${escapeHTML(draft.date)}">
          </div>
          <div class="form-row">
            <label class="form-label" for="lp-acc">Account</label>
            <select id="lp-acc" class="form-control">
              <option value="">Don't Link to an Account</option>
              ${matchingAccounts.map((a) => `<option value="${escapeHTML(a.id)}" ${a.id === draft.accountId ? 'selected' : ''}>${escapeHTML(a.emoji)} ${escapeHTML(a.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-row" data-lp-cat-row style="display:${draft.accountId ? 'flex' : 'none'}">
            <label class="form-label" for="lp-cat">Category</label>
            <select id="lp-cat" class="form-control">
              ${expenseCats.map((c) => `<option value="${escapeHTML(c.id)}" ${c.id === draft.categoryId ? 'selected' : ''}>${escapeHTML(c.emoji)} ${escapeHTML(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-row">
            <label class="form-label" for="lp-note">Note</label>
            <input id="lp-note" type="text" class="form-control" placeholder="Optional note" maxlength="100">
          </div>
        </div>
        <div class="section-footer" data-lp-footer></div>
      `;

      bodyEl.append(segWrap, formDiv);

      const amountInput = formDiv.querySelector('.amount-input');
      const splitEl = formDiv.querySelector('[data-lp-split]');
      const dateInput = formDiv.querySelector('#lp-date');
      const accSelect = formDiv.querySelector('#lp-acc');
      const catRow = formDiv.querySelector('[data-lp-cat-row]');
      const catSelect = formDiv.querySelector('#lp-cat');
      const noteInput = formDiv.querySelector('#lp-note');
      const footer = formDiv.querySelector('[data-lp-footer]');

      const sync = () => {
        const err = validate();
        handle.setPrimaryEnabled(!err);
        const cents = parseAmount(draft.amountStr);
        if (cents && !err) {
          if (draft.mode === 'prepayment') {
            splitEl.textContent = `100% reduces principal (${formatMoney(Math.min(st.remaining, cents), cur)})`;
          } else {
            const s = splitInstallment(st.remaining, loan.apr || 0, cents);
            splitEl.textContent = `Principal ${formatMoney(s.principalPaid, cur)} · Interest ${formatMoney(s.interestPaid, cur)}`;
          }
        } else {
          splitEl.textContent = `Remaining principal: ${formatMoney(st.remaining, cur)}`;
        }
        footer.textContent = err || (draft.accountId ? 'Creates an expense transaction on the linked account.' : 'Standalone payment (won\'t change any account balance).');
      };

      const seg = createSegmentedControl({
        options: [
          { value: 'installment', label: 'Monthly EMI' },
          { value: 'prepayment', label: 'Extra Prepayment' },
        ],
        value: draft.mode,
        ariaLabel: 'Payment type',
        onChange(val) {
          draft.mode = val;
          handle.setTitle(val === 'prepayment' ? 'Extra Prepayment' : 'Record EMI Payment');
          if (val === 'installment' && !draft.amountStr) {
            draft.amountStr = centsToInput(st.nextPayment.total);
            amountInput.value = draft.amountStr;
          } else if (val === 'prepayment' && draft.amountStr === centsToInput(st.nextPayment.total)) {
            draft.amountStr = '';
            amountInput.value = '';
          }
          sync();
        },
      });
      segWrap.appendChild(seg.el);

      amountInput.addEventListener('input', () => {
        const clean = sanitizeDecimal(amountInput.value);
        if (clean !== amountInput.value) amountInput.value = clean;
        draft.amountStr = clean;
        sync();
      });
      dateInput.addEventListener('change', () => { draft.date = dateInput.value; });
      accSelect.addEventListener('change', () => {
        draft.accountId = accSelect.value;
        catRow.style.display = draft.accountId ? 'flex' : 'none';
        sync();
      });
      catSelect.addEventListener('change', () => { draft.categoryId = catSelect.value; });
      noteInput.addEventListener('input', () => { draft.note = noteInput.value; });

      sync();
      if (draft.mode === 'prepayment') amountInput.focus();
    },
  });
}

export function openLoanDetailSheet(loanId) {
  let detailHandle = null;
  let contentEl = null;

  const renderDetail = () => {
    const state = getState();
    const loan = (state.loans || []).find((l) => l.id === loanId);
    if (!loan) {
      if (detailHandle) detailHandle.close(true);
      return;
    }

    const cur = loan.currency || state.settings.currency;
    const st = loanStatus(loan, todayISO());
    detailHandle.setTitle(loan.name);

    const lenderParts = [];
    if (loan.lender) lenderParts.push(loan.lender);
    lenderParts.push(`${loan.apr}% APR`);
    lenderParts.push(`${loan.termMonths}m`);

    let payoffLine;
    if (st.paidOff) {
      payoffLine = '🎉 Loan paid off!';
    } else if (st.negativeAmortization) {
      payoffLine = '⚠️ EMI does not cover monthly interest';
    } else {
      payoffLine = `Payoff ${formatMonthYearShort(st.payoffDate)} · ${st.monthsRemaining} ${st.monthsRemaining === 1 ? 'month' : 'months'} left`;
    }

    const history = [...(loan.payments || [])].sort((a, b) => compareISO(b.date, a.date));

    contentEl.innerHTML = `
      <div class="card" style="display:flex; flex-direction:column; align-items:center; text-align:center; gap:8px;">
        <div style="margin-bottom:2px;">${glyphHTML(loan.emoji || '🏛️', loan.color || 'indigo', 44)}</div>
        ${renderActivityRing(st.pctPaid, 'ok', { subLabel: 'paid', colorVar: `var(--ios-${loan.color || 'indigo'})` })}
        <div class="row-sub">${escapeHTML(lenderParts.join(' · '))}</div>
        <div class="tabular" style="font-family:var(--font-rounded); font-size:26px; font-weight:700;">
          ${escapeHTML(formatMoney(st.remaining, cur))}
        </div>
        <div class="row-sub">remaining of ${escapeHTML(formatMoney(loan.principal, cur))}</div>
        <div class="row-sub" style="${st.negativeAmortization ? 'color:var(--ios-red); font-weight:500;' : ''}">${escapeHTML(payoffLine)}</div>

        <div class="loan-stats-grid">
          <div class="hero-tile">
            <div class="hero-tile-head"><span>Principal Paid</span></div>
            <div class="hero-tile-val tabular" style="font-size:16px;">${escapeHTML(formatMoney(st.totalPrincipalPaid, cur))}</div>
          </div>
          <div class="hero-tile">
            <div class="hero-tile-head"><span>Interest Paid</span></div>
            <div class="hero-tile-val tabular" style="font-size:16px;">${escapeHTML(formatMoney(st.totalInterestPaid, cur))}</div>
          </div>
          <div class="hero-tile">
            <div class="hero-tile-head"><span>Rem. Interest</span></div>
            <div class="hero-tile-val tabular" style="font-size:16px;">${st.remainingInterest !== null ? escapeHTML(formatMoney(st.remainingInterest, cur)) : '—'}</div>
          </div>
          <div class="hero-tile">
            <div class="hero-tile-head"><span>Interest Saved</span></div>
            <div class="hero-tile-val tabular" style="font-size:16px; color:${st.interestSaved > 0 ? 'var(--ios-green)' : 'var(--label)'};">${escapeHTML(formatMoney(st.interestSaved, cur))}</div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; width:100%; margin-top:8px;">
          <button type="button" class="btn-primary" style="height:44px; border-radius:11px; font-size:15px;" data-loan-act="installment" ${st.paidOff ? 'disabled' : ''}>Record EMI</button>
          <button type="button" class="btn-secondary" style="font-size:15px;" data-loan-act="prepayment" ${st.paidOff ? 'disabled' : ''}>Prepayment</button>
        </div>
      </div>

      ${
        !st.paidOff && loan.nextDueDate
          ? `
        <div class="section-header">Next Installment</div>
        <div class="inset-group">
          <div class="list-row no-glyph">
            <div class="row-main">
              <div class="row-title">Due ${escapeHTML(formatShortDate(loan.nextDueDate))}</div>
              <div class="row-sub tabular">Principal ${escapeHTML(formatMoney(st.nextPayment.principalPaid, cur))} · Interest ${escapeHTML(formatMoney(st.nextPayment.interestPaid, cur))}</div>
            </div>
            <div class="row-trail">
              <span class="row-amount tabular">${escapeHTML(formatMoney(st.nextPayment.total, cur))}</span>
            </div>
          </div>
        </div>
      `
          : ''
      }

      <div class="section-header">Payment History</div>
      <div class="inset-group">
        ${
          history.length === 0
            ? '<div class="list-row no-glyph"><div class="row-main"><div class="row-sub">No payments recorded yet</div></div></div>'
            : history
                .map((p) => {
                  const title = p.type === 'prepayment' ? 'Extra Prepayment' : 'Monthly EMI';
                  const splitSub = `Principal ${formatMoney(p.principalPaid, cur)}${p.interestPaid > 0 ? ` · Interest ${formatMoney(p.interestPaid, cur)}` : ''}`;
                  return `
                    <button type="button" class="list-row list-row-tap no-glyph" data-del-lpay="${escapeHTML(p.id)}">
                      <div class="row-main">
                        <div class="row-title">${escapeHTML(title)}</div>
                        <div class="row-sub tabular">${escapeHTML(formatShortDate(p.date))} · ${escapeHTML(splitSub)}</div>
                      </div>
                      <div class="row-trail">
                        <span class="row-amount tabular">${escapeHTML(formatMoney(p.amount, cur))}</span>
                      </div>
                    </button>
                  `;
                })
                .join('')
        }
      </div>

      <div class="spacer-24"></div>
      <div class="inset-group">
        <button type="button" class="list-row list-row-tap no-glyph row-primary-link" data-loan-act="edit">
          <div class="row-main"><div class="row-title" style="color:var(--ios-blue); text-align:center;">Edit Loan</div></div>
        </button>
      </div>
    `;
  };

  detailHandle = openSheet({
    title: 'Bank Loan',
    hidePrimary: true,
    onRenderBody(bodyEl, handle) {
      detailHandle = handle;
      contentEl = bodyEl;
      bodyEl.addEventListener('click', (e) => {
        const actBtn = e.target.closest('[data-loan-act]');
        if (actBtn) {
          const act = actBtn.dataset.loanAct;
          if (act === 'installment' || act === 'prepayment') {
            openLoanPaymentSheet(loanId, act, { onDone: renderDetail });
          } else if (act === 'edit') {
            const l = (getState().loans || []).find((x) => x.id === loanId);
            if (l) {
              openLoanEditSheet(l, {
                onSaved: renderDetail,
                onDeleted: () => detailHandle.close(true),
              });
            }
          }
          return;
        }

        const pBtn = e.target.closest('[data-del-lpay]');
        if (pBtn) {
          const pid = pBtn.dataset.delLpay;
          openActionSheet({
            title: 'Delete this payment?',
            message: 'Any linked expense transaction will also be removed.',
            actions: [
              {
                label: 'Delete Payment',
                role: 'destructive',
                onClick: () => {
                  deleteLoanPayment(loanId, pid);
                  showToast('Payment deleted');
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
