import {
  createDefaultState,
  createSampleData,
  migrate,
  materializeRecurring,
  computeNextDateAfterEdit,
  nextOccurrence,
  addMonthsClamped,
  splitInstallment,
  loanStatus,
  formatMoney,
  normalizeTransactions,
  makeConverter,
  mergeStates,
  isEmptyLedger,
  periodKeyOf,
  clampStartDay,
  todayISO,
  parseISO,
  generateId,
} from './model.js?v=11';

const STORAGE_KEY = 'ledger.v1';
const RATES_KEY = 'ledger.rates';
const LOCK_KEY = 'ledger.lock';

let state = null;
let ratesCache = null;
let derivedMemo = { state: null, ratesCache: null, value: null };
const listeners = new Set();
const localMutationListeners = new Set();
let errorHandler = null;

// UI-only transient state (not persisted)
const uiState = {
  viewMonth: periodKeyOf(todayISO(), 1),
  planSegment: 'budgets', // 'budgets' | 'bills' | 'goals' | 'debts'
  reportsMode: 'month', // 'month' | 'year'
  reportsPeriod: periodKeyOf(todayISO(), 1),
  reportsYear: Number(todayISO().slice(0, 4)),
  activity: {
    segment: 'all', // 'all' | 'expense' | 'income' | 'transfer'
    query: '',
    categoryId: null,
    accountId: null,
    tag: null,
    range: null, // { start, end, label } | null
  },
};

export function setStorageErrorHandler(fn) {
  errorHandler = fn;
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    if (errorHandler) {
      errorHandler('Could not save changes — device storage may be full.');
    }
    console.error('Failed to persist state:', err);
  }
}

function notify() {
  for (const fn of listeners) {
    try {
      fn(state, uiState);
    } catch (err) {
      console.error('Store subscriber error:', err);
    }
  }
}

function notifyLocalMutation() {
  for (const fn of localMutationListeners) {
    try {
      fn(state);
    } catch (err) {
      console.error('Local mutation listener error:', err);
    }
  }
}

function commit(nextState, shouldSave = true) {
  state = nextState;
  if (shouldSave) save();
  notify();
  if (shouldSave) notifyLocalMutation();
}

export function onLocalMutation(fn) {
  localMutationListeners.add(fn);
  return () => localMutationListeners.delete(fn);
}

export function applyRemoteState(remoteState) {
  const cur = getState();
  const prevSnapshot = JSON.stringify(cur);
  const merged = mergeStates(cur, remoteState);
  const { transactions } = materializeRecurring(merged.transactions, todayISO());
  const finalState = { ...merged, transactions };

  const sd = clampStartDay(finalState.settings?.budgetStartDay || 1);
  if (isEmptyLedger(cur) && !isEmptyLedger(remoteState)) {
    const curP = periodKeyOf(todayISO(), sd);
    uiState.viewMonth = curP;
    uiState.reportsPeriod = curP;
  }

  state = finalState;
  save();
  notify();

  const mergedStr = JSON.stringify(finalState);
  const remoteStr = JSON.stringify(remoteState);
  return {
    merged: finalState,
    changedLocal: mergedStr !== prevSnapshot,
    localHadNewer: mergedStr !== remoteStr,
  };
}

function addTombstones(cur, ids, now = new Date().toISOString()) {
  const next = { ...(cur.tombstones || {}) };
  for (const id of ids) {
    if (id) next[id] = now;
  }
  return next;
}

function removeTombstone(cur, id) {
  if (!cur.tombstones || !cur.tombstones[id]) return cur.tombstones || {};
  const next = { ...cur.tombstones };
  delete next[id];
  return next;
}

export function setRatesCache(cache, shouldNotify = true) {
  ratesCache = cache;
  if (shouldNotify && state) notify();
}

export function getRatesCache() {
  return ratesCache;
}

export function loadStore() {
  let raw = null;
  try {
    const str = localStorage.getItem(STORAGE_KEY);
    if (str) raw = JSON.parse(str);
  } catch {
    raw = null;
  }
  const migrated = migrate(raw);
  const { transactions, created } = materializeRecurring(migrated.transactions, todayISO());
  state = { ...migrated, transactions };

  const curPeriod = periodKeyOf(todayISO(), state.settings.budgetStartDay || 1);
  uiState.viewMonth = curPeriod;
  uiState.reportsPeriod = curPeriod;
  uiState.reportsYear = Number(todayISO().slice(0, 4));

  if (raw === null || raw.version !== 2 || created > 0) {
    save();
  }
  return state;
}

export function getState() {
  if (!state) loadStore();
  return state;
}

export function getUIState() {
  return uiState;
}

export function getDerived() {
  const cur = getState();
  if (derivedMemo.state === cur && derivedMemo.ratesCache === ratesCache && derivedMemo.value) {
    return derivedMemo.value;
  }
  const startDay = clampStartDay(cur.settings.budgetStartDay || 1);
  const usdRates = ratesCache?.usdRates || null;
  const fx = makeConverter({
    main: cur.settings.currency,
    usdRates,
    manualRates: cur.settings.manualRates || {},
  });
  const txs = normalizeTransactions(cur, fx, startDay);
  const value = {
    fx,
    startDay,
    txs,
    usdRates,
    ratesInfo: {
      source: usdRates ? 'live' : 'fallback',
      fetchedAt: ratesCache?.fetchedAt || null,
      providerUpdatedUtc: ratesCache?.providerUpdatedUtc || null,
    },
  };
  derivedMemo = { state: cur, ratesCache, value };
  return value;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// --- UI state setters ---

export function setViewMonth(key) {
  if (uiState.viewMonth === key) return;
  uiState.viewMonth = key;
  notify();
}

export function setPlanSegment(seg) {
  if (uiState.planSegment === seg) return;
  uiState.planSegment = seg;
  notify();
}

export function setReportsState(patch) {
  Object.assign(uiState, patch);
  notify();
}

export function setActivityFilter(patch) {
  Object.assign(uiState.activity, patch);
  notify();
}

export function clearActivityChipFilters() {
  uiState.activity.categoryId = null;
  uiState.activity.accountId = null;
  uiState.activity.tag = null;
  uiState.activity.range = null;
  notify();
}

// --- Recurring tick ---

export function tickRecurring() {
  const cur = getState();
  const { transactions, created } = materializeRecurring(cur.transactions, todayISO());
  if (created > 0) {
    commit({ ...cur, transactions });
  }
  return created;
}

// --- Transactions ---

export function addTransaction(draft) {
  const cur = getState();
  const now = new Date().toISOString();
  const type = draft.type;
  const repeat = type === 'transfer' ? 'never' : (draft.repeat || 'never');
  const autoPost = draft.autoPost === false ? false : true;
  const anchorDay = repeat !== 'never' ? parseISO(draft.date).d : null;
  const nextDate = repeat !== 'never' ? nextOccurrence(draft.date, repeat, anchorDay) : null;
  const splits = type !== 'transfer' && Array.isArray(draft.splits) && draft.splits.length >= 2
    ? draft.splits.map((s) => ({ categoryId: s.categoryId, amount: s.amount }))
    : null;
  const categoryId = type === 'transfer' ? null : (splits ? splits[0].categoryId : draft.categoryId);

  const tx = {
    id: generateId(),
    type,
    amount: draft.amount,
    categoryId,
    accountId: draft.accountId,
    toAccountId: type === 'transfer' ? draft.toAccountId : null,
    toAmount: type === 'transfer' && Number.isInteger(draft.toAmount) ? draft.toAmount : null,
    date: draft.date,
    title: (draft.title || '').trim(),
    note: (draft.note || '').trim(),
    tags: Array.isArray(draft.tags) ? draft.tags : [],
    splits,
    repeat,
    autoPost,
    anchorDay,
    nextDate,
    seriesId: null,
    createdAt: now,
    updatedAt: now,
  };

  const withNew = [...cur.transactions, tx];
  const { transactions } = materializeRecurring(withNew, todayISO());
  commit({ ...cur, transactions });
  return tx;
}

export function updateTransaction(id, patch) {
  const cur = getState();
  const existing = cur.transactions.find((t) => t.id === id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextType = patch.type ?? existing.type;
  const isChild = Boolean(existing.seriesId);
  const nextRepeat = (nextType === 'transfer' || isChild) ? 'never' : (patch.repeat ?? existing.repeat ?? 'never');
  const nextDateVal = patch.date ?? existing.date;
  const nextAutoPost = nextType === 'transfer' || nextRepeat === 'never'
    ? true
    : (patch.autoPost !== undefined ? Boolean(patch.autoPost) : (existing.autoPost !== false));

  const nextSplits = nextType === 'transfer'
    ? null
    : patch.splits !== undefined
      ? (Array.isArray(patch.splits) && patch.splits.length >= 2
          ? patch.splits.map((s) => ({ categoryId: s.categoryId, amount: s.amount }))
          : null)
      : existing.splits;

  const nextCategoryId = nextType === 'transfer'
    ? null
    : nextSplits
      ? nextSplits[0].categoryId
      : (patch.categoryId !== undefined ? patch.categoryId : existing.categoryId);

  const updated = {
    ...existing,
    type: nextType,
    amount: patch.amount ?? existing.amount,
    categoryId: nextCategoryId,
    accountId: patch.accountId ?? existing.accountId,
    toAccountId: nextType === 'transfer' ? (patch.toAccountId ?? existing.toAccountId) : null,
    toAmount: nextType === 'transfer'
      ? (patch.toAmount !== undefined ? patch.toAmount : existing.toAmount ?? null)
      : null,
    date: nextDateVal,
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    note: patch.note !== undefined ? patch.note.trim() : existing.note,
    tags: patch.tags !== undefined ? patch.tags : (existing.tags || []),
    splits: nextSplits,
    repeat: nextRepeat,
    autoPost: nextAutoPost,
    updatedAt: now,
  };

  let needsMaterialize = false;
  if (!isChild) {
    if (nextRepeat === 'never') {
      updated.anchorDay = null;
      updated.nextDate = null;
    } else if (
      nextRepeat !== existing.repeat ||
      nextDateVal !== existing.date ||
      !existing.nextDate ||
      (nextAutoPost && existing.autoPost === false)
    ) {
      updated.anchorDay = parseISO(nextDateVal).d;
      updated.nextDate = computeNextDateAfterEdit(updated, cur.transactions);
      needsMaterialize = nextAutoPost;
    }
  }

  let nextTransactions = cur.transactions.map((t) => (t.id === id ? updated : t));
  if (needsMaterialize) {
    nextTransactions = materializeRecurring(nextTransactions, todayISO()).transactions;
  }
  commit({ ...cur, transactions: nextTransactions });
  return updated;
}

export function deleteTransaction(id) {
  const cur = getState();
  const removed = cur.transactions.find((t) => t.id === id);
  if (!removed) return null;
  const transactions = cur.transactions.filter((t) => t.id !== id);
  const tombstones = addTombstones(cur, [id]);
  commit({ ...cur, transactions, tombstones });
  return removed;
}

export function restoreTransaction(tx) {
  if (!tx) return;
  const cur = getState();
  if (cur.transactions.some((t) => t.id === tx.id)) return;
  const tombstones = removeTombstone(cur, tx.id);
  commit({ ...cur, transactions: [...cur.transactions, tx], tombstones });
}

// --- Bills ---

export function markBillPaid(originId) {
  const cur = getState();
  const origin = cur.transactions.find((t) => t.id === originId);
  if (!origin || !origin.nextDate) return null;

  const now = new Date().toISOString();
  const prevNextDate = origin.nextDate;
  const anchor = origin.anchorDay ?? parseISO(origin.date).d;
  const advancedNext = nextOccurrence(prevNextDate, origin.repeat, anchor);

  const createdTx = {
    id: generateId(),
    type: origin.type,
    amount: origin.amount,
    categoryId: origin.categoryId,
    accountId: origin.accountId,
    toAccountId: null,
    toAmount: null,
    date: todayISO(),
    title: origin.title,
    note: origin.note,
    tags: [...(origin.tags || [])],
    splits: origin.splits ? origin.splits.map((s) => ({ ...s })) : null,
    repeat: 'never',
    autoPost: true,
    anchorDay: null,
    nextDate: null,
    seriesId: origin.id,
    createdAt: now,
    updatedAt: now,
  };

  const transactions = cur.transactions.map((t) =>
    t.id === originId ? { ...t, nextDate: advancedNext, updatedAt: now } : t
  );
  transactions.push(createdTx);
  commit({ ...cur, transactions });
  return { createdTxId: createdTx.id, prevNextDate };
}

export function undoBillPaid(originId, { createdTxId, prevNextDate }) {
  const cur = getState();
  const now = new Date().toISOString();
  const transactions = cur.transactions
    .filter((t) => t.id !== createdTxId)
    .map((t) => (t.id === originId ? { ...t, nextDate: prevNextDate, updatedAt: now } : t));
  commit({ ...cur, transactions });
}

export function skipBill(originId) {
  const cur = getState();
  const origin = cur.transactions.find((t) => t.id === originId);
  if (!origin || !origin.nextDate) return null;
  const now = new Date().toISOString();
  const prevNextDate = origin.nextDate;
  const anchor = origin.anchorDay ?? parseISO(origin.date).d;
  const advancedNext = nextOccurrence(prevNextDate, origin.repeat, anchor);
  const transactions = cur.transactions.map((t) =>
    t.id === originId ? { ...t, nextDate: advancedNext, updatedAt: now } : t
  );
  commit({ ...cur, transactions });
  return { prevNextDate };
}

export function undoSkipBill(originId, prevNextDate) {
  const cur = getState();
  const now = new Date().toISOString();
  const transactions = cur.transactions.map((t) =>
    t.id === originId ? { ...t, nextDate: prevNextDate, updatedAt: now } : t
  );
  commit({ ...cur, transactions });
}

// --- Budgets ---

export function upsertBudget({ id, categoryId, amount }) {
  const cur = getState();
  const now = new Date().toISOString();
  const normCat = categoryId === '' || categoryId === undefined ? null : categoryId;
  const existing = id
    ? cur.budgets.find((b) => b.id === id)
    : cur.budgets.find((b) => (b.categoryId ?? null) === normCat);

  let budgets;
  if (existing) {
    budgets = cur.budgets.map((b) =>
      b.id === existing.id ? { ...b, categoryId: normCat, amount, updatedAt: now } : b
    );
  } else {
    budgets = [...cur.budgets, { id: generateId(), categoryId: normCat, amount, updatedAt: now }];
  }
  commit({ ...cur, budgets });
}

export function deleteBudget(id) {
  const cur = getState();
  const tombstones = addTombstones(cur, [id]);
  commit({ ...cur, budgets: cur.budgets.filter((b) => b.id !== id), tombstones });
}

// --- Goals ---

export function upsertGoal({ id, name, emoji, color, target, deadline }) {
  const cur = getState();
  const now = new Date().toISOString();
  const cleanName = name.trim();
  const cleanEmoji = (emoji || '🎯').trim();
  if (id) {
    const goals = cur.goals.map((g) =>
      g.id === id
        ? { ...g, name: cleanName, emoji: cleanEmoji, color, target, deadline: deadline || null, updatedAt: now }
        : g
    );
    commit({ ...cur, goals });
  } else {
    const goal = {
      id: generateId(),
      name: cleanName,
      emoji: cleanEmoji,
      color: color || 'blue',
      target,
      deadline: deadline || null,
      contributions: [],
      createdAt: now,
      updatedAt: now,
    };
    commit({ ...cur, goals: [...cur.goals, goal] });
  }
}

export function deleteGoal(id) {
  const cur = getState();
  const tombstones = addTombstones(cur, [id]);
  commit({ ...cur, goals: cur.goals.filter((g) => g.id !== id), tombstones });
}

export function addContribution(goalId, { date, amount, note }) {
  const cur = getState();
  const now = new Date().toISOString();
  const entry = {
    id: generateId(),
    date: date || todayISO(),
    amount,
    note: (note || '').trim(),
  };
  const goals = cur.goals.map((g) =>
    g.id === goalId
      ? { ...g, contributions: [...g.contributions, entry], updatedAt: now }
      : g
  );
  commit({ ...cur, goals });
  return entry;
}

export function deleteContribution(goalId, contribId) {
  const cur = getState();
  const now = new Date().toISOString();
  const goals = cur.goals.map((g) =>
    g.id === goalId
      ? { ...g, contributions: g.contributions.filter((c) => c.id !== contribId), updatedAt: now }
      : g
  );
  commit({ ...cur, goals });
}

// --- Debts ---

export function upsertDebt({ id, person, direction, currency, note, dueDate, initialEntry }) {
  const cur = getState();
  const now = new Date().toISOString();
  const cleanPerson = person.trim();
  if (id) {
    const debts = cur.debts.map((d) =>
      d.id === id
        ? { ...d, person: cleanPerson, note: (note || '').trim(), dueDate: dueDate || null, updatedAt: now }
        : d
    );
    commit({ ...cur, debts });
  } else {
    const debt = {
      id: generateId(),
      person: cleanPerson,
      direction: direction === 'borrowed' ? 'borrowed' : 'lent',
      currency: currency || cur.settings.currency,
      note: (note || '').trim(),
      dueDate: dueDate || null,
      entries: [
        {
          id: generateId(),
          type: 'principal',
          amount: initialEntry.amount,
          date: initialEntry.date || todayISO(),
          accountId: initialEntry.accountId || null,
          note: (initialEntry.note || '').trim(),
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    commit({ ...cur, debts: [...cur.debts, debt] });
  }
}

export function deleteDebt(id) {
  const cur = getState();
  const tombstones = addTombstones(cur, [id]);
  commit({ ...cur, debts: cur.debts.filter((d) => d.id !== id), tombstones });
}

export function addDebtEntry(debtId, { type, amount, date, accountId, note }) {
  const cur = getState();
  const now = new Date().toISOString();
  const entry = {
    id: generateId(),
    type: type === 'repayment' ? 'repayment' : 'principal',
    amount,
    date: date || todayISO(),
    accountId: accountId || null,
    note: (note || '').trim(),
  };
  const debts = cur.debts.map((d) =>
    d.id === debtId
      ? { ...d, entries: [...d.entries, entry], updatedAt: now }
      : d
  );
  commit({ ...cur, debts });
  return entry;
}

export function deleteDebtEntry(debtId, entryId) {
  const cur = getState();
  const now = new Date().toISOString();
  const debts = cur.debts.map((d) =>
    d.id === debtId
      ? { ...d, entries: d.entries.filter((e) => e.id !== entryId), updatedAt: now }
      : d
  );
  commit({ ...cur, debts });
}

// --- Bank Loans ---

export function upsertLoan({
  id,
  name,
  lender,
  emoji,
  color,
  currency,
  principal,
  apr,
  termMonths,
  emi,
  startDate,
  dueDay,
  nextDueDate,
  accountId,
  categoryId,
  note,
}) {
  const cur = getState();
  const now = new Date().toISOString();
  const cleanName = name.trim();
  const cleanLender = (lender || '').trim();
  const cleanEmoji = (emoji || '🏛️').trim();
  const cleanDueDay = clampStartDay(dueDay || 1);

  if (id) {
    const loans = (cur.loans || []).map((l) => {
      if (l.id !== id) return l;
      const hasPayments = (l.payments || []).length > 0;
      return {
        ...l,
        name: cleanName,
        lender: cleanLender,
        emoji: cleanEmoji,
        color: color || l.color,
        currency: hasPayments ? l.currency : (currency || l.currency || cur.settings.currency),
        principal,
        apr,
        termMonths,
        emi,
        startDate: startDate || l.startDate,
        dueDay: cleanDueDay,
        nextDueDate: nextDueDate === undefined ? l.nextDueDate : nextDueDate,
        accountId: accountId || null,
        categoryId: categoryId || l.categoryId || 'cat-exp-bills',
        note: (note || '').trim(),
        updatedAt: now,
      };
    });
    commit({ ...cur, loans });
  } else {
    const loan = {
      id: generateId(),
      name: cleanName,
      lender: cleanLender,
      emoji: cleanEmoji,
      color: color || 'indigo',
      currency: currency || cur.settings.currency,
      principal,
      apr,
      termMonths,
      emi,
      startDate: startDate || todayISO(),
      dueDay: cleanDueDay,
      nextDueDate: nextDueDate || addMonthsClamped(startDate || todayISO(), 1, cleanDueDay),
      accountId: accountId || null,
      categoryId: categoryId || 'cat-exp-bills',
      note: (note || '').trim(),
      payments: [],
      createdAt: now,
      updatedAt: now,
    };
    commit({ ...cur, loans: [...(cur.loans || []), loan] });
  }
}

export function deleteLoan(id) {
  const cur = getState();
  const tombstones = addTombstones(cur, [id]);
  commit({ ...cur, loans: (cur.loans || []).filter((l) => l.id !== id), tombstones });
}

export function recordLoanPayment(loanId, {
  type = 'installment',
  date = todayISO(),
  amount,
  accountId,
  categoryId,
  note = '',
}) {
  const cur = getState();
  const loan = (cur.loans || []).find((l) => l.id === loanId);
  if (!loan) return null;

  const st = loanStatus(loan, date);
  if (st.paidOff) return null;

  let principalPaid;
  let interestPaid;
  let totalPaid;
  if (type === 'prepayment') {
    principalPaid = Math.min(st.remaining, amount);
    interestPaid = 0;
    totalPaid = principalPaid;
  } else {
    const split = splitInstallment(st.remaining, loan.apr || 0, amount);
    totalPaid = split.total;
    principalPaid = split.principalPaid;
    interestPaid = split.interestPaid;
  }

  if (totalPaid <= 0) return null;

  const now = new Date().toISOString();
  const newRemaining = Math.max(0, st.remaining - principalPaid);
  const prevNextDate = loan.nextDueDate;
  let nextDueDate = prevNextDate;
  if (newRemaining === 0) {
    nextDueDate = null;
  } else if (type === 'installment' && prevNextDate) {
    nextDueDate = addMonthsClamped(prevNextDate, 1, loan.dueDay || 1);
  }

  const acc = accountId ? cur.accounts.find((a) => a.id === accountId) : null;
  let createdTx = null;
  if (acc) {
    const breakdownText = `Principal ${formatMoney(principalPaid, loan.currency)}${interestPaid > 0 ? ` · Interest ${formatMoney(interestPaid, loan.currency)}` : ''}`;
    const fullNote = note.trim() ? `${breakdownText}\n${note.trim()}` : breakdownText;
    createdTx = {
      id: generateId(),
      type: 'expense',
      amount: totalPaid,
      categoryId: categoryId || loan.categoryId || 'cat-exp-bills',
      accountId: acc.id,
      toAccountId: null,
      toAmount: null,
      date,
      title: `${loan.name} (${type === 'prepayment' ? 'Prepayment' : 'EMI'})`,
      note: fullNote,
      tags: ['loan'],
      splits: null,
      repeat: 'never',
      autoPost: true,
      anchorDay: null,
      nextDate: null,
      seriesId: null,
      createdAt: now,
      updatedAt: now,
    };
  }

  const payment = {
    id: generateId(),
    type: type === 'prepayment' ? 'prepayment' : 'installment',
    date,
    amount: totalPaid,
    principalPaid,
    interestPaid,
    txId: createdTx ? createdTx.id : null,
    note: note.trim(),
  };

  const loans = (cur.loans || []).map((l) =>
    l.id === loanId
      ? { ...l, nextDueDate, payments: [...(l.payments || []), payment], updatedAt: now }
      : l
  );
  const transactions = createdTx ? [...cur.transactions, createdTx] : cur.transactions;
  commit({ ...cur, loans, transactions });
  return { paymentId: payment.id, createdTxId: createdTx ? createdTx.id : null, prevNextDate };
}

export function undoLoanPayment(loanId, { paymentId, createdTxId, prevNextDate }) {
  const cur = getState();
  const now = new Date().toISOString();
  const loans = (cur.loans || []).map((l) =>
    l.id === loanId
      ? {
          ...l,
          nextDueDate: prevNextDate,
          payments: (l.payments || []).filter((p) => p.id !== paymentId),
          updatedAt: now,
        }
      : l
  );
  const transactions = createdTxId
    ? cur.transactions.filter((t) => t.id !== createdTxId)
    : cur.transactions;
  commit({ ...cur, loans, transactions });
}

export function deleteLoanPayment(loanId, paymentId) {
  const cur = getState();
  const loan = (cur.loans || []).find((l) => l.id === loanId);
  if (!loan) return;
  const target = (loan.payments || []).find((p) => p.id === paymentId);
  if (!target) return;

  const now = new Date().toISOString();
  const nextPayments = (loan.payments || []).filter((p) => p.id !== paymentId);
  let nextDueDate = loan.nextDueDate;
  if (!nextDueDate) {
    const today = todayISO();
    const curDue = `${today.slice(0, 7)}-${String(clampStartDay(loan.dueDay || 1)).padStart(2, '0')}`;
    nextDueDate = curDue >= today ? curDue : addMonthsClamped(curDue, 1, loan.dueDay || 1);
  }

  const loans = (cur.loans || []).map((l) =>
    l.id === loanId ? { ...l, nextDueDate, payments: nextPayments, updatedAt: now } : l
  );
  const transactions = target.txId
    ? cur.transactions.filter((t) => t.id !== target.txId)
    : cur.transactions;
  commit({ ...cur, loans, transactions });
}

export function skipLoanInstallment(loanId) {
  const cur = getState();
  const loan = (cur.loans || []).find((l) => l.id === loanId);
  if (!loan || !loan.nextDueDate) return null;
  const now = new Date().toISOString();
  const prevNextDate = loan.nextDueDate;
  const advanced = addMonthsClamped(prevNextDate, 1, loan.dueDay || 1);
  const loans = (cur.loans || []).map((l) =>
    l.id === loanId ? { ...l, nextDueDate: advanced, updatedAt: now } : l
  );
  commit({ ...cur, loans });
  return { prevNextDate };
}

export function undoSkipLoanInstallment(loanId, prevNextDate) {
  const cur = getState();
  const now = new Date().toISOString();
  const loans = (cur.loans || []).map((l) =>
    l.id === loanId ? { ...l, nextDueDate: prevNextDate, updatedAt: now } : l
  );
  commit({ ...cur, loans });
}

// --- Accounts ---

export function countAccountTransactions(accountId) {
  const cur = getState();
  return cur.transactions.filter((t) => t.accountId === accountId || t.toAccountId === accountId).length;
}

export function upsertAccount({ id, name, type, emoji, color, currency, openingBalance }) {
  const cur = getState();
  const now = new Date().toISOString();
  const cleanName = name.trim();
  const cleanEmoji = (emoji || '🏦').trim();
  if (id) {
    const hasTxs = countAccountTransactions(id) > 0;
    const accounts = cur.accounts.map((a) =>
      a.id === id
        ? {
            ...a,
            name: cleanName,
            type,
            emoji: cleanEmoji,
            color,
            currency: hasTxs ? a.currency : (currency || a.currency || cur.settings.currency),
            openingBalance,
            updatedAt: now,
          }
        : a
    );
    commit({ ...cur, accounts });
  } else {
    const acc = {
      id: generateId(),
      name: cleanName,
      type: type || 'bank',
      emoji: cleanEmoji,
      color: color || 'blue',
      currency: currency || cur.settings.currency,
      openingBalance: Number.isInteger(openingBalance) ? openingBalance : 0,
      createdAt: now,
      updatedAt: now,
    };
    commit({ ...cur, accounts: [...cur.accounts, acc] });
  }
}

export function deleteAccount(id) {
  const cur = getState();
  if (cur.accounts.length <= 1) {
    return { ok: false, error: 'You must keep at least one account.' };
  }
  const now = new Date().toISOString();
  const deletedTxIds = cur.transactions.filter((t) => t.accountId === id || t.toAccountId === id).map((t) => t.id);
  const removedTxs = deletedTxIds.length;
  const accounts = cur.accounts.filter((a) => a.id !== id);
  const transactions = cur.transactions.filter((t) => t.accountId !== id && t.toAccountId !== id);
  const debts = cur.debts.map((d) => ({
    ...d,
    entries: d.entries.map((e) => (e.accountId === id ? { ...e, accountId: null } : e)),
    updatedAt: now,
  }));
  const loans = (cur.loans || []).map((l) =>
    l.accountId === id ? { ...l, accountId: null, updatedAt: now } : l
  );
  if (uiState.activity.accountId === id) {
    uiState.activity.accountId = null;
  }
  const tombstones = addTombstones(cur, [id, ...deletedTxIds], now);
  commit({ ...cur, accounts, transactions, debts, loans, tombstones });
  return { ok: true, removedTxs };
}

// --- Categories ---

export function upsertCategory({ id, name, kind, emoji, color }) {
  const cur = getState();
  const now = new Date().toISOString();
  const cleanName = name.trim();
  const cleanEmoji = (emoji || '🏷️').trim();
  if (id) {
    const categories = cur.categories.map((c) =>
      c.id === id ? { ...c, name: cleanName, emoji: cleanEmoji, color, updatedAt: now } : c
    );
    commit({ ...cur, categories });
  } else {
    const cat = {
      id: generateId(),
      name: cleanName,
      kind: kind === 'income' ? 'income' : 'expense',
      emoji: cleanEmoji,
      color: color || 'blue',
      builtin: false,
      isOther: false,
      updatedAt: now,
    };
    commit({ ...cur, categories: [...cur.categories, cat] });
  }
}

export function deleteCategory(id) {
  const cur = getState();
  const target = cur.categories.find((c) => c.id === id);
  if (!target) return { ok: false, error: 'Category not found.' };
  if (target.isOther) return { ok: false, error: 'The Other category cannot be deleted.' };

  const now = new Date().toISOString();
  const other = cur.categories.find((c) => c.kind === target.kind && c.isOther);
  const otherId = other ? other.id : null;

  const categories = cur.categories.filter((c) => c.id !== id);
  const loans = (cur.loans || []).map((l) =>
    l.categoryId === id ? { ...l, categoryId: otherId || 'cat-exp-bills', updatedAt: now } : l
  );
  const transactions = cur.transactions.map((t) => {
    let changed = false;
    let categoryId = t.categoryId;
    let splits = t.splits;
    if (categoryId === id) {
      categoryId = otherId;
      changed = true;
    }
    if (Array.isArray(splits) && splits.some((s) => s.categoryId === id)) {
      splits = splits.map((s) => (s.categoryId === id ? { ...s, categoryId: otherId } : s));
      changed = true;
    }
    return changed ? { ...t, categoryId, splits, updatedAt: now } : t;
  });

  const tombIds = [id];
  const hasOtherBudget = cur.budgets.some((b) => b.categoryId === otherId);
  const budgets = [];
  for (const b of cur.budgets) {
    if (b.categoryId === id) {
      if (!hasOtherBudget && otherId) {
        budgets.push({ ...b, categoryId: otherId, updatedAt: now });
      } else {
        tombIds.push(b.id);
      }
    } else {
      budgets.push(b);
    }
  }

  if (uiState.activity.categoryId === id) {
    uiState.activity.categoryId = null;
  }

  const tombstones = addTombstones(cur, tombIds, now);
  commit({ ...cur, categories, transactions, budgets, loans, tombstones });
  return { ok: true };
}

// --- Settings & Data Management ---

export function setSettings(patch) {
  const cur = getState();
  const now = new Date().toISOString();
  let accounts = cur.accounts;

  // During onboarding, changing currency updates accounts that have no transactions
  if (!cur.settings.onboarded && patch.currency && patch.currency !== cur.settings.currency) {
    accounts = cur.accounts.map((a) =>
      countAccountTransactions(a.id) === 0
        ? { ...a, currency: patch.currency, updatedAt: now }
        : a
    );
  }

  const nextSettings = { ...cur.settings, ...patch };
  if (patch.budgetStartDay !== undefined) {
    nextSettings.budgetStartDay = clampStartDay(patch.budgetStartDay);
    const curP = periodKeyOf(todayISO(), nextSettings.budgetStartDay);
    uiState.viewMonth = curP;
    uiState.reportsPeriod = curP;
  }

  commit({ ...cur, settings: nextSettings, settingsUpdatedAt: now, accounts });
}

export function setManualRate(code, value) {
  const cur = getState();
  const now = new Date().toISOString();
  const nextManual = { ...(cur.settings.manualRates || {}) };
  if (value === null || value === undefined || !(Number(value) > 0)) {
    delete nextManual[code];
  } else {
    nextManual[code] = Number(value);
  }
  commit({ ...cur, settings: { ...cur.settings, manualRates: nextManual }, settingsUpdatedAt: now });
}

export function replaceState(newState) {
  const { transactions } = materializeRecurring(newState.transactions, todayISO());
  const sd = clampStartDay(newState.settings?.budgetStartDay || 1);
  const curP = periodKeyOf(todayISO(), sd);
  uiState.viewMonth = curP;
  uiState.reportsPeriod = curP;
  uiState.reportsYear = Number(todayISO().slice(0, 4));
  uiState.activity = { segment: 'all', query: '', categoryId: null, accountId: null, tag: null, range: null };
  commit({ ...newState, transactions });
}

export function loadSampleData() {
  const cur = getState();
  const sample = createSampleData(cur, todayISO());
  const curP = periodKeyOf(todayISO(), sample.settings.budgetStartDay || 1);
  uiState.viewMonth = curP;
  uiState.reportsPeriod = curP;
  uiState.reportsYear = Number(todayISO().slice(0, 4));
  uiState.activity = { segment: 'all', query: '', categoryId: null, accountId: null, tag: null, range: null };
  commit(sample);
}

export function eraseAll() {
  try {
    localStorage.removeItem(LOCK_KEY);
    localStorage.removeItem(RATES_KEY);
  } catch {
    // ignore
  }
  ratesCache = null;
  const fresh = createDefaultState();
  fresh.settings.onboarded = false;
  const curP = periodKeyOf(todayISO(), 1);
  uiState.viewMonth = curP;
  uiState.reportsPeriod = curP;
  uiState.reportsYear = Number(todayISO().slice(0, 4));
  uiState.planSegment = 'budgets';
  uiState.activity = { segment: 'all', query: '', categoryId: null, accountId: null, tag: null, range: null };
  commit(fresh);
}
