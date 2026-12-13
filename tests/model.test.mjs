import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAmount,
  parseSignedAmount,
  centsToInput,
  addDays,
  addMonthsClamped,
  addYearsClamped,
  monthKey,
  shiftMonth,
  daysInMonth,
  compareISO,
  periodKeyOf,
  periodRange,
  formatPeriod,
  periodDaysLeft,
  makeConverter,
  rateFor,
  normalizeTransactions,
  parseTags,
  materializeRecurring,
  computeNextDateAfterEdit,
  billsList,
  monthTotals,
  categoryBreakdown,
  monthlySeries,
  rangeTotals,
  rangeCategoryBreakdown,
  accountFlows,
  tagTotals,
  yearSeries,
  accountBalance,
  totalBalance,
  budgetStatus,
  goalProgress,
  debtBalance,
  debtTotals,
  computeMonthlyEMI,
  splitInstallment,
  loanStatus,
  loanTotals,
  isEmptyLedger,
  mergeStates,
  validateTransaction,
  searchMatch,
  toCSV,
  validateBackup,
  migrate,
  createDefaultState,
  createSampleData,
  formatMoney,
  formatDayHeader,
  formatMonth,
  calendarMonthGrid,
  formatDatePill,
  guessCurrency,
} from '../js/model.js';

// --- Existing v1 tests (must all remain green) ---

test('parseAmount handles valid and invalid strings', () => {
  assert.equal(parseAmount('12'), 1200);
  assert.equal(parseAmount('12.5'), 1250);
  assert.equal(parseAmount('1,234.56'), 123456);
  assert.equal(parseAmount('  42.05 '), 4205);
  assert.equal(parseAmount('0.01'), 1);
  assert.equal(parseAmount('0'), null);
  assert.equal(parseAmount('0.00'), null);
  assert.equal(parseAmount('abc'), null);
  assert.equal(parseAmount('1.234'), null);
  assert.equal(parseAmount('-5'), null);
  assert.equal(parseAmount(''), null);
  assert.equal(parseAmount('12..3'), null);
  assert.equal(parseAmount('1000000000.00'), null);
});

test('parseSignedAmount and centsToInput', () => {
  assert.equal(parseSignedAmount('0'), 0);
  assert.equal(parseSignedAmount('-12.50'), -1250);
  assert.equal(parseSignedAmount('100'), 10000);
  assert.equal(parseSignedAmount('abc'), null);
  assert.equal(centsToInput(1250), '12.50');
  assert.equal(centsToInput(-505), '-5.05');
  assert.equal(centsToInput(0), '0.00');
});

test('date math and addMonthsClamped with anchorDay and leap year', () => {
  assert.equal(addDays('2026-01-31', 1), '2026-02-01');
  assert.equal(addMonthsClamped('2026-01-31', 1, 31), '2026-02-28');
  assert.equal(addMonthsClamped('2026-02-28', 1, 31), '2026-03-31');
  assert.equal(addMonthsClamped('2028-01-31', 1, 31), '2028-02-29');
  assert.equal(addYearsClamped('2028-02-29', 1, 29), '2029-02-28');
  assert.equal(daysInMonth('2028-02'), 29);
  assert.equal(daysInMonth('2026-02'), 28);
  assert.equal(monthKey('2026-12-12'), '2026-12');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(compareISO('2026-01-01', '2026-01-02'), -1);
});

test('materializeRecurring: monthly backfill, idempotency, weekly, repeat never, autoPost false, 500 cap, no mutation', () => {
  const origin = {
    id: 'orig-1',
    type: 'expense',
    amount: 100000,
    categoryId: 'cat-exp-housing',
    accountId: 'acc-bank',
    toAccountId: null,
    date: '2026-01-31',
    title: 'Rent',
    note: '',
    tags: ['home'],
    splits: null,
    repeat: 'monthly',
    autoPost: true,
    anchorDay: 31,
    nextDate: '2026-02-28',
    seriesId: null,
  };
  const weeklyOrigin = {
    id: 'orig-w',
    type: 'expense',
    amount: 500,
    categoryId: 'cat-exp-food',
    accountId: 'acc-cash',
    toAccountId: null,
    date: '2026-03-01',
    title: 'Coffee',
    note: '',
    repeat: 'weekly',
    anchorDay: 1,
    nextDate: '2026-03-08',
    seriesId: null,
  };
  const manualBill = {
    id: 'orig-manual',
    type: 'expense',
    amount: 4500,
    categoryId: 'cat-exp-bills',
    accountId: 'acc-bank',
    toAccountId: null,
    date: '2026-01-10',
    title: 'Phone Bill',
    note: '',
    repeat: 'monthly',
    autoPost: false,
    anchorDay: 10,
    nextDate: '2026-02-10',
    seriesId: null,
  };
  const stoppedOrigin = {
    id: 'orig-stop',
    type: 'expense',
    amount: 100,
    categoryId: 'cat-exp-food',
    accountId: 'acc-cash',
    toAccountId: null,
    date: '2026-01-01',
    title: 'Stopped',
    note: '',
    repeat: 'never',
    anchorDay: null,
    nextDate: '2026-02-01',
    seriesId: null,
  };

  const input = [origin, weeklyOrigin, manualBill, stoppedOrigin];
  const snapshot = JSON.stringify(input);

  const run1 = materializeRecurring(input, '2026-04-01');
  assert.equal(JSON.stringify(input), snapshot);

  const monthlyCopies = run1.transactions.filter((t) => t.seriesId === 'orig-1');
  assert.deepEqual(monthlyCopies.map((t) => t.date), ['2026-02-28', '2026-03-31']);
  assert.deepEqual(monthlyCopies[0].tags, ['home']);
  assert.equal(run1.transactions.find((t) => t.id === 'orig-1').nextDate, '2026-04-30');

  const weeklyCopies = run1.transactions.filter((t) => t.seriesId === 'orig-w');
  assert.deepEqual(weeklyCopies.map((t) => t.date), ['2026-03-08', '2026-03-15', '2026-03-22', '2026-03-29']);

  // Manual bill (autoPost: false) must be skipped
  assert.equal(run1.transactions.filter((t) => t.seriesId === 'orig-manual').length, 0);
  assert.equal(run1.transactions.find((t) => t.id === 'orig-manual').nextDate, '2026-02-10');

  assert.equal(run1.transactions.filter((t) => t.seriesId === 'orig-stop').length, 0);
  assert.equal(run1.created, 6);

  const run2 = materializeRecurring(run1.transactions, '2026-04-01');
  assert.equal(run2.created, 0);
  assert.equal(run2.transactions.length, run1.transactions.length);

  const ancient = {
    id: 'orig-old',
    type: 'expense',
    amount: 100,
    categoryId: 'cat-exp-food',
    accountId: 'acc-cash',
    toAccountId: null,
    date: '2000-01-01',
    title: 'Ancient Weekly',
    note: '',
    repeat: 'weekly',
    anchorDay: 1,
    nextDate: '2000-01-08',
    seriesId: null,
  };
  const capped = materializeRecurring([ancient], '2026-12-12');
  assert.equal(capped.created, 500);
});

test('computeNextDateAfterEdit respects existing children', () => {
  const origin = { id: 'o1', date: '2026-01-15', repeat: 'monthly', anchorDay: 15, seriesId: null };
  const children = [{ id: 'c1', date: '2026-02-28', seriesId: 'o1' }];
  assert.equal(computeNextDateAfterEdit(origin, [origin, ...children]), '2026-03-15');
  assert.equal(computeNextDateAfterEdit({ ...origin, repeat: 'never' }, [origin]), null);
});

test('monthTotals excludes transfers and monthlySeries builds 6 months', () => {
  const txs = [
    { type: 'income', amount: 50000, date: '2026-12-01' },
    { type: 'expense', amount: 15000, date: '2026-12-05' },
    { type: 'transfer', amount: 20000, date: '2026-12-06' },
    { type: 'expense', amount: 5000, date: '2026-11-10' },
  ];
  assert.deepEqual(monthTotals(txs, '2026-12'), { income: 50000, expense: 15000, net: 35000 });
  const series = monthlySeries(txs, '2026-12', 6);
  assert.equal(series.length, 6);
  assert.equal(series[0].key, '2026-07');
  assert.equal(series[4].expense, 5000);
  assert.equal(series[5].income, 50000);
});

test('accountBalance and totalBalance handle opening balance, income, expense, transfers', () => {
  const state = createDefaultState('USD');
  state.accounts[0].openingBalance = 10000;
  state.accounts[1].openingBalance = 50000;
  state.transactions = [
    { id: '1', type: 'income', amount: 25000, accountId: 'acc-bank', date: '2026-12-01' },
    { id: '2', type: 'expense', amount: 4000, accountId: 'acc-cash', date: '2026-12-02' },
    { id: '3', type: 'transfer', amount: 15000, accountId: 'acc-bank', toAccountId: 'acc-cash', date: '2026-12-03' },
  ];
  assert.equal(accountBalance(state, 'acc-cash'), 10000 - 4000 + 15000);
  assert.equal(accountBalance(state, 'acc-bank'), 50000 + 25000 - 15000);
  assert.equal(totalBalance(state), 10000 + 50000 + 25000 - 4000);
});

test('budgetStatus levels and categoryBreakdown percentages', () => {
  const state = createDefaultState('USD');
  state.transactions = [
    { id: '1', type: 'expense', amount: 5000, categoryId: 'cat-exp-food', accountId: 'acc-cash', date: '2026-12-01' },
    { id: '2', type: 'expense', amount: 8000, categoryId: 'cat-exp-groceries', accountId: 'acc-cash', date: '2026-12-02' },
    { id: '3', type: 'expense', amount: 12000, categoryId: 'cat-exp-shopping', accountId: 'acc-cash', date: '2026-12-03' },
  ];
  state.budgets = [
    { id: 'b0', categoryId: null, amount: 40000 },
    { id: 'b1', categoryId: 'cat-exp-food', amount: 10000 },
    { id: 'b2', categoryId: 'cat-exp-groceries', amount: 10000 },
    { id: 'b3', categoryId: 'cat-exp-shopping', amount: 10000 },
  ];

  const status = budgetStatus(state, '2026-12');
  assert.equal(status.overall.level, 'ok');
  assert.equal(status.overall.left, 15000);
  const byCat = new Map(status.categories.map((c) => [c.categoryId, c]));
  assert.equal(byCat.get('cat-exp-food').level, 'ok');
  assert.equal(byCat.get('cat-exp-groceries').level, 'warn');
  assert.equal(byCat.get('cat-exp-shopping').level, 'over');
  assert.equal(byCat.get('cat-exp-shopping').left, -2000);

  const bd = categoryBreakdown(state.transactions, '2026-12', 'expense');
  assert.equal(bd[0].categoryId, 'cat-exp-shopping');
  const pctSum = bd.reduce((s, r) => s + r.pct, 0);
  assert.ok(Math.abs(pctSum - 100) < 0.001);
});

test('validateTransaction rejects invalid transfers, missing category, and bad splits', () => {
  const state = createDefaultState('USD');
  const missingCat = validateTransaction({
    type: 'expense',
    amount: 1000,
    accountId: 'acc-cash',
    categoryId: null,
    date: '2026-12-12',
  }, state);
  assert.equal(missingCat.valid, false);
  assert.ok(missingCat.errors.category);

  const sameAccTransfer = validateTransaction({
    type: 'transfer',
    amount: 1000,
    accountId: 'acc-cash',
    toAccountId: 'acc-cash',
    date: '2026-12-12',
  }, state);
  assert.equal(sameAccTransfer.valid, false);
  assert.ok(sameAccTransfer.errors.toAccount);

  const validTransfer = validateTransaction({
    type: 'transfer',
    amount: 1000,
    accountId: 'acc-cash',
    toAccountId: 'acc-bank',
    date: '2026-12-12',
  }, state);
  assert.equal(validTransfer.valid, true);

  // Split sum mismatch
  const badSplit = validateTransaction({
    type: 'expense',
    amount: 5000,
    accountId: 'acc-cash',
    date: '2026-12-12',
    splits: [
      { categoryId: 'cat-exp-food', amount: 3000 },
      { categoryId: 'cat-exp-groceries', amount: 1500 },
    ],
  }, state);
  assert.equal(badSplit.valid, false);
  assert.equal(badSplit.errors.splits, 'Split amounts must add up to the total');

  const goodSplit = validateTransaction({
    type: 'expense',
    amount: 5000,
    accountId: 'acc-cash',
    date: '2026-12-12',
    splits: [
      { categoryId: 'cat-exp-food', amount: 3000 },
      { categoryId: 'cat-exp-groceries', amount: 2000 },
    ],
  }, state);
  assert.equal(goodSplit.valid, true);
});

test('toCSV escapes quotes, commas, newlines, includes Tags and Splits, and uses account currency', () => {
  const state = createDefaultState('MVR');
  state.accounts.push({ id: 'acc-usd', name: 'USD Card', type: 'card', emoji: '💳', color: 'blue', currency: 'USD', openingBalance: 0 });
  state.transactions = [
    {
      id: 't1',
      type: 'expense',
      amount: 1250,
      categoryId: 'cat-exp-food',
      accountId: 'acc-cash',
      toAccountId: null,
      date: '2026-12-10',
      title: 'Bob\'s "Best", Cafe',
      note: 'Line 1\nLine 2',
      tags: ['work', 'trip'],
      splits: null,
      repeat: 'never',
    },
    {
      id: 't2',
      type: 'expense',
      amount: 2000,
      categoryId: 'cat-exp-food',
      accountId: 'acc-usd',
      toAccountId: null,
      date: '2026-12-11',
      title: 'Mixed Bag',
      note: '',
      tags: [],
      splits: [
        { categoryId: 'cat-exp-food', amount: 1200 },
        { categoryId: 'cat-exp-groceries', amount: 800 },
      ],
      repeat: 'never',
    },
  ];
  const csv = toCSV(state);
  assert.ok(csv.startsWith('Date,Type,Title,Category,Account,To Account,Amount,Currency,Note,Repeat,Tags,Splits\n'));
  assert.ok(csv.includes('"Bob\'s ""Best"", Cafe"'));
  assert.ok(csv.includes('-12.50,MVR'));
  assert.ok(csv.includes('work;trip'));
  assert.ok(csv.includes(',Split,USD Card,,-20.00,USD,,never,,Food & Dining:12.00; Groceries:8.00'));
});

test('validateBackup rejects garbage, empty object, zero accounts, and accepts v2 sample data', () => {
  assert.equal(validateBackup(null).ok, false);
  assert.equal(validateBackup('garbage').ok, false);
  assert.equal(validateBackup({}).ok, false);
  assert.equal(validateBackup({ accounts: [], categories: [], transactions: [] }).ok, false);

  const sample = createSampleData(createDefaultState('MVR'), '2026-12-12');
  const res = validateBackup(sample);
  assert.equal(res.ok, true);
  assert.equal(res.state.version, 2);
  assert.ok(res.state.transactions.length >= 30);
  assert.equal(res.state.goals.length, 2);
  assert.equal(res.state.debts.length, 2);
});

// --- New v2 tests ---

test('periodKeyOf, periodRange, formatPeriod, and periodDaysLeft across year boundary', () => {
  assert.equal(periodKeyOf('2026-12-24', 25), '2026-11');
  assert.equal(periodKeyOf('2026-12-25', 25), '2026-12');
  assert.deepEqual(periodRange('2026-12', 25), { start: '2026-12-25', end: '2027-01-24' });
  assert.equal(formatPeriod('2026-12', 1), 'December 2026');
  assert.equal(formatPeriod('2026-12', 25), '25 Dec – 24 Jan');
  assert.equal(periodDaysLeft('2026-12-25', '2026-12', 25), 31);
  assert.equal(periodDaysLeft('2027-01-24', '2026-12', 25), 1);
  assert.equal(periodDaysLeft('2027-01-25', '2026-12', 25), 0);
});

test('FX converter handles identity, manual override, fetched rates, and fallback', () => {
  const fxManual = makeConverter({
    main: 'MVR',
    usdRates: { USD: 1, MVR: 15.5, EUR: 0.9 },
    manualRates: { USD: 16.0 },
  });
  assert.equal(fxManual(1000, 'MVR'), 1000); // identity
  assert.equal(fxManual(1000, 'USD'), 16000); // manual override
  assert.equal(fxManual(900, 'EUR'), Math.round(900 * (15.5 / 0.9))); // fetched

  const fxFallback = makeConverter({ main: 'MVR' });
  assert.equal(fxFallback(1000, 'USD'), 15420); // fallback 15.42
  assert.equal(rateFor('USD', { main: 'MVR' }), 15.42);
});

test('normalizeTransactions + monthTotals converts USD account to main currency', () => {
  const state = createDefaultState('MVR');
  state.accounts.push({ id: 'acc-usd', name: 'USD Card', type: 'card', emoji: '💳', color: 'blue', currency: 'USD', openingBalance: 0 });
  state.transactions = [
    { id: '1', type: 'expense', amount: 1000, categoryId: 'cat-exp-food', accountId: 'acc-usd', date: '2026-12-10' }, // $10
    { id: '2', type: 'expense', amount: 5000, categoryId: 'cat-exp-food', accountId: 'acc-cash', date: '2026-12-11' }, // MVR 50
  ];
  const fx = makeConverter({ main: 'MVR', manualRates: { USD: 15.5 } });
  const norm = normalizeTransactions(state, fx, 1);
  const totals = monthTotals(norm, '2026-12');
  assert.equal(totals.expense, 15500 + 5000);
});

test('categoryBreakdown and budgetStatus count split allocations accurately', () => {
  const state = createDefaultState('USD');
  state.transactions = [
    {
      id: '1',
      type: 'expense',
      amount: 5000,
      categoryId: 'cat-exp-food',
      accountId: 'acc-cash',
      date: '2026-12-05',
      splits: [
        { categoryId: 'cat-exp-food', amount: 3000 },
        { categoryId: 'cat-exp-groceries', amount: 2000 },
      ],
    },
  ];
  state.budgets = [
    { id: 'b0', categoryId: null, amount: 10000 },
    { id: 'b1', categoryId: 'cat-exp-food', amount: 4000 },
    { id: 'b2', categoryId: 'cat-exp-groceries', amount: 2000 },
  ];
  const bd = categoryBreakdown(state.transactions, '2026-12', 'expense');
  assert.equal(bd.length, 2);
  assert.equal(bd[0].categoryId, 'cat-exp-food');
  assert.equal(bd[0].total, 3000);
  assert.equal(bd[1].categoryId, 'cat-exp-groceries');
  assert.equal(bd[1].total, 2000);

  const bs = budgetStatus(state, '2026-12');
  assert.equal(bs.overall.spent, 5000);
  const byCat = new Map(bs.categories.map((c) => [c.categoryId, c]));
  assert.equal(byCat.get('cat-exp-food').spent, 3000);
  assert.equal(byCat.get('cat-exp-food').level, 'warn'); // 75%
  assert.equal(byCat.get('cat-exp-groceries').spent, 2000);
  assert.equal(byCat.get('cat-exp-groceries').pct, 100);
});

test('parseTags cleans, lowercases, deduplicates, and caps at 10', () => {
  assert.deepEqual(parseTags('#Work, #trip  #WORK #foo!bar #'), ['work', 'trip', 'foobar']);
  const many = parseTags('a b c d e f g h i j k l');
  assert.equal(many.length, 10);
});

test('goalProgress computes saved, pct, remaining, and perMonthNeeded with deadline', () => {
  const goal = {
    id: 'g1',
    name: 'Trip',
    target: 120000,
    deadline: '2027-06-12', // ~6 months from 2026-12-12
    contributions: [
      { id: 'c1', date: '2026-12-01', amount: 40000 },
      { id: 'c2', date: '2026-12-05', amount: -10000 },
    ],
  };
  const prog = goalProgress(goal, '2026-12-12');
  assert.equal(prog.saved, 30000);
  assert.equal(prog.remaining, 90000);
  assert.equal(prog.pct, 25);
  assert.equal(prog.reached, false);
  assert.equal(prog.monthsLeft, 6);
  assert.equal(prog.perMonthNeeded, 15000);
});

test('debtBalance, debtTotals, and accountBalance with debt entries and cross-currency transfer', () => {
  const state = createDefaultState('MVR');
  state.accounts.push({ id: 'acc-usd', name: 'USD Card', type: 'card', emoji: '💳', color: 'blue', currency: 'USD', openingBalance: 10000 });
  state.accounts[1].openingBalance = 100000; // acc-bank MVR 1000

  // Cross-currency transfer: MVR 155 from bank -> USD 10 to USD Card
  state.transactions = [
    { id: 'tr1', type: 'transfer', amount: 15500, toAmount: 1000, accountId: 'acc-bank', toAccountId: 'acc-usd', date: '2026-12-10' },
  ];
  state.debts = [
    {
      id: 'd1',
      person: 'Ali',
      direction: 'lent',
      currency: 'MVR',
      entries: [
        { id: 'e1', type: 'principal', amount: 50000, date: '2026-12-01', accountId: 'acc-bank' },
        { id: 'e2', type: 'repayment', amount: 20000, date: '2026-12-05', accountId: 'acc-bank' },
      ],
    },
    {
      id: 'd2',
      person: 'Sam',
      direction: 'borrowed',
      currency: 'USD',
      entries: [
        { id: 'e3', type: 'principal', amount: 5000, date: '2026-12-02', accountId: 'acc-usd' },
        { id: 'e4', type: 'repayment', amount: 1000, date: '2026-12-06', accountId: 'acc-usd' },
      ],
    },
  ];

  assert.equal(debtBalance(state.debts[0]), 30000);
  assert.equal(debtBalance(state.debts[1]), 4000);

  assert.equal(accountBalance(state, 'acc-bank'), 100000 - 15500 - 50000 + 20000);
  assert.equal(accountBalance(state, 'acc-usd'), 10000 + 1000 + 5000 - 1000);

  const fx = makeConverter({ main: 'MVR', manualRates: { USD: 15 } });
  assert.deepEqual(debtTotals(state.debts, fx), { owedToMe: 30000, iOwe: 60000 });
});

test('billsList assigns overdue, due-soon, upcoming, and auto statuses', () => {
  const state = createDefaultState('USD');
  state.transactions = [
    { id: 'b1', type: 'expense', amount: 1000, repeat: 'monthly', autoPost: false, nextDate: '2026-12-10', date: '2026-11-10', accountId: 'acc-bank' },
    { id: 'b2', type: 'expense', amount: 2000, repeat: 'monthly', autoPost: false, nextDate: '2026-12-15', date: '2026-11-15', accountId: 'acc-bank' },
    { id: 'b3', type: 'expense', amount: 3000, repeat: 'monthly', autoPost: false, nextDate: '2026-12-28', date: '2026-11-28', accountId: 'acc-bank' },
    { id: 'b4', type: 'expense', amount: 4000, repeat: 'monthly', autoPost: true, nextDate: '2026-12-14', date: '2026-11-14', accountId: 'acc-bank' },
  ];
  const bills = billsList(state, '2026-12-12');
  const byId = new Map(bills.map((b) => [b.id, b]));
  assert.equal(byId.get('b1').status, 'overdue');
  assert.equal(byId.get('b1').daysUntil, -2);
  assert.equal(byId.get('b2').status, 'due-soon');
  assert.equal(byId.get('b3').status, 'upcoming');
  assert.equal(byId.get('b4').status, 'auto');
});

test('migrate upgrades a v1 state object into v2 with defaults', () => {
  const v1 = {
    version: 1,
    settings: { currency: 'MVR', theme: 'dark', onboarded: true },
    accounts: [{ id: 'acc-cash', name: 'Cash', type: 'cash', emoji: '💵', color: 'green', openingBalance: 500, createdAt: '2026-01-01T00:00:00Z' }],
    categories: [{ id: 'cat-exp-food', name: 'Food', kind: 'expense', emoji: '🍔', color: 'orange', builtin: true, isOther: false }],
    transactions: [{ id: 't1', type: 'expense', amount: 1200, categoryId: 'cat-exp-food', accountId: 'acc-cash', date: '2026-12-01', title: 'Tea', note: '', repeat: 'never' }],
    budgets: [],
  };
  const v2 = migrate(v1);
  assert.equal(v2.version, 2);
  assert.equal(v2.settings.onboarded, true);
  assert.equal(v2.settings.budgetStartDay, 1);
  assert.deepEqual(v2.settings.manualRates, {});
  assert.equal(v2.accounts[0].currency, 'MVR');
  assert.deepEqual(v2.transactions[0].tags, []);
  assert.equal(v2.transactions[0].splits, null);
  assert.equal(v2.transactions[0].autoPost, true);
  assert.deepEqual(v2.goals, []);
  assert.deepEqual(v2.debts, []);
});

test('report range helpers (rangeTotals, tagTotals, yearSeries, accountFlows)', () => {
  const state = createDefaultState('USD');
  state.transactions = [
    { id: '1', type: 'income', amount: 10000, categoryId: 'cat-inc-salary', accountId: 'acc-bank', date: '2026-02-01', tags: [] },
    { id: '2', type: 'expense', amount: 4000, categoryId: 'cat-exp-food', accountId: 'acc-bank', date: '2026-02-10', tags: ['work'] },
    { id: '3', type: 'expense', amount: 2500, categoryId: 'cat-exp-food', accountId: 'acc-cash', date: '2026-06-15', tags: ['work', 'trip'] },
  ];
  assert.deepEqual(rangeTotals(state.transactions, '2026-01-01', '2026-12-31'), { income: 10000, expense: 6500, net: 3500 });
  assert.equal(rangeCategoryBreakdown(state.transactions, '2026-01-01', '2026-12-31', 'expense')[0].total, 6500);
  const tags = tagTotals(state.transactions, '2026-01-01', '2026-12-31');
  assert.equal(tags[0].tag, 'work');
  assert.equal(tags[0].total, 6500);
  const ys = yearSeries(state.transactions, 2026);
  assert.equal(ys.length, 12);
  assert.equal(ys[1].income, 10000);
  assert.equal(ys[5].expense, 2500);
  const flows = accountFlows(state, '2026-01-01', '2026-12-31');
  const bankFlow = flows.find((f) => f.accountId === 'acc-bank');
  assert.deepEqual({ inflow: bankFlow.inflow, outflow: bankFlow.outflow }, { inflow: 10000, outflow: 4000 });
});

test('searchMatch, formatting helpers, and guessCurrency work safely in Node', () => {
  const state = createDefaultState('USD');
  const tx = {
    type: 'expense',
    amount: 4250,
    categoryId: 'cat-exp-food',
    accountId: 'acc-cash',
    title: 'Sushi Lunch',
    note: 'Downtown',
    tags: ['work'],
    date: '2026-12-12',
  };
  assert.equal(searchMatch(tx, 'sushi', state), true);
  assert.equal(searchMatch(tx, 'food', state), true);
  assert.equal(searchMatch(tx, '#work', state), true);
  assert.equal(searchMatch(tx, '42.50', state), true);
  assert.equal(searchMatch(tx, 'nonexistent', state), false);

  assert.ok(formatMoney(123456, 'USD').includes('1,234.56'));
  assert.ok(formatMoney(123456, 'INVALID_CODE').startsWith('INVALID_CODE'));
  assert.equal(formatDayHeader('2026-12-12', '2026-12-12'), 'Today');
  assert.equal(formatDayHeader('2026-12-11', '2026-12-12'), 'Yesterday');
  assert.equal(formatMonth('2026-12'), 'December 2026');
  assert.equal(typeof guessCurrency(), 'string');
});

test('calendarMonthGrid and formatDatePill', () => {
  const dec2026 = calendarMonthGrid('2026-12');
  assert.equal(dec2026.year, 2026);
  assert.equal(dec2026.month, 12);
  assert.equal(dec2026.firstWeekday, 2); // Dec 1, 2026 is Tuesday
  assert.equal(dec2026.days.length, 31);
  assert.equal(dec2026.days[0].iso, '2026-12-01');
  assert.equal(dec2026.days[30].iso, '2026-12-31');

  const feb2028 = calendarMonthGrid('2028-02');
  assert.equal(feb2028.days.length, 29); // leap year

  assert.equal(formatDatePill('2026-12-13', '2026-12-13'), 'Today · 13 Dec');
  assert.equal(formatDatePill('2026-12-12', '2026-12-13'), 'Yesterday · 12 Dec');
  assert.equal(formatDatePill('2026-11-15', '2026-12-13'), '15 Nov 2026');
});

test('computeMonthlyEMI and splitInstallment handle standard APR, 0% APR, and final payoff capping', () => {
  // 100,000.00 at 12% APR for 12 months => ~8,884.88 (888488 cents)
  const emi = computeMonthlyEMI(10_000_000, 12, 12);
  assert.equal(emi, 888488);

  // 0% APR (interest-free): 1,200.00 / 12 = 100.00
  assert.equal(computeMonthlyEMI(120000, 0, 12), 10000);

  // 1st month split: interest = 10,000,000 * 0.01 = 100,000 cents; principal = 788,488
  const first = splitInstallment(10_000_000, 12, emi);
  assert.equal(first.interestPaid, 100000);
  assert.equal(first.principalPaid, 788488);
  assert.equal(first.total, emi);

  // Final payoff capping: remaining 50,000 at 12% => interest 500, payoffTotal = 50,500
  const payoff = splitInstallment(50000, 12, 100000);
  assert.deepEqual(payoff, { total: 50500, principalPaid: 50000, interestPaid: 500 });
});

test('loanStatus tracks remaining principal, interestSaved, paidOff, and negativeAmortization', () => {
  const emi = computeMonthlyEMI(10_000_000, 12, 12);
  const s1 = splitInstallment(10_000_000, 12, emi);
  const loan = {
    id: 'l1',
    name: 'Personal Loan',
    currency: 'MVR',
    principal: 10_000_000,
    apr: 12,
    termMonths: 12,
    emi,
    startDate: '2026-11-15',
    dueDay: 15,
    nextDueDate: '2027-01-15',
    payments: [
      { id: 'p1', type: 'installment', date: '2026-12-15', amount: s1.total, principalPaid: s1.principalPaid, interestPaid: s1.interestPaid },
      { id: 'p2', type: 'prepayment', date: '2026-12-20', amount: 2_000_000, principalPaid: 2_000_000, interestPaid: 0 },
    ],
  };

  const st = loanStatus(loan, '2026-12-20');
  assert.equal(st.remaining, 10_000_000 - s1.principalPaid - 2_000_000);
  assert.equal(st.paidOff, false);
  assert.ok(st.interestSaved > 0);
  assert.equal(st.negativeAmortization, false);
  assert.ok(st.monthsRemaining > 0 && st.monthsRemaining < 11);

  // Negative amortization when EMI <= monthly interest (100,000)
  const negLoan = { ...loan, emi: 50000, payments: [] };
  const negSt = loanStatus(negLoan, '2026-12-20');
  assert.equal(negSt.negativeAmortization, true);
  assert.equal(negSt.monthsRemaining, null);

  // Paid off
  const paidLoan = {
    ...loan,
    nextDueDate: null,
    payments: [{ id: 'p-all', type: 'prepayment', date: '2026-12-20', amount: 10_000_000, principalPaid: 10_000_000, interestPaid: 0 }],
  };
  const paidSt = loanStatus(paidLoan, '2026-12-20');
  assert.equal(paidSt.paidOff, true);
  assert.equal(paidSt.remaining, 0);
  assert.equal(paidSt.pctPaid, 100);
});

test('billsList includes active loans and excludes paid-off loans, and validateBackup handles loans', () => {
  const sample = createSampleData(createDefaultState('MVR'), '2026-12-13');
  assert.equal(sample.loans.length, 1);

  const bills = billsList(sample, '2026-12-13');
  const loanBill = bills.find((b) => b.source === 'loan');
  assert.ok(loanBill);
  assert.equal(loanBill.title, 'Car Loan');
  assert.equal(loanBill.status, 'due-soon');

  const res = validateBackup(sample);
  assert.equal(res.ok, true);
  assert.equal(res.state.loans.length, 1);

  // Legacy backup without loans defaults to []
  const legacy = { ...sample };
  delete legacy.loans;
  const resLegacy = validateBackup(legacy);
  assert.equal(resLegacy.ok, true);
  assert.deepEqual(resLegacy.state.loans, []);
});

test('mergeStates merges disjoint edits, resolves conflicts by updatedAt, propagates tombstones, and handles empty new device', () => {
  const base = createDefaultState('MVR');
  base.settings.onboarded = true;
  base.settingsUpdatedAt = '2026-12-10T10:00:00.000Z';

  // Device A has tx-1 (updated later), tx-2 (will be deleted on B), and tx-3
  const devA = structuredClone(base);
  devA.transactions = [
    { id: 'tx-1', type: 'expense', amount: 1500, categoryId: 'cat-exp-food', accountId: 'acc-cash', date: '2026-12-10', title: 'A Edit', updatedAt: '2026-12-12T12:00:00.000Z' },
    { id: 'tx-2', type: 'expense', amount: 2000, categoryId: 'cat-exp-food', accountId: 'acc-cash', date: '2026-12-10', title: 'Deleted on B', updatedAt: '2026-12-10T10:00:00.000Z' },
    { id: 'tx-3', type: 'expense', amount: 3000, categoryId: 'cat-exp-food', accountId: 'acc-cash', date: '2026-12-11', title: 'Only A', updatedAt: '2026-12-11T10:00:00.000Z' },
  ];

  // Device B has tx-1 (older), tx-4 (only on B), and a tombstone for tx-2
  const devB = structuredClone(base);
  devB.transactions = [
    { id: 'tx-1', type: 'expense', amount: 1000, categoryId: 'cat-exp-food', accountId: 'acc-cash', date: '2026-12-10', title: 'B Old', updatedAt: '2026-12-11T12:00:00.000Z' },
    { id: 'tx-4', type: 'income', amount: 50000, categoryId: 'cat-inc-salary', accountId: 'acc-bank', date: '2026-12-12', title: 'Only B', updatedAt: '2026-12-12T08:00:00.000Z' },
  ];
  devB.tombstones = { 'tx-2': '2026-12-12T09:00:00.000Z' };

  const merged = mergeStates(devA, devB, Date.parse('2026-12-13T00:00:00.000Z'));
  const ids = merged.transactions.map((t) => t.id).sort();
  assert.deepEqual(ids, ['tx-1', 'tx-3', 'tx-4']);
  assert.equal(merged.transactions.find((t) => t.id === 'tx-1').title, 'A Edit');
  assert.equal(merged.tombstones['tx-2'], '2026-12-12T09:00:00.000Z');

  // Empty fresh device adopts remote state cleanly
  const freshDevice = createDefaultState('USD');
  assert.equal(isEmptyLedger(freshDevice), true);
  const adopted = mergeStates(freshDevice, merged, Date.parse('2026-12-13T00:00:00.000Z'));
  assert.equal(adopted.settings.onboarded, true);
  assert.equal(adopted.settings.currency, 'MVR');
  assert.equal(adopted.transactions.length, 3);
});
