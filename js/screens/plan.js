import {
  billsList,
  goalProgress,
  debtBalance,
  debtTotals,
  loanStatus,
  loanTotals,
  periodKeyOf,
  periodRange,
  shiftMonth,
  todayISO,
  compareISO,
  formatMoney,
  formatShortDate,
  formatMonthYearShort,
  txCurrency,
} from '../model.js?v=11';
import {
  getState,
  getDerived,
  setViewMonth,
  setPlanSegment,
  markBillPaid,
  undoBillPaid,
  skipBill,
  undoSkipBill,
  recordLoanPayment,
  undoLoanPayment,
  skipLoanInstallment,
  undoSkipLoanInstallment,
} from '../store.js?v=11';
import { ICONS, GLYPH_ICONS } from '../icons.js?v=11';
import {
  setupNavScroll,
  createSegmentedControl,
  openActionSheet,
  showToast,
  escapeHTML,
  glyphHTML,
} from '../ui.js?v=11';
import { renderBudgetsSection } from './budgets.js?v=11';
import { openBudgetSheet } from '../sheets/budget.js?v=11';
import { openTransactionSheet } from '../sheets/transaction.js?v=11';
import { openGoalEditSheet, openGoalDetailSheet } from '../sheets/goal.js?v=11';
import { openDebtCreateSheet, openDebtDetailSheet } from '../sheets/debt.js?v=11';
import { openLoanEditSheet, openLoanDetailSheet } from '../sheets/loan.js?v=11';

let bodyEl = null;
let segControl = null;

const REPEAT_SHORT = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

export function mountPlan(panel) {
  panel.innerHTML = `
    <header class="nav-bar" data-nav>
      <div class="nav-bar-inner">
        <div></div>
        <div class="nav-inline-title">Plan</div>
        <div class="nav-right">
          <button type="button" class="nav-icon-btn" data-action="plan-add" aria-label="Add item">${ICONS.plus}</button>
        </div>
      </div>
    </header>
    <div class="tab-scroll" data-scroll>
      <div class="large-title-wrap"><h1 class="large-title">Plan</h1></div>
      <div class="sheet-pad" style="margin-bottom:14px;" data-plan-seg></div>
      <div data-plan-body></div>
    </div>
  `;

  const navEl = panel.querySelector('[data-nav]');
  const scrollEl = panel.querySelector('[data-scroll]');
  const segMount = panel.querySelector('[data-plan-seg]');
  bodyEl = panel.querySelector('[data-plan-body]');
  setupNavScroll(scrollEl, navEl);

  segControl = createSegmentedControl({
    options: [
      { value: 'budgets', label: 'Budgets' },
      { value: 'bills', label: 'Bills' },
      { value: 'goals', label: 'Goals' },
      { value: 'debts', label: 'Debts' },
      { value: 'loans', label: 'Loans' },
    ],
    value: 'budgets',
    ariaLabel: 'Plan sections',
    onChange(val) {
      setPlanSegment(val);
    },
  });
  segMount.appendChild(segControl.el);

  panel.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const state = getState();
    const derived = getDerived();

    if (action === 'plan-add') {
      const seg = segControl.getValue();
      if (seg === 'budgets') openBudgetSheet();
      else if (seg === 'bills') openTransactionSheet(null, { preset: { type: 'expense', repeat: 'monthly', autoPost: false } });
      else if (seg === 'goals') openGoalEditSheet();
      else if (seg === 'debts') openDebtCreateSheet();
      else if (seg === 'loans') openLoanEditSheet();
    } else if (action === 'add-budget') {
      openBudgetSheet();
    } else if (action === 'edit-budget') {
      const b = state.budgets.find((x) => x.id === btn.dataset.budgetId);
      if (b) openBudgetSheet(b);
    } else if (action === 'prev-month') {
      setViewMonth(shiftMonth(btn.dataset.month, -1));
    } else if (action === 'next-month') {
      setViewMonth(shiftMonth(btn.dataset.month, 1));
    } else if (action === 'jump-today') {
      setViewMonth(periodKeyOf(todayISO(), derived.startDay));
    } else if (action === 'add-bill') {
      openTransactionSheet(null, { preset: { type: 'expense', repeat: 'monthly', autoPost: false } });
    } else if (action === 'tap-bill') {
      const bills = billsList(state, todayISO());
      const bill = bills.find((b) => b.id === btn.dataset.billId);
      if (!bill) return;

      if (bill.source === 'loan') {
        const loan = (state.loans || []).find((l) => l.id === bill.loanId);
        if (!loan) return;
        const cur = loan.currency || state.settings.currency;
        const amtStr = formatMoney(bill.amount, cur);
        openActionSheet({
          title: loan.name,
          message: `EMI due ${formatShortDate(bill.nextDate)} · ${amtStr}`,
          actions: [
            {
              label: `Record EMI Payment (${amtStr})`,
              onClick: () => {
                const undoInfo = recordLoanPayment(loan.id, {
                  type: 'installment',
                  date: todayISO(),
                  amount: bill.amount,
                  accountId: loan.accountId || null,
                  categoryId: loan.categoryId || 'cat-exp-bills',
                });
                if (undoInfo) {
                  showToast('Loan payment recorded', {
                    actionLabel: 'Undo',
                    onAction: () => undoLoanPayment(loan.id, undoInfo),
                  });
                }
              },
            },
            {
              label: 'Skip This Installment',
              onClick: () => {
                const res = skipLoanInstallment(loan.id);
                if (res) {
                  showToast('Installment skipped', {
                    actionLabel: 'Undo',
                    onAction: () => undoSkipLoanInstallment(loan.id, res.prevNextDate),
                  });
                }
              },
            },
            {
              label: 'View Loan Details',
              onClick: () => openLoanDetailSheet(loan.id),
            },
          ],
        });
        return;
      }

      const txBill = state.transactions.find((t) => t.id === bill.id);
      if (!txBill) return;
      if (txBill.autoPost !== false) {
        openTransactionSheet(txBill);
        return;
      }
      const cur = txCurrency(txBill, state);
      const amtStr = formatMoney(txBill.amount, cur);
      openActionSheet({
        title: txBill.title || 'Bill',
        message: `Due ${formatShortDate(txBill.nextDate)} · ${amtStr}`,
        actions: [
          {
            label: `Mark as Paid (${amtStr})`,
            onClick: () => {
              const undoInfo = markBillPaid(txBill.id);
              if (undoInfo) {
                showToast('Bill paid', {
                  actionLabel: 'Undo',
                  onAction: () => undoBillPaid(txBill.id, undoInfo),
                });
              }
            },
          },
          {
            label: 'Skip This Payment',
            onClick: () => {
              const res = skipBill(txBill.id);
              if (res) {
                showToast('Payment skipped', {
                  actionLabel: 'Undo',
                  onAction: () => undoSkipBill(txBill.id, res.prevNextDate),
                });
              }
            },
          },
          {
            label: 'Edit Bill',
            onClick: () => openTransactionSheet(txBill),
          },
        ],
      });
    } else if (action === 'add-goal') {
      openGoalEditSheet();
    } else if (action === 'open-goal') {
      openGoalDetailSheet(btn.dataset.goalId);
    } else if (action === 'add-debt') {
      openDebtCreateSheet();
    } else if (action === 'open-debt') {
      openDebtDetailSheet(btn.dataset.debtId);
    } else if (action === 'add-loan') {
      openLoanEditSheet();
    } else if (action === 'open-loan') {
      openLoanDetailSheet(btn.dataset.loanId);
    }
  });
}

function renderBillsSection(state, derived) {
  const { fx, startDay } = derived;
  const today = todayISO();
  const mainCurrency = state.settings.currency;
  const bills = billsList(state, today);

  if (bills.length === 0) {
    return `
      <div class="empty-state">
        <div class="empty-icon">${GLYPH_ICONS['🧾']}</div>
        <h2 class="empty-title">No Recurring Bills</h2>
        <p class="empty-text">Track rent, utilities, and subscriptions with due dates and one-tap Mark as Paid.</p>
        <button type="button" class="btn-primary" data-action="add-bill">Add Bill</button>
      </div>
    `;
  }

  const curPeriod = periodKeyOf(today, startDay);
  const { start, end } = periodRange(curPeriod, startDay);
  let dueThisPeriod = 0;
  for (const b of bills) {
    if (compareISO(b.nextDate, start) >= 0 && compareISO(b.nextDate, end) <= 0) {
      dueThisPeriod += fx(b.amount, b.currency || txCurrency(b, state));
    }
  }

  const overdue = bills.filter((b) => b.status === 'overdue');
  const dueSoon = bills.filter((b) => b.status === 'due-soon');
  const upcoming = bills.filter((b) => b.status === 'upcoming');
  const auto = bills.filter((b) => b.status === 'auto');
  const catMap = new Map(state.categories.map((c) => [c.id, c]));

  const renderBillRow = (b) => {
    const cat = catMap.get(b.categoryId);
    const cur = b.currency || txCurrency(b, state);
    const foreignNote = cur !== mainCurrency
      ? `<div class="row-amount-approx tabular">≈ ${escapeHTML(formatMoney(fx(b.amount, cur), mainCurrency))}</div>`
      : '';

    let badge = '';
    let sub = `${formatShortDate(b.nextDate)} · ${b.source === 'loan' ? (b.lender ? `${b.lender} · Loan EMI` : 'Loan EMI') : (REPEAT_SHORT[b.repeat] || b.repeat)}`;
    if (b.status === 'overdue') {
      badge = `<span class="status-pill is-red">Overdue ${Math.abs(b.daysUntil)}d</span>`;
    } else if (b.status === 'due-soon') {
      const label = b.daysUntil === 0 ? 'Due today' : `Due in ${b.daysUntil}d`;
      badge = `<span class="status-pill is-orange">${label}</span>`;
    } else if (b.status === 'auto') {
      sub = `Adds automatically · ${formatShortDate(b.nextDate)} · ${REPEAT_SHORT[b.repeat] || b.repeat}`;
    }

    const rowEmoji = b.source === 'loan' ? (b.emoji || '🏛️') : (cat?.emoji || '🧾');
    const rowColor = b.source === 'loan' ? (b.color || 'indigo') : (cat?.color || 'blue');

    return `
      <button type="button" class="list-row list-row-tap" data-action="tap-bill" data-bill-id="${escapeHTML(b.id)}">
        ${glyphHTML(rowEmoji, rowColor, 34)}
        <div class="row-main">
          <div class="row-title-row">
            <span class="row-title">${escapeHTML(b.title || cat?.name || 'Bill')}</span>
            ${badge}
          </div>
          <div class="row-sub">${escapeHTML(sub)}</div>
        </div>
        <div class="row-trail row-trail-col">
          <span class="row-amount tabular">${escapeHTML(formatMoney(b.amount, cur))}</span>
          ${foreignNote}
        </div>
      </button>
    `;
  };

  const renderGroup = (title, items) =>
    items.length === 0
      ? ''
      : `
        <div class="section-header">${title}</div>
        <div class="inset-group">${items.map(renderBillRow).join('')}</div>
      `;

  return `
    <div class="card">
      <div class="hero-label">Due This Period</div>
      <div class="hero-balance tabular" style="font-size:30px; line-height:36px;">${escapeHTML(formatMoney(dueThisPeriod, mainCurrency))}</div>
      <div class="row-sub" style="margin-top:4px;">${bills.length} active recurring ${bills.length === 1 ? 'bill' : 'bills'}</div>
    </div>
    ${renderGroup('Overdue', overdue)}
    ${renderGroup('Due Soon', dueSoon)}
    ${renderGroup('Upcoming', upcoming)}
    ${renderGroup('Auto-Added', auto)}
  `;
}

function renderGoalsSection(state) {
  const currency = state.settings.currency;
  const today = todayISO();

  if (state.goals.length === 0) {
    return `
      <div class="empty-state">
        <div class="empty-icon">🏆</div>
        <h2 class="empty-title">No Savings Goals</h2>
        <p class="empty-text">Set a target for an emergency fund, trip, or big purchase and watch your progress grow.</p>
        <button type="button" class="btn-primary" data-action="add-goal">Add Goal</button>
      </div>
    `;
  }

  return `
    <div class="inset-group">
      ${state.goals
        .map((g) => {
          const prog = goalProgress(g, today);
          const widthPct = Math.min(100, Math.max(0, prog.pct));
          let sub;
          if (prog.reached) {
            sub = '🎉 Goal reached';
          } else if (g.deadline && prog.perMonthNeeded) {
            sub = `by ${formatMonthYearShort(g.deadline)} · ${formatMoney(prog.perMonthNeeded, currency)}/month`;
          } else {
            sub = `${formatMoney(prog.remaining, currency)} left to save`;
          }
          return `
            <button type="button" class="list-row list-row-tap budget-row inset-16" data-action="open-goal" data-goal-id="${escapeHTML(g.id)}">
              <div class="budget-row-top">
                ${glyphHTML(g.emoji, g.color, 36)}
                <div class="row-main">
                  <div class="row-title" style="font-weight:600;">${escapeHTML(g.name)}</div>
                  <div class="row-sub tabular">${escapeHTML(formatMoney(prog.saved, currency))} of ${escapeHTML(formatMoney(g.target, currency))}</div>
                  <div class="row-sub">${escapeHTML(sub)}</div>
                </div>
                <div class="row-trail">
                  <span class="row-value tabular" style="font-size:15px;">${Math.round(prog.pct)}%</span>
                  <span class="row-chevron">${ICONS.chevronRight}</span>
                </div>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${widthPct.toFixed(1)}%; background:var(--ios-${escapeHTML(g.color)});"></div>
              </div>
            </button>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderDebtsSection(state, derived) {
  const { fx } = derived;
  const mainCurrency = state.settings.currency;

  if (state.debts.length === 0) {
    return `
      <div class="empty-state">
        <div class="empty-icon">🤝</div>
        <h2 class="empty-title">No Debts or IOUs</h2>
        <p class="empty-text">Keep track of money you've lent or borrowed, including partial repayments and balances.</p>
        <button type="button" class="btn-primary" data-action="add-debt">Add IOU</button>
      </div>
    `;
  }

  const { owedToMe, iOwe } = debtTotals(state.debts, fx);
  const theyOwe = [];
  const youOwe = [];
  const settled = [];

  for (const d of state.debts) {
    const bal = debtBalance(d);
    if (bal <= 0) settled.push({ debt: d, bal: 0 });
    else if (d.direction === 'lent') theyOwe.push({ debt: d, bal });
    else youOwe.push({ debt: d, bal });
  }

  const renderDebtRow = ({ debt: d, bal }) => {
    const isLent = d.direction === 'lent';
    const isSettled = bal <= 0;
    const subParts = [];
    if (d.note) subParts.push(d.note);
    if (d.dueDate && !isSettled) subParts.push(`Due ${formatShortDate(d.dueDate)}`);
    if (isSettled) subParts.push('Settled');

    const foreignNote = !isSettled && d.currency !== mainCurrency
      ? `<div class="row-amount-approx tabular">≈ ${escapeHTML(formatMoney(fx(bal, d.currency), mainCurrency))}</div>`
      : '';

    return `
      <button type="button" class="list-row list-row-tap" data-action="open-debt" data-debt-id="${escapeHTML(d.id)}">
        ${glyphHTML(d.person.slice(0, 1).toUpperCase(), isSettled ? 'gray' : (isLent ? 'green' : 'red'), 34)}
        <div class="row-main">
          <div class="row-title">${escapeHTML(d.person)}</div>
          ${subParts.length > 0 ? `<div class="row-sub">${escapeHTML(subParts.join(' · '))}</div>` : ''}
        </div>
        <div class="row-trail row-trail-col">
          <span class="row-amount tabular ${isSettled ? 'is-transfer' : (isLent ? 'is-income' : '')}">${escapeHTML(formatMoney(bal, d.currency))}</span>
          ${foreignNote}
        </div>
      </button>
    `;
  };

  const renderGroup = (title, items) =>
    items.length === 0
      ? ''
      : `
        <div class="section-header">${title}</div>
        <div class="inset-group">${items.map(renderDebtRow).join('')}</div>
      `;

  return `
    <div class="card">
      <div class="hero-tiles" style="margin-top:0;">
        <div class="hero-tile">
          <div class="hero-tile-head is-income"><span>Owed to You</span></div>
          <div class="hero-tile-val tabular" style="color:var(--ios-green);">${escapeHTML(formatMoney(owedToMe, mainCurrency))}</div>
        </div>
        <div class="hero-tile">
          <div class="hero-tile-head is-expense"><span>You Owe</span></div>
          <div class="hero-tile-val tabular" style="color:var(--ios-red);">${escapeHTML(formatMoney(iOwe, mainCurrency))}</div>
        </div>
      </div>
    </div>
    ${renderGroup('They Owe You', theyOwe)}
    ${renderGroup('You Owe', youOwe)}
    ${renderGroup('Settled', settled)}
  `;
}

function renderLoansSection(state, derived) {
  const { fx } = derived;
  const mainCurrency = state.settings.currency;
  const loans = state.loans || [];
  const today = todayISO();

  if (loans.length === 0) {
    return `
      <div class="empty-state">
        <div class="empty-icon">🏛️</div>
        <h2 class="empty-title">No Bank Loans</h2>
        <p class="empty-text">Track housing, car, or personal bank loans with APR amortization, payoff dates, and extra prepayments.</p>
        <button type="button" class="btn-primary" data-action="add-loan">Add Bank Loan</button>
      </div>
    `;
  }

  const totals = loanTotals(loans, fx);
  const active = [];
  const paidOff = [];
  for (const loan of loans) {
    const st = loanStatus(loan, today);
    if (st.paidOff) paidOff.push({ loan, st });
    else active.push({ loan, st });
  }

  const renderLoanRow = ({ loan, st }) => {
    const cur = loan.currency || mainCurrency;
    const widthPct = Math.min(100, Math.max(0, st.pctPaid));
    const headParts = [];
    if (loan.lender) headParts.push(loan.lender);
    headParts.push(`${loan.apr}% APR`);

    let subLine;
    if (st.paidOff) {
      subLine = '🎉 Paid off';
    } else {
      const bits = [`EMI ${formatMoney(st.nextPayment.total, cur)}/mo`];
      if (loan.nextDueDate) bits.push(`Next ${formatShortDate(loan.nextDueDate)}`);
      if (st.payoffDate) bits.push(`Payoff ${formatMonthYearShort(st.payoffDate)}`);
      subLine = bits.join(' · ');
    }

    const foreignNote = !st.paidOff && cur !== mainCurrency
      ? `<div class="row-amount-approx tabular">≈ ${escapeHTML(formatMoney(fx(st.remaining, cur), mainCurrency))}</div>`
      : '';

    return `
      <button type="button" class="list-row list-row-tap budget-row inset-16" data-action="open-loan" data-loan-id="${escapeHTML(loan.id)}">
        <div class="budget-row-top">
          ${glyphHTML(loan.emoji || '🏛️', loan.color || 'indigo', 36)}
          <div class="row-main">
            <div class="row-title" style="font-weight:600;">${escapeHTML(loan.name)}</div>
            <div class="row-sub">${escapeHTML(headParts.join(' · '))}</div>
            <div class="row-sub">${escapeHTML(subLine)}</div>
          </div>
          <div class="row-trail row-trail-col">
            <span class="row-amount tabular">${escapeHTML(formatMoney(st.remaining, cur))}</span>
            ${foreignNote}
          </div>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${widthPct.toFixed(1)}%; background:var(--ios-${escapeHTML(loan.color || 'indigo')});"></div>
        </div>
      </button>
    `;
  };

  const renderGroup = (title, items) =>
    items.length === 0
      ? ''
      : `
        <div class="section-header">${title}</div>
        <div class="inset-group">${items.map(renderLoanRow).join('')}</div>
      `;

  return `
    <div class="card">
      <div class="hero-tiles" style="margin-top:0;">
        <div class="hero-tile">
          <div class="hero-tile-head"><span>Total Owed</span></div>
          <div class="hero-tile-val tabular" style="color:var(--ios-red);">${escapeHTML(formatMoney(totals.totalRemaining, mainCurrency))}</div>
        </div>
        <div class="hero-tile">
          <div class="hero-tile-head"><span>Monthly EMI</span></div>
          <div class="hero-tile-val tabular">${escapeHTML(formatMoney(totals.monthlyObligation, mainCurrency))}</div>
        </div>
      </div>
    </div>
    ${renderGroup('Active Loans', active)}
    ${renderGroup('Paid Off', paidOff)}
  `;
}

export function updatePlan(state, uiState) {
  if (!bodyEl) return;
  const seg = uiState.planSegment || 'budgets';
  if (segControl && segControl.getValue() !== seg) {
    segControl.setValue(seg);
  }
  const derived = getDerived();
  if (seg === 'budgets') {
    bodyEl.innerHTML = renderBudgetsSection(state, uiState, derived);
  } else if (seg === 'bills') {
    bodyEl.innerHTML = renderBillsSection(state, derived);
  } else if (seg === 'goals') {
    bodyEl.innerHTML = renderGoalsSection(state);
  } else if (seg === 'debts') {
    bodyEl.innerHTML = renderDebtsSection(state, derived);
  } else if (seg === 'loans') {
    bodyEl.innerHTML = renderLoansSection(state, derived);
  }
}
