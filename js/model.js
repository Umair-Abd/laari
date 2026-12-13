// Pure finance model v2 — no DOM, no localStorage. Safe to import in Node tests and browser.

export const MAX_CENTS = 99_999_999_999;

export const IOS_COLORS = [
  'red',
  'orange',
  'yellow',
  'green',
  'mint',
  'teal',
  'cyan',
  'blue',
  'indigo',
  'purple',
  'pink',
  'brown',
  'gray',
];

export const COLOR_HEX = {
  light: {
    red: '#FF3B30',
    orange: '#FF9500',
    yellow: '#FFCC00',
    green: '#34C759',
    mint: '#00C7BE',
    teal: '#30B0C7',
    cyan: '#32ADE6',
    blue: '#007AFF',
    indigo: '#5856D6',
    purple: '#AF52DE',
    pink: '#FF2D55',
    brown: '#A2845E',
    gray: '#8E8E93',
  },
  dark: {
    red: '#FF453A',
    orange: '#FF9F0A',
    yellow: '#FFD60A',
    green: '#30D158',
    mint: '#63E6E2',
    teal: '#40C8E0',
    cyan: '#64D2FF',
    blue: '#0A84FF',
    indigo: '#5E5CE6',
    purple: '#BF5AF2',
    pink: '#FF375F',
    brown: '#AC8E68',
    gray: '#8E8E93',
  },
};

export const CURRENCIES = [
  'MVR', 'USD', 'EUR', 'GBP', 'INR', 'LKR', 'AED', 'SAR', 'QAR',
  'AUD', 'CAD', 'SGD', 'MYR', 'JPY', 'CNY', 'CHF', 'PKR', 'BDT',
  'THB', 'NZD', 'ZAR',
];

export const FALLBACK_USD_RATES = {
  USD: 1,
  MVR: 15.42,
  EUR: 0.86,
  GBP: 0.76,
  INR: 88.5,
  LKR: 302,
  AED: 3.6725,
  SAR: 3.75,
  QAR: 3.64,
  AUD: 1.53,
  CAD: 1.40,
  SGD: 1.30,
  MYR: 4.2,
  JPY: 152,
  CNY: 7.12,
  CHF: 0.80,
  PKR: 281,
  BDT: 122,
  THB: 32.5,
  NZD: 1.75,
  ZAR: 17.4,
};

const FALLBACK_CURRENCY_NAMES = {
  MVR: 'Maldivian Rufiyaa',
  USD: 'US Dollar',
  EUR: 'Euro',
  GBP: 'British Pound',
  INR: 'Indian Rupee',
  LKR: 'Sri Lankan Rupee',
  AED: 'UAE Dirham',
  SAR: 'Saudi Riyal',
  QAR: 'Qatari Riyal',
  AUD: 'Australian Dollar',
  CAD: 'Canadian Dollar',
  SGD: 'Singapore Dollar',
  MYR: 'Malaysian Ringgit',
  JPY: 'Japanese Yen',
  CNY: 'Chinese Yuan',
  CHF: 'Swiss Franc',
  PKR: 'Pakistani Rupee',
  BDT: 'Bangladeshi Taka',
  THB: 'Thai Baht',
  NZD: 'New Zealand Dollar',
  ZAR: 'South African Rand',
};

const REGION_CURRENCY = {
  MV: 'MVR',
  US: 'USD',
  GB: 'GBP',
  UK: 'GBP',
  IN: 'INR',
  LK: 'LKR',
  AE: 'AED',
  SA: 'SAR',
  QA: 'QAR',
  AU: 'AUD',
  CA: 'CAD',
  SG: 'SGD',
  MY: 'MYR',
  JP: 'JPY',
  CN: 'CNY',
  CH: 'CHF',
  PK: 'PKR',
  BD: 'BDT',
  TH: 'THB',
  NZ: 'NZD',
  ZA: 'ZAR',
  DE: 'EUR',
  FR: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  NL: 'EUR',
  IE: 'EUR',
  PT: 'EUR',
  AT: 'EUR',
  BE: 'EUR',
  FI: 'EUR',
};

export const ACCOUNT_TYPES = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank Account' },
  { value: 'card', label: 'Credit / Debit Card' },
  { value: 'savings', label: 'Savings' },
];

export const REPEAT_OPTIONS = [
  { value: 'never', label: 'Never' },
  { value: 'weekly', label: 'Every Week' },
  { value: 'monthly', label: 'Every Month' },
  { value: 'yearly', label: 'Every Year' },
];

export function generateId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const rand = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${Date.now().toString(16)}-${rand()}-${rand()}-${rand()}`;
}

export function getCurrencyList() {
  let displayNames = null;
  try {
    displayNames = new Intl.DisplayNames(['en'], { type: 'currency' });
  } catch {
    displayNames = null;
  }
  return CURRENCIES.map((code) => {
    let name = FALLBACK_CURRENCY_NAMES[code] || code;
    if (displayNames) {
      try {
        name = displayNames.of(code) || name;
      } catch {
        // fallback already set
      }
    }
    return {
      code,
      name,
      symbol: getCurrencySymbol(code),
    };
  });
}

export function getCurrencySymbol(currency = 'USD') {
  try {
    const parts = new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0);
    const sym = parts.find((p) => p.type === 'currency')?.value;
    return sym || currency;
  } catch {
    return currency;
  }
}

export function guessCurrency() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === 'Indian/Maldives') return 'MVR';
  } catch {
    // ignore
  }
  try {
    const lang = typeof navigator !== 'undefined' ? (navigator.language || '') : '';
    const parts = lang.split(/[-_]/);
    if (parts.length >= 2) {
      const region = parts[parts.length - 1].toUpperCase();
      if (REGION_CURRENCY[region]) return REGION_CURRENCY[region];
    }
  } catch {
    // ignore
  }
  return 'USD';
}

export function parseAmount(str) {
  if (typeof str === 'number') {
    if (!Number.isFinite(str) || str <= 0) return null;
    str = String(str);
  }
  if (typeof str !== 'string') return null;
  const cleaned = str.replace(/[\s,]/g, '');
  if (!cleaned) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  const [wholeStr, fracStr = ''] = cleaned.split('.');
  const fracPadded = fracStr.padEnd(2, '0');
  const whole = Number(wholeStr);
  const frac = Number(fracPadded);
  if (!Number.isSafeInteger(whole)) return null;
  const cents = whole * 100 + frac;
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_CENTS) return null;
  return cents;
}

export function parseSignedAmount(str) {
  if (typeof str === 'number') {
    if (!Number.isFinite(str)) return null;
    str = String(str);
  }
  if (typeof str !== 'string') return null;
  const cleaned = str.replace(/[\s,]/g, '');
  if (cleaned === '' || cleaned === '0' || cleaned === '0.0' || cleaned === '0.00' || cleaned === '-0') {
    return 0;
  }
  const neg = cleaned.startsWith('-');
  const unsigned = neg ? cleaned.slice(1) : cleaned;
  if (!/^\d+(\.\d{1,2})?$/.test(unsigned)) return null;
  const [wholeStr, fracStr = ''] = unsigned.split('.');
  const whole = Number(wholeStr);
  const frac = Number(fracStr.padEnd(2, '0'));
  if (!Number.isSafeInteger(whole)) return null;
  const cents = whole * 100 + frac;
  if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) return null;
  return neg ? -cents : cents;
}

export function centsToInput(cents) {
  if (!Number.isInteger(cents)) return '0.00';
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${neg ? '-' : ''}${whole}.${frac}`;
}

export function formatMoney(cents, currency = 'USD', opts = {}) {
  const { sign = false, compact = false } = opts;
  const safeCents = Number.isInteger(cents) ? cents : 0;
  const neg = safeCents < 0;
  const abs = Math.abs(safeCents);
  const amount = abs / 100;

  let formatted;
  try {
    const nfOpts = {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    };
    if (compact && abs >= 100_000) {
      nfOpts.notation = 'compact';
      nfOpts.maximumFractionDigits = 1;
    }
    formatted = new Intl.NumberFormat(undefined, nfOpts).format(amount);
  } catch {
    const whole = Math.floor(abs / 100).toLocaleString('en-US');
    const frac = String(abs % 100).padStart(2, '0');
    formatted = `${currency} ${whole}.${frac}`;
  }

  if (neg) return `−${formatted}`;
  if (sign && safeCents > 0) return `+${formatted}`;
  return formatted;
}

// --- Date helpers (local YYYY-MM-DD, never new Date('YYYY-MM-DD')) ---

export function isValidISO(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  if (m < 1 || m > 12 || d < 1) return false;
  const maxD = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d <= maxD;
}

export function parseISO(iso) {
  if (!isValidISO(iso)) throw new Error(`Invalid ISO date: ${iso}`);
  return {
    y: Number(iso.slice(0, 4)),
    m: Number(iso.slice(5, 7)),
    d: Number(iso.slice(8, 10)),
  };
}

function formatISOParts(y, m, d) {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function todayISO(now = new Date()) {
  return formatISOParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function addDays(iso, n) {
  const { y, m, d } = parseISO(iso);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return formatISOParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function daysInMonth(key) {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthKey(iso) {
  return iso.slice(0, 7);
}

export function shiftMonth(key, n) {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12 + 1;
  return `${String(ny).padStart(4, '0')}-${String(nm).padStart(2, '0')}`;
}

export function addMonthsClamped(iso, n, anchorDay) {
  const { d } = parseISO(iso);
  const targetDay = anchorDay ?? d;
  const nextKey = shiftMonth(monthKey(iso), n);
  const maxD = daysInMonth(nextKey);
  const ny = Number(nextKey.slice(0, 4));
  const nm = Number(nextKey.slice(5, 7));
  return formatISOParts(ny, nm, Math.min(targetDay, maxD));
}

export function addYearsClamped(iso, n, anchorDay) {
  return addMonthsClamped(iso, n * 12, anchorDay);
}

export function compareISO(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function daysBetween(isoA, isoB) {
  const a = parseISO(isoA);
  const b = parseISO(isoB);
  const utcA = Date.UTC(a.y, a.m - 1, a.d);
  const utcB = Date.UTC(b.y, b.m - 1, b.d);
  return Math.round((utcB - utcA) / 86_400_000);
}

export function formatDayHeader(iso, today = todayISO()) {
  if (iso === today) return 'Today';
  if (iso === addDays(today, -1)) return 'Yesterday';
  const { y, m, d } = parseISO(iso);
  const { y: ty } = parseISO(today);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const opts = {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  };
  if (y !== ty) opts.year = 'numeric';
  try {
    return new Intl.DateTimeFormat('en-GB', opts).format(dt);
  } catch {
    return iso;
  }
}

export function formatMonth(key) {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  const dt = new Date(Date.UTC(y, m - 1, 1));
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return key;
  }
}

export function formatMonthShort(key) {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  const dt = new Date(Date.UTC(y, m - 1, 1));
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return key.slice(5, 7);
  }
}

export function formatShortDate(iso) {
  const { y, m, d } = parseISO(iso);
  const dt = new Date(Date.UTC(y, m - 1, d));
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return iso;
  }
}

export function formatMonthYearShort(iso) {
  const { y, m } = parseISO(iso);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return iso.slice(0, 7);
  }
}

export function calendarMonthGrid(monthKeyStr) {
  const year = Number(monthKeyStr.slice(0, 4));
  const month = Number(monthKeyStr.slice(5, 7));
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const totalDays = daysInMonth(monthKeyStr);
  const days = [];
  for (let d = 1; d <= totalDays; d += 1) {
    days.push({
      day: d,
      iso: formatISOParts(year, month, d),
    });
  }
  return {
    monthKey: monthKeyStr,
    year,
    month,
    firstWeekday,
    days,
  };
}

export function formatDatePill(iso, today = todayISO()) {
  if (!isValidISO(iso)) return iso || '';
  if (iso === today) return `Today · ${formatShortDate(iso)}`;
  if (iso === addDays(today, -1)) return `Yesterday · ${formatShortDate(iso)}`;
  const { y, m, d } = parseISO(iso);
  const dt = new Date(Date.UTC(y, m - 1, d));
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return iso;
  }
}

// --- Custom budget periods (payday startDay 1–28) ---

export function clampStartDay(startDay) {
  const n = Number(startDay);
  if (!Number.isInteger(n) || n < 1) return 1;
  return Math.min(28, n);
}

export function periodKeyOf(iso, startDay = 1) {
  const sd = clampStartDay(startDay);
  const { d } = parseISO(iso);
  const mk = monthKey(iso);
  return d >= sd ? mk : shiftMonth(mk, -1);
}

export function periodRange(key, startDay = 1) {
  const sd = clampStartDay(startDay);
  const sdStr = String(sd).padStart(2, '0');
  const start = `${key}-${sdStr}`;
  const nextStart = `${shiftMonth(key, 1)}-${sdStr}`;
  const end = addDays(nextStart, -1);
  return { start, end };
}

export function formatPeriod(key, startDay = 1) {
  const sd = clampStartDay(startDay);
  if (sd === 1) return formatMonth(key);
  const { start, end } = periodRange(key, sd);
  return `${formatShortDate(start)} – ${formatShortDate(end)}`;
}

export function periodDaysLeft(today, key, startDay = 1) {
  const { start, end } = periodRange(key, startDay);
  if (compareISO(today, end) > 0) return 0;
  if (compareISO(today, start) < 0) return daysBetween(start, end) + 1;
  return daysBetween(today, end) + 1;
}

export function ordinalDay(day) {
  const n = clampStartDay(day);
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const mod10 = n % 10;
  if (mod10 === 1) return `${n}st`;
  if (mod10 === 2) return `${n}nd`;
  if (mod10 === 3) return `${n}rd`;
  return `${n}th`;
}

// --- FX & Multi-currency ---

export function rateFor(code, { main = 'USD', usdRates = null, manualRates = null } = {}) {
  if (!code || code === main) return 1;
  if (manualRates && typeof manualRates[code] === 'number' && Number.isFinite(manualRates[code]) && manualRates[code] > 0) {
    return manualRates[code];
  }
  const rates = usdRates && typeof usdRates === 'object' ? usdRates : FALLBACK_USD_RATES;
  const rMain = rates[main] ?? FALLBACK_USD_RATES[main];
  const rFrom = rates[code] ?? FALLBACK_USD_RATES[code];
  if (typeof rMain === 'number' && typeof rFrom === 'number' && rMain > 0 && rFrom > 0) {
    return rMain / rFrom;
  }
  return 1;
}

export function makeConverter(ctx = {}) {
  const { main = 'USD' } = ctx;
  return (cents, fromCode) => {
    if (!Number.isFinite(cents)) return 0;
    if (!fromCode || fromCode === main) return Math.round(cents);
    const rate = rateFor(fromCode, ctx);
    return Math.round(cents * rate);
  };
}

export function txCurrency(tx, state) {
  const acc = state.accounts?.find((a) => a.id === tx.accountId);
  return acc?.currency || state.settings?.currency || 'USD';
}

export function txAllocations(tx) {
  if (Array.isArray(tx.splits) && tx.splits.length > 0) {
    return tx.splits;
  }
  if (tx.categoryId) {
    return [{ categoryId: tx.categoryId, amount: tx.amount }];
  }
  return [];
}

export function normalizeTransactions(state, fx = (c) => c, startDay = state.settings?.budgetStartDay || 1) {
  const sd = clampStartDay(startDay);
  const accCurrencyMap = new Map(
    (state.accounts || []).map((a) => [a.id, a.currency || state.settings?.currency || 'USD'])
  );
  const mainCurrency = state.settings?.currency || 'USD';

  return (state.transactions || []).map((tx) => {
    const currency = accCurrencyMap.get(tx.accountId) || mainCurrency;
    const mainAmount = fx(tx.amount, currency);
    const periodKey = periodKeyOf(tx.date, sd);
    const allocs = txAllocations(tx);
    let mainAllocations;
    if (allocs.length <= 1) {
      mainAllocations = allocs.map((a) => ({ categoryId: a.categoryId, amount: mainAmount }));
    } else {
      let running = 0;
      mainAllocations = allocs.map((a, idx) => {
        if (idx === allocs.length - 1) {
          return { categoryId: a.categoryId, amount: Math.max(0, mainAmount - running) };
        }
        const conv = fx(a.amount, currency);
        running += conv;
        return { categoryId: a.categoryId, amount: conv };
      });
    }
    return {
      ...tx,
      currency,
      mainAmount,
      mainAllocations,
      periodKey,
    };
  });
}

// --- Tags ---

export function parseTags(str) {
  if (typeof str !== 'string') return [];
  const rawTokens = str.split(/[\s,]+/);
  const result = [];
  const seen = new Set();
  for (const tok of rawTokens) {
    const stripped = tok.replace(/^#+/, '').toLowerCase();
    const cleaned = stripped.replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 24);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
    if (result.length >= 10) break;
  }
  return result;
}

// --- Recurring transactions & Bills ---

export function nextOccurrence(iso, repeat, anchorDay) {
  if (!isValidISO(iso)) return null;
  const { d } = parseISO(iso);
  const anchor = anchorDay ?? d;
  if (repeat === 'weekly') return addDays(iso, 7);
  if (repeat === 'monthly') return addMonthsClamped(iso, 1, anchor);
  if (repeat === 'yearly') return addYearsClamped(iso, 1, anchor);
  return null;
}

export function materializeRecurring(transactions, today = todayISO()) {
  const cloned = transactions.map((t) => ({ ...t }));
  const generated = [];
  let created = 0;
  const MAX_GEN = 500;
  const nowStamp = new Date().toISOString();

  for (const tx of cloned) {
    if (!tx.repeat || tx.repeat === 'never' || tx.seriesId || !tx.nextDate) {
      continue;
    }
    if (tx.autoPost === false) {
      continue;
    }
    const anchor = tx.anchorDay ?? (isValidISO(tx.date) ? parseISO(tx.date).d : 1);
    while (tx.nextDate && compareISO(tx.nextDate, today) <= 0 && created < MAX_GEN) {
      const occDate = tx.nextDate;
      generated.push({
        id: generateId(),
        type: tx.type,
        amount: tx.amount,
        categoryId: tx.categoryId,
        accountId: tx.accountId,
        toAccountId: tx.toAccountId ?? null,
        toAmount: null,
        date: occDate,
        title: tx.title,
        note: tx.note,
        tags: Array.isArray(tx.tags) ? [...tx.tags] : [],
        splits: Array.isArray(tx.splits) ? tx.splits.map((s) => ({ ...s })) : null,
        repeat: 'never',
        autoPost: true,
        anchorDay: null,
        nextDate: null,
        seriesId: tx.id,
        createdAt: nowStamp,
        updatedAt: nowStamp,
      });
      created += 1;
      tx.nextDate = nextOccurrence(occDate, tx.repeat, anchor);
    }
  }

  return {
    transactions: generated.length > 0 ? [...cloned, ...generated] : cloned,
    created,
  };
}

export function computeNextDateAfterEdit(origin, allTransactions) {
  if (!origin.repeat || origin.repeat === 'never' || origin.seriesId) return null;
  let floorDate = origin.date;
  for (const tx of allTransactions) {
    if (tx.seriesId === origin.id && compareISO(tx.date, floorDate) > 0) {
      floorDate = tx.date;
    }
  }
  const anchor = origin.anchorDay ?? parseISO(origin.date).d;
  let candidate = nextOccurrence(origin.date, origin.repeat, anchor);
  let guard = 0;
  while (candidate && compareISO(candidate, floorDate) <= 0 && guard < 2000) {
    candidate = nextOccurrence(candidate, origin.repeat, anchor);
    guard += 1;
  }
  return candidate;
}

export function upcomingRecurring(transactions, today = todayISO(), horizonDays = 30) {
  const limit = addDays(today, horizonDays);
  const items = [];
  for (const tx of transactions) {
    if (tx.repeat && tx.repeat !== 'never' && !tx.seriesId && tx.nextDate) {
      if (compareISO(tx.nextDate, today) >= 0 && compareISO(tx.nextDate, limit) <= 0) {
        items.push({
          ...tx,
          dueDate: tx.nextDate,
          daysUntil: daysBetween(today, tx.nextDate),
        });
      }
    }
  }
  items.sort((a, b) => compareISO(a.dueDate, b.dueDate));
  return items;
}

export function billsList(state, today = todayISO()) {
  const items = [];
  for (const tx of state.transactions || []) {
    if (tx.type !== 'expense') continue;
    if (!tx.repeat || tx.repeat === 'never' || tx.seriesId || !tx.nextDate) continue;
    const daysUntil = daysBetween(today, tx.nextDate);
    let status;
    if (tx.autoPost !== false) {
      status = 'auto';
    } else if (daysUntil < 0) {
      status = 'overdue';
    } else if (daysUntil <= 7) {
      status = 'due-soon';
    } else {
      status = 'upcoming';
    }
    items.push({
      ...tx,
      source: 'tx',
      currency: txCurrency(tx, state),
      daysUntil,
      status,
    });
  }

  for (const loan of state.loans || []) {
    const st = loanStatus(loan, today);
    if (st.paidOff || !loan.nextDueDate) continue;
    const daysUntil = daysBetween(today, loan.nextDueDate);
    const status = daysUntil < 0 ? 'overdue' : daysUntil <= 7 ? 'due-soon' : 'upcoming';
    items.push({
      id: `loan-bill-${loan.id}`,
      source: 'loan',
      loanId: loan.id,
      title: loan.name,
      lender: loan.lender || '',
      emoji: loan.emoji || '🏛️',
      color: loan.color || 'indigo',
      amount: st.nextPayment.total,
      currency: loan.currency || state.settings?.currency || 'USD',
      categoryId: loan.categoryId || 'cat-exp-bills',
      nextDate: loan.nextDueDate,
      repeat: 'monthly',
      autoPost: false,
      daysUntil,
      status,
    });
  }

  items.sort((a, b) => compareISO(a.nextDate, b.nextDate));
  return items;
}

// --- Aggregations & Reports ---

export function monthTotals(txs, key) {
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    const pKey = tx.periodKey ?? monthKey(tx.date);
    if (pKey !== key) continue;
    const amt = tx.mainAmount ?? tx.amount;
    if (tx.type === 'income') income += amt;
    else if (tx.type === 'expense') expense += amt;
  }
  return { income, expense, net: income - expense };
}

export function categoryBreakdown(txs, key, kind = 'expense') {
  const map = new Map();
  let sum = 0;
  for (const tx of txs) {
    if (tx.type !== kind) continue;
    const pKey = tx.periodKey ?? monthKey(tx.date);
    if (pKey !== key) continue;
    const allocs = tx.mainAllocations ?? txAllocations(tx);
    for (const a of allocs) {
      const cid = a.categoryId || 'uncategorized';
      map.set(cid, (map.get(cid) || 0) + a.amount);
      sum += a.amount;
    }
  }
  const rows = [];
  for (const [categoryId, total] of map.entries()) {
    rows.push({
      categoryId,
      total,
      pct: sum > 0 ? (total / sum) * 100 : 0,
    });
  }
  rows.sort((a, b) => b.total - a.total);
  return rows;
}

export function monthlySeries(txs, endKey, n = 6) {
  const result = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const key = shiftMonth(endKey, -i);
    const { income, expense } = monthTotals(txs, key);
    result.push({ key, income, expense });
  }
  return result;
}

export function rangeTotals(txs, start, end) {
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    if (compareISO(tx.date, start) < 0 || compareISO(tx.date, end) > 0) continue;
    const amt = tx.mainAmount ?? tx.amount;
    if (tx.type === 'income') income += amt;
    else if (tx.type === 'expense') expense += amt;
  }
  return { income, expense, net: income - expense };
}

export function rangeCategoryBreakdown(txs, start, end, kind = 'expense') {
  const map = new Map();
  let sum = 0;
  for (const tx of txs) {
    if (tx.type !== kind) continue;
    if (compareISO(tx.date, start) < 0 || compareISO(tx.date, end) > 0) continue;
    const allocs = tx.mainAllocations ?? txAllocations(tx);
    for (const a of allocs) {
      const cid = a.categoryId || 'uncategorized';
      map.set(cid, (map.get(cid) || 0) + a.amount);
      sum += a.amount;
    }
  }
  const rows = [];
  for (const [categoryId, total] of map.entries()) {
    rows.push({
      categoryId,
      total,
      pct: sum > 0 ? (total / sum) * 100 : 0,
    });
  }
  rows.sort((a, b) => b.total - a.total);
  return rows;
}

export function accountFlows(state, start, end) {
  const flows = new Map(
    (state.accounts || []).map((a) => [a.id, { accountId: a.id, inflow: 0, outflow: 0 }])
  );
  for (const tx of state.transactions || []) {
    if (compareISO(tx.date, start) < 0 || compareISO(tx.date, end) > 0) continue;
    if (tx.type === 'income') {
      const f = flows.get(tx.accountId);
      if (f) f.inflow += tx.amount;
    } else if (tx.type === 'expense') {
      const f = flows.get(tx.accountId);
      if (f) f.outflow += tx.amount;
    } else if (tx.type === 'transfer') {
      const fromF = flows.get(tx.accountId);
      if (fromF) fromF.outflow += tx.amount;
      const toF = flows.get(tx.toAccountId);
      if (toF) toF.inflow += tx.toAmount ?? tx.amount;
    }
  }
  for (const d of state.debts || []) {
    for (const e of d.entries || []) {
      if (!e.accountId) continue;
      if (compareISO(e.date, start) < 0 || compareISO(e.date, end) > 0) continue;
      const f = flows.get(e.accountId);
      if (!f) continue;
      if (d.direction === 'lent') {
        if (e.type === 'principal') f.outflow += e.amount;
        else f.inflow += e.amount;
      } else {
        if (e.type === 'principal') f.inflow += e.amount;
        else f.outflow += e.amount;
      }
    }
  }
  return Array.from(flows.values());
}

export function tagTotals(txs, start, end) {
  const map = new Map();
  for (const tx of txs) {
    if (tx.type !== 'expense') continue;
    if (compareISO(tx.date, start) < 0 || compareISO(tx.date, end) > 0) continue;
    const tags = tx.tags || [];
    if (tags.length === 0) continue;
    const amt = tx.mainAmount ?? tx.amount;
    for (const tag of tags) {
      const prev = map.get(tag) || { tag, total: 0, count: 0 };
      prev.total += amt;
      prev.count += 1;
      map.set(tag, prev);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

export function yearSeries(txs, year) {
  const yStr = String(year).padStart(4, '0');
  const buckets = [];
  const byKey = new Map();
  for (let m = 1; m <= 12; m += 1) {
    const key = `${yStr}-${String(m).padStart(2, '0')}`;
    const entry = { key, income: 0, expense: 0 };
    buckets.push(entry);
    byKey.set(key, entry);
  }
  for (const tx of txs) {
    const mk = monthKey(tx.date);
    const entry = byKey.get(mk);
    if (!entry) continue;
    const amt = tx.mainAmount ?? tx.amount;
    if (tx.type === 'income') entry.income += amt;
    else if (tx.type === 'expense') entry.expense += amt;
  }
  return buckets;
}

export function accountBalance(state, accountId) {
  const acc = state.accounts.find((a) => a.id === accountId);
  if (!acc) return 0;
  let bal = acc.openingBalance || 0;
  for (const tx of state.transactions || []) {
    if (tx.type === 'income' && tx.accountId === accountId) {
      bal += tx.amount;
    } else if (tx.type === 'expense' && tx.accountId === accountId) {
      bal -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.accountId === accountId) bal -= tx.amount;
      if (tx.toAccountId === accountId) bal += tx.toAmount ?? tx.amount;
    }
  }
  for (const d of state.debts || []) {
    for (const e of d.entries || []) {
      if (e.accountId !== accountId) continue;
      if (d.direction === 'lent') {
        bal += e.type === 'principal' ? -e.amount : e.amount;
      } else {
        bal += e.type === 'principal' ? e.amount : -e.amount;
      }
    }
  }
  return bal;
}

export function totalBalance(state, fx = (c) => c) {
  const main = state.settings?.currency || 'USD';
  return state.accounts.reduce(
    (sum, acc) => sum + fx(accountBalance(state, acc.id), acc.currency || main),
    0
  );
}

export function budgetStatus(state, key, txs = state.transactions) {
  const spentByCategory = new Map();
  let totalSpent = 0;
  for (const tx of txs) {
    if (tx.type !== 'expense') continue;
    const pKey = tx.periodKey ?? monthKey(tx.date);
    if (pKey !== key) continue;
    const amt = tx.mainAmount ?? tx.amount;
    totalSpent += amt;
    const allocs = tx.mainAllocations ?? txAllocations(tx);
    for (const a of allocs) {
      if (a.categoryId) {
        spentByCategory.set(a.categoryId, (spentByCategory.get(a.categoryId) || 0) + a.amount);
      }
    }
  }

  const buildEntry = (b, spent) => {
    const left = b.amount - spent;
    const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0;
    const level = pct > 100 ? 'over' : pct >= 75 ? 'warn' : 'ok';
    return {
      id: b.id,
      categoryId: b.categoryId,
      budget: b.amount,
      spent,
      left,
      pct,
      level,
    };
  };

  let overall = null;
  const categories = [];
  for (const b of state.budgets || []) {
    if (b.categoryId === null || b.categoryId === undefined) {
      overall = buildEntry(b, totalSpent);
    } else {
      categories.push(buildEntry(b, spentByCategory.get(b.categoryId) || 0));
    }
  }
  categories.sort((a, b) => b.pct - a.pct);
  return { overall, categories };
}

// --- Goals & Debts ---

export function goalProgress(goal, today = todayISO()) {
  const saved = (goal.contributions || []).reduce((sum, c) => sum + (c.amount || 0), 0);
  const target = goal.target || 0;
  const pct = target > 0 ? Math.max(0, (saved / target) * 100) : 0;
  const remaining = Math.max(0, target - saved);
  const reached = target > 0 && saved >= target;

  let monthsLeft = null;
  let perMonthNeeded = null;
  if (goal.deadline && isValidISO(goal.deadline) && !reached) {
    const days = daysBetween(today, goal.deadline);
    monthsLeft = days <= 0 ? 1 : Math.max(1, Math.ceil(days / 30.4375));
    perMonthNeeded = Math.ceil(remaining / monthsLeft);
  }
  return { saved, pct, remaining, reached, monthsLeft, perMonthNeeded };
}

export function debtBalance(debt) {
  let bal = 0;
  for (const e of debt.entries || []) {
    if (e.type === 'principal') bal += e.amount;
    else if (e.type === 'repayment') bal -= e.amount;
  }
  return bal;
}

export function debtTotals(debts, fx = (c) => c) {
  let owedToMe = 0;
  let iOwe = 0;
  for (const d of debts || []) {
    const bal = debtBalance(d);
    if (bal <= 0) continue;
    const conv = fx(bal, d.currency);
    if (d.direction === 'lent') owedToMe += conv;
    else if (d.direction === 'borrowed') iOwe += conv;
  }
  return { owedToMe, iOwe };
}

// --- Bank Loans & Amortization ---

export function computeMonthlyEMI(principalCents, apr, termMonths) {
  if (!Number.isFinite(principalCents) || principalCents <= 0) return 0;
  const n = Math.trunc(termMonths);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (!apr || apr <= 0) {
    return Math.round(principalCents / n);
  }
  const r = (apr / 100) / 12;
  const factor = Math.pow(1 + r, n);
  if (!Number.isFinite(factor) || factor === 1) {
    return Math.round(principalCents / n);
  }
  return Math.round(principalCents * ((r * factor) / (factor - 1)));
}

export function splitInstallment(remainingPrincipal, apr, paymentAmount) {
  if (!Number.isFinite(remainingPrincipal) || remainingPrincipal <= 0) {
    return { total: 0, principalPaid: 0, interestPaid: 0 };
  }
  const pay = Math.max(0, Math.round(paymentAmount || 0));
  const monthlyInterest = apr > 0 ? Math.round(remainingPrincipal * ((apr / 100) / 12)) : 0;
  const payoffTotal = remainingPrincipal + monthlyInterest;
  if (pay >= payoffTotal) {
    return { total: payoffTotal, principalPaid: remainingPrincipal, interestPaid: monthlyInterest };
  }
  const interestPaid = Math.min(pay, monthlyInterest);
  const principalPaid = Math.min(remainingPrincipal, Math.max(0, pay - interestPaid));
  return { total: pay, principalPaid, interestPaid };
}

function simulateLoanSchedule(startPrincipal, apr, emi, startIso, dueDay) {
  let rem = startPrincipal;
  let totalInterest = 0;
  let months = 0;
  let curDate = startIso;
  const MAX_ITER = 600;

  while (rem > 0 && months < MAX_ITER) {
    const monthlyInt = apr > 0 ? Math.round(rem * ((apr / 100) / 12)) : 0;
    if (emi <= monthlyInt) {
      return { negativeAmortization: true, months: null, totalInterest: null, payoffDate: null };
    }
    const split = splitInstallment(rem, apr, emi);
    if (split.principalPaid <= 0) {
      return { negativeAmortization: true, months: null, totalInterest: null, payoffDate: null };
    }
    rem -= split.principalPaid;
    totalInterest += split.interestPaid;
    months += 1;
    if (rem > 0) {
      curDate = addMonthsClamped(curDate, 1, dueDay);
    }
  }

  return {
    negativeAmortization: false,
    months,
    totalInterest,
    payoffDate: curDate,
  };
}

export function loanStatus(loan, today = todayISO()) {
  let totalPrincipalPaid = 0;
  let totalInterestPaid = 0;
  for (const p of loan.payments || []) {
    totalPrincipalPaid += p.principalPaid || 0;
    totalInterestPaid += p.interestPaid || 0;
  }

  const remaining = Math.max(0, (loan.principal || 0) - totalPrincipalPaid);
  const paidOff = remaining === 0;
  const pctPaid = loan.principal > 0 ? Math.min(100, (totalPrincipalPaid / loan.principal) * 100) : 100;
  const nextPayment = paidOff
    ? { total: 0, principalPaid: 0, interestPaid: 0 }
    : splitInstallment(remaining, loan.apr || 0, loan.emi || 0);

  if (paidOff) {
    return {
      remaining: 0,
      totalPrincipalPaid,
      totalInterestPaid,
      pctPaid: 100,
      paidOff: true,
      nextPayment,
      monthsRemaining: 0,
      remainingInterest: 0,
      payoffDate: null,
      interestSaved: 0,
      negativeAmortization: false,
    };
  }

  const anchorDay = loan.dueDay || (isValidISO(loan.startDate) ? parseISO(loan.startDate).d : 1);
  const nextIso = isValidISO(loan.nextDueDate) ? loan.nextDueDate : today;
  const remSim = simulateLoanSchedule(remaining, loan.apr || 0, loan.emi || 0, nextIso, anchorDay);

  if (remSim.negativeAmortization) {
    return {
      remaining,
      totalPrincipalPaid,
      totalInterestPaid,
      pctPaid,
      paidOff: false,
      nextPayment,
      monthsRemaining: null,
      remainingInterest: null,
      payoffDate: null,
      interestSaved: 0,
      negativeAmortization: true,
    };
  }

  let interestSaved = 0;
  const baseSim = simulateLoanSchedule(loan.principal || 0, loan.apr || 0, loan.emi || 0, isValidISO(loan.startDate) ? loan.startDate : today, anchorDay);
  if (!baseSim.negativeAmortization && baseSim.totalInterest !== null) {
    interestSaved = Math.max(0, baseSim.totalInterest - (totalInterestPaid + remSim.totalInterest));
  }

  return {
    remaining,
    totalPrincipalPaid,
    totalInterestPaid,
    pctPaid,
    paidOff: false,
    nextPayment,
    monthsRemaining: remSim.months,
    remainingInterest: remSim.totalInterest,
    payoffDate: remSim.payoffDate,
    interestSaved,
    negativeAmortization: false,
  };
}

export function loanTotals(loans, fx = (c) => c) {
  let totalRemaining = 0;
  let monthlyObligation = 0;
  let activeCount = 0;
  for (const loan of loans || []) {
    const st = loanStatus(loan);
    if (st.paidOff) continue;
    activeCount += 1;
    totalRemaining += fx(st.remaining, loan.currency);
    monthlyObligation += fx(st.nextPayment.total, loan.currency);
  }
  return { totalRemaining, monthlyObligation, activeCount };
}

// --- Validation & search ---

export function validateTransaction(draft, state) {
  const errors = {};
  const type = draft?.type;

  let amountCents = null;
  if (typeof draft?.amount === 'string') {
    amountCents = parseAmount(draft.amount);
  } else if (Number.isInteger(draft?.amount) && draft.amount > 0 && draft.amount <= MAX_CENTS) {
    amountCents = draft.amount;
  }
  if (!amountCents) {
    errors.amount = 'Enter an amount';
  }

  if (!isValidISO(draft?.date)) {
    errors.date = 'Choose a valid date';
  }

  const accounts = state?.accounts || [];
  const fromAcc = accounts.find((a) => a.id === draft?.accountId);
  if (!fromAcc) {
    errors.account = 'Choose an account';
  }

  if (type === 'transfer') {
    const toAcc = accounts.find((a) => a.id === draft?.toAccountId);
    if (!toAcc) {
      errors.toAccount = 'Choose a destination account';
    } else if (draft.toAccountId === draft.accountId) {
      errors.toAccount = 'Choose a different account';
    } else if (fromAcc && (fromAcc.currency || state.settings?.currency) !== (toAcc.currency || state.settings?.currency)) {
      let toCents = null;
      if (typeof draft?.toAmount === 'string') {
        toCents = parseAmount(draft.toAmount);
      } else if (Number.isInteger(draft?.toAmount) && draft.toAmount > 0 && draft.toAmount <= MAX_CENTS) {
        toCents = draft.toAmount;
      }
      if (!toCents) {
        errors.toAmount = 'Enter received amount';
      }
    }
  } else if (type === 'expense' || type === 'income') {
    const categories = state?.categories || [];
    if (Array.isArray(draft?.splits) && draft.splits.length > 0) {
      if (draft.splits.length < 2) {
        errors.splits = 'Add at least 2 split rows';
      } else {
        let sum = 0;
        let badRow = false;
        for (const row of draft.splits) {
          const catOk = categories.some((c) => c.id === row.categoryId && c.kind === type);
          const rowCents = typeof row.amount === 'string' ? parseAmount(row.amount) : row.amount;
          if (!catOk || !Number.isInteger(rowCents) || rowCents <= 0) {
            badRow = true;
            break;
          }
          sum += rowCents;
        }
        if (badRow) {
          errors.splits = 'Each split needs a category and amount';
        } else if (amountCents && sum !== amountCents) {
          errors.splits = 'Split amounts must add up to the total';
        }
      }
    } else {
      const cat = categories.find((c) => c.id === draft?.categoryId && c.kind === type);
      if (!cat) {
        errors.category = 'Choose a category';
      }
    }
  } else {
    errors.type = 'Invalid transaction type';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function searchMatch(tx, query, state) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return true;
  if ((tx.title || '').toLowerCase().includes(q)) return true;
  if ((tx.note || '').toLowerCase().includes(q)) return true;

  // Match tags (with or without leading #)
  const qNoHash = q.startsWith('#') ? q.slice(1) : q;
  for (const tag of tx.tags || []) {
    if (tag.toLowerCase().includes(qNoHash)) return true;
  }

  // Match primary category or any split category
  const allocs = txAllocations(tx);
  for (const a of allocs) {
    const cat = state.categories.find((c) => c.id === a.categoryId);
    if (cat && cat.name.toLowerCase().includes(q)) return true;
  }

  const acc = state.accounts.find((a) => a.id === tx.accountId);
  if (acc && acc.name.toLowerCase().includes(q)) return true;
  if (tx.toAccountId) {
    const toAcc = state.accounts.find((a) => a.id === tx.toAccountId);
    if (toAcc && toAcc.name.toLowerCase().includes(q)) return true;
  }
  const plainAmount = centsToInput(tx.amount);
  if (plainAmount.includes(q)) return true;
  const currency = txCurrency(tx, state);
  const formatted = formatMoney(tx.amount, currency).toLowerCase();
  if (formatted.includes(q)) return true;
  return false;
}

// --- Export / Import ---

function csvEscape(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCSV(state) {
  const header = 'Date,Type,Title,Category,Account,To Account,Amount,Currency,Note,Repeat,Tags,Splits';
  const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
  const accMap = new Map(state.accounts.map((a) => [a.id, a]));

  const sorted = [...state.transactions].sort((a, b) => compareISO(b.date, a.date));
  const lines = [header];
  for (const tx of sorted) {
    const acc = accMap.get(tx.accountId);
    const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : null;
    const currency = acc?.currency || state.settings?.currency || 'USD';
    const signedCents = tx.type === 'expense' ? -tx.amount : tx.amount;
    const hasSplits = Array.isArray(tx.splits) && tx.splits.length > 0;
    const categoryCol = hasSplits
      ? 'Split'
      : tx.categoryId
        ? (catMap.get(tx.categoryId) || '')
        : '';
    const splitsCol = hasSplits
      ? tx.splits.map((s) => `${catMap.get(s.categoryId) || 'Other'}:${centsToInput(s.amount)}`).join('; ')
      : '';
    const tagsCol = (tx.tags || []).join(';');

    const row = [
      tx.date,
      tx.type,
      tx.title || '',
      categoryCol,
      acc?.name || '',
      toAcc?.name || '',
      centsToInput(signedCents),
      currency,
      tx.note || '',
      tx.repeat || 'never',
      tagsCol,
      splitsCol,
    ];
    lines.push(row.map(csvEscape).join(','));
  }
  return lines.join('\n');
}

export function defaultCategories() {
  const now = new Date().toISOString();
  return [
    { id: 'cat-exp-food', name: 'Food & Dining', kind: 'expense', emoji: '🍔', color: 'orange', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-groceries', name: 'Groceries', kind: 'expense', emoji: '🛒', color: 'green', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-transport', name: 'Transport', kind: 'expense', emoji: '🚗', color: 'blue', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-shopping', name: 'Shopping', kind: 'expense', emoji: '🛍️', color: 'pink', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-bills', name: 'Bills & Utilities', kind: 'expense', emoji: '💡', color: 'yellow', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-housing', name: 'Housing', kind: 'expense', emoji: '🏠', color: 'brown', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-health', name: 'Health', kind: 'expense', emoji: '💊', color: 'red', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-entertainment', name: 'Entertainment', kind: 'expense', emoji: '🎬', color: 'purple', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-travel', name: 'Travel', kind: 'expense', emoji: '✈️', color: 'teal', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-education', name: 'Education', kind: 'expense', emoji: '📚', color: 'indigo', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-personal', name: 'Personal Care', kind: 'expense', emoji: '🧴', color: 'mint', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-gifts', name: 'Gifts', kind: 'expense', emoji: '🎁', color: 'pink', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-exp-other', name: 'Other', kind: 'expense', emoji: '📦', color: 'gray', builtin: true, isOther: true, updatedAt: now },
    { id: 'cat-inc-salary', name: 'Salary', kind: 'income', emoji: '💼', color: 'green', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-inc-business', name: 'Business', kind: 'income', emoji: '🏪', color: 'blue', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-inc-freelance', name: 'Freelance', kind: 'income', emoji: '💻', color: 'indigo', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-inc-investments', name: 'Investments', kind: 'income', emoji: '📈', color: 'teal', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-inc-gifts', name: 'Gifts', kind: 'income', emoji: '🎁', color: 'pink', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-inc-refunds', name: 'Refunds', kind: 'income', emoji: '↩️', color: 'orange', builtin: true, isOther: false, updatedAt: now },
    { id: 'cat-inc-other', name: 'Other', kind: 'income', emoji: '💰', color: 'gray', builtin: true, isOther: true, updatedAt: now },
  ];
}

export function createDefaultState(currency = guessCurrency()) {
  const now = new Date().toISOString();
  const mainCur = CURRENCIES.includes(currency) ? currency : 'USD';
  return {
    version: 2,
    settings: {
      currency: mainCur,
      theme: 'system',
      onboarded: false,
      budgetStartDay: 1,
      manualRates: {},
    },
    settingsUpdatedAt: now,
    accounts: [
      { id: 'acc-cash', name: 'Cash', type: 'cash', emoji: '💵', color: 'green', currency: mainCur, openingBalance: 0, createdAt: now, updatedAt: now },
      { id: 'acc-bank', name: 'Bank Account', type: 'bank', emoji: '🏦', color: 'blue', currency: mainCur, openingBalance: 0, createdAt: now, updatedAt: now },
    ],
    categories: defaultCategories(),
    transactions: [],
    budgets: [],
    goals: [],
    debts: [],
    loans: [],
    tombstones: {},
  };
}

export function validateBackup(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, error: 'Backup file is not a valid JSON object.', state: null };
  }
  if (!Array.isArray(obj.accounts) || obj.accounts.length === 0) {
    return { ok: false, error: 'Backup must include at least one account.', state: null };
  }
  if (!Array.isArray(obj.categories) || obj.categories.length === 0) {
    return { ok: false, error: 'Backup must include categories.', state: null };
  }
  if (!Array.isArray(obj.transactions)) {
    return { ok: false, error: 'Backup is missing transactions list.', state: null };
  }

  const now = new Date().toISOString();
  const validColor = (c, fb = 'blue') => (IOS_COLORS.includes(c) ? c : fb);
  const validAccTypes = new Set(['cash', 'bank', 'card', 'savings']);

  const rawSettings = obj.settings && typeof obj.settings === 'object' ? obj.settings : {};
  const validThemes = new Set(['system', 'light', 'dark']);
  const mainCurrency = typeof rawSettings.currency === 'string' && CURRENCIES.includes(rawSettings.currency)
    ? rawSettings.currency
    : guessCurrency();

  const manualRates = {};
  if (rawSettings.manualRates && typeof rawSettings.manualRates === 'object' && !Array.isArray(rawSettings.manualRates)) {
    for (const [k, v] of Object.entries(rawSettings.manualRates)) {
      if (CURRENCIES.includes(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
        manualRates[k] = v;
      }
    }
  }

  const settings = {
    currency: mainCurrency,
    theme: validThemes.has(rawSettings.theme) ? rawSettings.theme : 'system',
    onboarded: true,
    budgetStartDay: clampStartDay(rawSettings.budgetStartDay ?? 1),
    manualRates,
  };

  const accounts = [];
  const accIds = new Set();
  for (const a of obj.accounts) {
    if (!a || typeof a !== 'object' || typeof a.id !== 'string' || !a.id.trim() || typeof a.name !== 'string' || !a.name.trim()) {
      return { ok: false, error: 'Backup contains an invalid account entry.', state: null };
    }
    if (accIds.has(a.id)) continue;
    accIds.add(a.id);
    accounts.push({
      id: a.id,
      name: a.name.trim(),
      type: validAccTypes.has(a.type) ? a.type : 'bank',
      emoji: typeof a.emoji === 'string' && a.emoji.trim() ? a.emoji.trim() : '🏦',
      color: validColor(a.color, 'blue'),
      currency: CURRENCIES.includes(a.currency) ? a.currency : mainCurrency,
      openingBalance: Number.isInteger(a.openingBalance) ? a.openingBalance : 0,
      createdAt: typeof a.createdAt === 'string' ? a.createdAt : now,
      updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : (typeof a.createdAt === 'string' ? a.createdAt : now),
    });
  }
  if (accounts.length === 0) {
    return { ok: false, error: 'Backup must include at least one valid account.', state: null };
  }

  const categories = [];
  const catIds = new Set();
  const catMap = new Map();
  for (const c of obj.categories) {
    if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !c.id.trim() || typeof c.name !== 'string' || !c.name.trim()) {
      return { ok: false, error: 'Backup contains an invalid category entry.', state: null };
    }
    if (c.kind !== 'expense' && c.kind !== 'income') {
      return { ok: false, error: 'Category kind must be expense or income.', state: null };
    }
    if (catIds.has(c.id)) continue;
    catIds.add(c.id);
    const norm = {
      id: c.id,
      name: c.name.trim(),
      kind: c.kind,
      emoji: typeof c.emoji === 'string' && c.emoji.trim() ? c.emoji.trim() : '📦',
      color: validColor(c.color, 'gray'),
      builtin: Boolean(c.builtin),
      isOther: Boolean(c.isOther),
      updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : now,
    };
    categories.push(norm);
    catMap.set(norm.id, norm);
  }
  if (!categories.some((c) => c.kind === 'expense' && c.isOther)) {
    const o = { id: 'cat-exp-other', name: 'Other', kind: 'expense', emoji: '📦', color: 'gray', builtin: true, isOther: true, updatedAt: now };
    categories.push(o);
    catIds.add(o.id);
    catMap.set(o.id, o);
  }
  if (!categories.some((c) => c.kind === 'income' && c.isOther)) {
    const o = { id: 'cat-inc-other', name: 'Other', kind: 'income', emoji: '💰', color: 'gray', builtin: true, isOther: true, updatedAt: now };
    categories.push(o);
    catIds.add(o.id);
    catMap.set(o.id, o);
  }

  const validTypes = new Set(['expense', 'income', 'transfer']);
  const validRepeats = new Set(['never', 'weekly', 'monthly', 'yearly']);
  const transactions = [];
  for (const t of obj.transactions) {
    if (!t || typeof t !== 'object') {
      return { ok: false, error: 'Backup contains a malformed transaction.', state: null };
    }
    if (!validTypes.has(t.type) || !Number.isInteger(t.amount) || t.amount <= 0 || t.amount > MAX_CENTS) {
      return { ok: false, error: 'Backup contains a transaction with an invalid type or amount.', state: null };
    }
    if (!isValidISO(t.date)) {
      return { ok: false, error: 'Backup contains a transaction with an invalid date.', state: null };
    }
    if (!accIds.has(t.accountId)) {
      return { ok: false, error: 'Backup contains a transaction referencing a missing account.', state: null };
    }
    if (t.type === 'transfer' && (!accIds.has(t.toAccountId) || t.toAccountId === t.accountId)) {
      return { ok: false, error: 'Backup contains an invalid transfer transaction.', state: null };
    }

    // Validate splits if present
    let splits = null;
    if (t.type !== 'transfer' && Array.isArray(t.splits) && t.splits.length >= 2) {
      const cleanedSplits = [];
      let sum = 0;
      let validSplits = true;
      for (const s of t.splits) {
        const cat = s && catMap.get(s.categoryId);
        if (!cat || cat.kind !== t.type || !Number.isInteger(s.amount) || s.amount <= 0) {
          validSplits = false;
          break;
        }
        cleanedSplits.push({ categoryId: s.categoryId, amount: s.amount });
        sum += s.amount;
      }
      if (validSplits && sum === t.amount) {
        splits = cleanedSplits;
      }
    }

    let categoryId = t.type === 'transfer' ? null : (splits ? splits[0].categoryId : t.categoryId);
    if (t.type !== 'transfer' && !catIds.has(categoryId)) {
      const other = categories.find((c) => c.kind === t.type && c.isOther);
      categoryId = other.id;
    }

    const tags = Array.isArray(t.tags)
      ? parseTags(t.tags.filter((x) => typeof x === 'string').join(' '))
      : [];

    const repeat = validRepeats.has(t.repeat) ? t.repeat : 'never';
    const toAmount = t.type === 'transfer' && Number.isInteger(t.toAmount) && t.toAmount > 0 && t.toAmount <= MAX_CENTS
      ? t.toAmount
      : null;

    transactions.push({
      id: typeof t.id === 'string' && t.id ? t.id : generateId(),
      type: t.type,
      amount: t.amount,
      categoryId,
      accountId: t.accountId,
      toAccountId: t.type === 'transfer' ? t.toAccountId : null,
      toAmount,
      date: t.date,
      title: typeof t.title === 'string' ? t.title : '',
      note: typeof t.note === 'string' ? t.note : '',
      tags,
      splits,
      repeat,
      autoPost: t.autoPost === false ? false : true,
      anchorDay: Number.isInteger(t.anchorDay) ? t.anchorDay : (repeat !== 'never' ? parseISO(t.date).d : null),
      nextDate: typeof t.nextDate === 'string' && isValidISO(t.nextDate) ? t.nextDate : null,
      seriesId: typeof t.seriesId === 'string' ? t.seriesId : null,
      createdAt: typeof t.createdAt === 'string' ? t.createdAt : now,
      updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : now,
    });
  }

  const budgets = [];
  if (Array.isArray(obj.budgets)) {
    const seenBudgetCats = new Set();
    for (const b of obj.budgets) {
      if (!b || typeof b !== 'object' || !Number.isInteger(b.amount) || b.amount <= 0 || b.amount > MAX_CENTS) {
        continue;
      }
      const cid = b.categoryId === null || b.categoryId === undefined ? null : b.categoryId;
      if (cid !== null && !catIds.has(cid)) continue;
      const key = cid ?? '__overall__';
      if (seenBudgetCats.has(key)) continue;
      seenBudgetCats.add(key);
      budgets.push({
        id: typeof b.id === 'string' && b.id ? b.id : generateId(),
        categoryId: cid,
        amount: b.amount,
        updatedAt: typeof b.updatedAt === 'string' ? b.updatedAt : now,
      });
    }
  }

  // Goals (drop malformed entries)
  const goals = [];
  if (Array.isArray(obj.goals)) {
    for (const g of obj.goals) {
      if (!g || typeof g !== 'object' || typeof g.name !== 'string' || !g.name.trim()) continue;
      if (!Number.isInteger(g.target) || g.target <= 0 || g.target > MAX_CENTS) continue;
      const contributions = [];
      if (Array.isArray(g.contributions)) {
        for (const c of g.contributions) {
          if (!c || typeof c !== 'object' || !isValidISO(c.date)) continue;
          if (!Number.isInteger(c.amount) || c.amount === 0 || Math.abs(c.amount) > MAX_CENTS) continue;
          contributions.push({
            id: typeof c.id === 'string' && c.id ? c.id : generateId(),
            date: c.date,
            amount: c.amount,
            note: typeof c.note === 'string' ? c.note : '',
          });
        }
      }
      goals.push({
        id: typeof g.id === 'string' && g.id ? g.id : generateId(),
        name: g.name.trim(),
        emoji: typeof g.emoji === 'string' && g.emoji.trim() ? g.emoji.trim() : '🎯',
        color: validColor(g.color, 'blue'),
        target: g.target,
        deadline: typeof g.deadline === 'string' && isValidISO(g.deadline) ? g.deadline : null,
        contributions,
        createdAt: typeof g.createdAt === 'string' ? g.createdAt : now,
        updatedAt: typeof g.updatedAt === 'string' ? g.updatedAt : now,
      });
    }
  }

  // Debts (drop malformed entries)
  const debts = [];
  if (Array.isArray(obj.debts)) {
    for (const d of obj.debts) {
      if (!d || typeof d !== 'object' || typeof d.person !== 'string' || !d.person.trim()) continue;
      if (d.direction !== 'lent' && d.direction !== 'borrowed') continue;
      const entries = [];
      if (Array.isArray(d.entries)) {
        for (const e of d.entries) {
          if (!e || typeof e !== 'object' || !isValidISO(e.date)) continue;
          if (e.type !== 'principal' && e.type !== 'repayment') continue;
          if (!Number.isInteger(e.amount) || e.amount <= 0 || e.amount > MAX_CENTS) continue;
          entries.push({
            id: typeof e.id === 'string' && e.id ? e.id : generateId(),
            type: e.type,
            amount: e.amount,
            date: e.date,
            accountId: typeof e.accountId === 'string' && accIds.has(e.accountId) ? e.accountId : null,
            note: typeof e.note === 'string' ? e.note : '',
          });
        }
      }
      if (entries.length === 0) continue;
      debts.push({
        id: typeof d.id === 'string' && d.id ? d.id : generateId(),
        person: d.person.trim(),
        direction: d.direction,
        currency: CURRENCIES.includes(d.currency) ? d.currency : mainCurrency,
        note: typeof d.note === 'string' ? d.note : '',
        dueDate: typeof d.dueDate === 'string' && isValidISO(d.dueDate) ? d.dueDate : null,
        entries,
        createdAt: typeof d.createdAt === 'string' ? d.createdAt : now,
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : now,
      });
    }
  }

  // Loans (drop malformed entries)
  const loans = [];
  if (Array.isArray(obj.loans)) {
    for (const l of obj.loans) {
      if (!l || typeof l !== 'object' || typeof l.name !== 'string' || !l.name.trim()) continue;
      if (!Number.isInteger(l.principal) || l.principal <= 0 || l.principal > MAX_CENTS) continue;
      if (!Number.isInteger(l.emi) || l.emi <= 0 || l.emi > MAX_CENTS) continue;
      const apr = typeof l.apr === 'number' && Number.isFinite(l.apr) && l.apr >= 0 ? l.apr : 0;
      const termMonths = Number.isInteger(l.termMonths) && l.termMonths >= 1 && l.termMonths <= 600 ? l.termMonths : 12;
      const payments = [];
      if (Array.isArray(l.payments)) {
        for (const p of l.payments) {
          if (!p || typeof p !== 'object' || !isValidISO(p.date)) continue;
          if (!Number.isInteger(p.amount) || p.amount <= 0 || p.amount > MAX_CENTS) continue;
          if (!Number.isInteger(p.principalPaid) || p.principalPaid < 0) continue;
          if (!Number.isInteger(p.interestPaid) || p.interestPaid < 0) continue;
          payments.push({
            id: typeof p.id === 'string' && p.id ? p.id : generateId(),
            type: p.type === 'prepayment' ? 'prepayment' : 'installment',
            date: p.date,
            amount: p.amount,
            principalPaid: p.principalPaid,
            interestPaid: p.interestPaid,
            txId: typeof p.txId === 'string' ? p.txId : null,
            note: typeof p.note === 'string' ? p.note : '',
          });
        }
      }
      loans.push({
        id: typeof l.id === 'string' && l.id ? l.id : generateId(),
        name: l.name.trim(),
        lender: typeof l.lender === 'string' ? l.lender.trim() : '',
        emoji: typeof l.emoji === 'string' && l.emoji.trim() ? l.emoji.trim() : '🏛️',
        color: validColor(l.color, 'indigo'),
        currency: CURRENCIES.includes(l.currency) ? l.currency : mainCurrency,
        principal: l.principal,
        apr,
        termMonths,
        emi: l.emi,
        startDate: typeof l.startDate === 'string' && isValidISO(l.startDate) ? l.startDate : todayISO(),
        dueDay: clampStartDay(l.dueDay ?? 1),
        nextDueDate: typeof l.nextDueDate === 'string' && isValidISO(l.nextDueDate) ? l.nextDueDate : null,
        accountId: typeof l.accountId === 'string' && accIds.has(l.accountId) ? l.accountId : null,
        categoryId: typeof l.categoryId === 'string' && catIds.has(l.categoryId) ? l.categoryId : 'cat-exp-bills',
        note: typeof l.note === 'string' ? l.note : '',
        payments,
        createdAt: typeof l.createdAt === 'string' ? l.createdAt : now,
        updatedAt: typeof l.updatedAt === 'string' ? l.updatedAt : now,
      });
    }
  }

  const tombstones = {};
  if (obj.tombstones && typeof obj.tombstones === 'object' && !Array.isArray(obj.tombstones)) {
    for (const [k, v] of Object.entries(obj.tombstones)) {
      if (typeof k === 'string' && k && typeof v === 'string' && v) {
        tombstones[k] = v;
      }
    }
  }
  const settingsUpdatedAt = typeof obj.settingsUpdatedAt === 'string' ? obj.settingsUpdatedAt : '';

  return {
    ok: true,
    error: null,
    state: {
      version: 2,
      settings,
      settingsUpdatedAt,
      accounts,
      categories,
      transactions,
      budgets,
      goals,
      debts,
      loans,
      tombstones,
    },
  };
}

export function isEmptyLedger(state) {
  if (!state) return true;
  if ((state.transactions || []).length > 0) return false;
  if ((state.budgets || []).length > 0) return false;
  if ((state.goals || []).length > 0) return false;
  if ((state.debts || []).length > 0) return false;
  if ((state.loans || []).length > 0) return false;
  if ((state.accounts || []).some((a) => (a.openingBalance || 0) !== 0)) return false;
  return true;
}

export function mergeStates(localState, remoteState, nowMs = Date.now()) {
  if (!remoteState) return localState;
  if (!localState) return remoteState;

  if (isEmptyLedger(localState) && !isEmptyLedger(remoteState)) {
    return {
      ...remoteState,
      settings: { ...remoteState.settings, onboarded: true },
      tombstones: { ...(remoteState.tombstones || {}) },
    };
  }

  // Merge tombstones (keep latest ISO timestamp per id, prune entries > 90 days old)
  const cutoffMs = nowMs - 90 * 86_400_000;
  const tombstones = {};
  for (const src of [localState.tombstones || {}, remoteState.tombstones || {}]) {
    for (const [id, ts] of Object.entries(src)) {
      if (typeof ts !== 'string' || !ts) continue;
      const parsed = Date.parse(ts);
      if (Number.isFinite(parsed) && parsed < cutoffMs) continue;
      if (!tombstones[id] || ts > tombstones[id]) {
        tombstones[id] = ts;
      }
    }
  }

  const mergeCollection = (localArr = [], remoteArr = []) => {
    const map = new Map();
    const consider = (item, isRemote) => {
      if (!item || !item.id) return;
      const itemTs = item.updatedAt || item.createdAt || '';
      const tombTs = tombstones[item.id];
      if (tombTs && tombTs >= itemTs) return;

      const existing = map.get(item.id);
      if (!existing) {
        map.set(item.id, item);
        return;
      }
      const exTs = existing.updatedAt || existing.createdAt || '';
      if (itemTs > exTs || (itemTs === exTs && isRemote)) {
        map.set(item.id, item);
      }
    };

    for (const item of localArr) consider(item, false);
    for (const item of remoteArr) consider(item, true);
    return Array.from(map.values());
  };

  let accounts = mergeCollection(localState.accounts, remoteState.accounts);
  if (accounts.length === 0) {
    accounts = localState.accounts?.length ? [...localState.accounts] : [...(remoteState.accounts || [])];
  }

  let categories = mergeCollection(localState.categories, remoteState.categories);
  if (!categories.some((c) => c.kind === 'expense' && c.isOther)) {
    const fb = defaultCategories().find((c) => c.kind === 'expense' && c.isOther);
    if (fb) categories.push(fb);
  }
  if (!categories.some((c) => c.kind === 'income' && c.isOther)) {
    const fb = defaultCategories().find((c) => c.kind === 'income' && c.isOther);
    if (fb) categories.push(fb);
  }

  const transactions = mergeCollection(localState.transactions, remoteState.transactions);
  const budgets = mergeCollection(localState.budgets, remoteState.budgets);
  const goals = mergeCollection(localState.goals, remoteState.goals);
  const debts = mergeCollection(localState.debts, remoteState.debts);
  const loans = mergeCollection(localState.loans, remoteState.loans);

  const lSetTs = localState.settingsUpdatedAt || '';
  const rSetTs = remoteState.settingsUpdatedAt || '';
  const useRemoteSettings = rSetTs >= lSetTs;
  const chosenSettings = useRemoteSettings ? remoteState.settings : localState.settings;
  const settingsUpdatedAt = useRemoteSettings ? rSetTs : lSetTs;

  return {
    version: 2,
    settings: {
      ...chosenSettings,
      onboarded: Boolean(localState.settings?.onboarded || remoteState.settings?.onboarded),
    },
    settingsUpdatedAt,
    accounts,
    categories,
    transactions,
    budgets,
    goals,
    debts,
    loans,
    tombstones,
  };
}

export function migrate(raw) {
  if (!raw || typeof raw !== 'object') {
    return createDefaultState();
  }
  const validated = validateBackup(raw);
  if (validated.ok) {
    validated.state.settings.onboarded = Boolean(raw.settings?.onboarded);
    return validated.state;
  }
  return createDefaultState();
}

export function createSampleData(baseState, today = todayISO()) {
  const currency = baseState?.settings?.currency || guessCurrency();
  const theme = baseState?.settings?.theme || 'system';
  const fresh = createDefaultState(currency);
  fresh.settings.theme = theme;
  fresh.settings.onboarded = true;

  const now = new Date().toISOString();
  fresh.accounts = [
    { id: 'acc-bank', name: 'Bank Account', type: 'bank', emoji: '🏦', color: 'blue', currency, openingBalance: 420000, createdAt: now, updatedAt: now },
    { id: 'acc-cash', name: 'Cash', type: 'cash', emoji: '💵', color: 'green', currency, openingBalance: 35000, createdAt: now, updatedAt: now },
    { id: 'acc-savings', name: 'Savings', type: 'savings', emoji: '🪙', color: 'teal', currency, openingBalance: 850000, createdAt: now, updatedAt: now },
    { id: 'acc-usd', name: 'USD Card', type: 'card', emoji: '💳', color: 'indigo', currency: 'USD', openingBalance: 65000, createdAt: now, updatedAt: now },
  ];

  const txs = [];
  const pushTx = (tx) => {
    txs.push({
      id: generateId(),
      toAccountId: null,
      toAmount: null,
      note: '',
      tags: [],
      splits: null,
      repeat: 'never',
      autoPost: true,
      anchorDay: null,
      nextDate: null,
      seriesId: null,
      createdAt: now,
      updatedAt: now,
      ...tx,
    });
  };

  const curMonth = monthKey(today);
  const { d: todayDay } = parseISO(today);

  const dateInMonth = (mKey, day) => {
    const maxD = daysInMonth(mKey);
    const clamped = Math.min(day, maxD);
    const candidate = `${mKey}-${String(clamped).padStart(2, '0')}`;
    if (mKey === curMonth && compareISO(candidate, today) > 0) {
      return today;
    }
    return candidate;
  };

  const salaryStartKey = shiftMonth(curMonth, -2);
  const salaryStartDate = `${salaryStartKey}-01`;
  pushTx({
    type: 'income',
    amount: 520000,
    categoryId: 'cat-inc-salary',
    accountId: 'acc-bank',
    date: salaryStartDate,
    title: 'Monthly Salary',
    note: 'Direct deposit',
    repeat: 'monthly',
    autoPost: true,
    anchorDay: 1,
    nextDate: nextOccurrence(salaryStartDate, 'monthly', 1),
  });

  const rentStartDate = `${salaryStartKey}-03`;
  pushTx({
    type: 'expense',
    amount: 165000,
    categoryId: 'cat-exp-housing',
    accountId: 'acc-bank',
    date: rentStartDate,
    title: 'Apartment Rent',
    note: 'Monthly lease',
    repeat: 'monthly',
    autoPost: true,
    anchorDay: 3,
    nextDate: nextOccurrence(rentStartDate, 'monthly', 3),
  });

  const upcomingDay = Math.min(28, (todayDay % 25) + 3);
  const netStartDate = `${salaryStartKey}-${String(upcomingDay).padStart(2, '0')}`;
  pushTx({
    type: 'expense',
    amount: 6500,
    categoryId: 'cat-exp-bills',
    accountId: 'acc-bank',
    date: netStartDate,
    title: 'Fiber Internet',
    note: 'Auto-pay',
    repeat: 'monthly',
    autoPost: true,
    anchorDay: upcomingDay,
    nextDate: nextOccurrence(netStartDate, 'monthly', upcomingDay),
  });

  // Manual bill due within next 5 days
  const phoneNext = addDays(today, 3);
  const phoneStart = addMonthsClamped(phoneNext, -1, parseISO(phoneNext).d);
  pushTx({
    type: 'expense',
    amount: 4500,
    categoryId: 'cat-exp-bills',
    accountId: 'acc-bank',
    date: phoneStart,
    title: 'Phone Bill',
    note: 'Mobile postpaid plan',
    repeat: 'monthly',
    autoPost: false,
    anchorDay: parseISO(phoneNext).d,
    nextDate: phoneNext,
  });

  // Manual bill overdue by 3 days
  const overdueNext = addDays(today, -3);
  const overdueStart = addMonthsClamped(overdueNext, -1, parseISO(overdueNext).d);
  pushTx({
    type: 'expense',
    amount: 1999,
    categoryId: 'cat-exp-bills',
    accountId: 'acc-usd',
    date: overdueStart,
    title: 'Cloud Storage Plan',
    note: 'Manual renewal',
    tags: ['work'],
    repeat: 'monthly',
    autoPost: false,
    anchorDay: parseISO(overdueNext).d,
    nextDate: overdueNext,
  });

  const months = [shiftMonth(curMonth, -2), shiftMonth(curMonth, -1), curMonth];
  const templates = [
    { type: 'expense', cat: 'cat-exp-groceries', acc: 'acc-bank', title: 'Fresh Market', amounts: [8450, 9620, 7890], day: 2, tags: [] },
    { type: 'expense', cat: 'cat-exp-food', acc: 'acc-cash', title: 'Coffee & Pastry', amounts: [1450, 1280, 1520], day: 4, tags: ['work'] },
    { type: 'expense', cat: 'cat-exp-transport', acc: 'acc-cash', title: 'Fuel & Transit', amounts: [5200, 4850, 5600], day: 5, tags: [] },
    { type: 'expense', cat: 'cat-exp-bills', acc: 'acc-bank', title: 'Electricity Bill', amounts: [12400, 11800, 13100], day: 6, tags: [] },
    { type: 'expense', cat: 'cat-exp-food', acc: 'acc-bank', title: 'Dinner with Friends', amounts: [6400, 7250, 5800], day: 8, tags: [] },
    { type: 'expense', cat: 'cat-exp-groceries', acc: 'acc-bank', title: 'Supermarket Run', amounts: [11200, 10540, 12180], day: 10, tags: [] },
    { type: 'expense', cat: 'cat-exp-entertainment', acc: 'acc-bank', title: 'Streaming & Cinema', amounts: [3200, 2900, 3650], day: 11, tags: [] },
    { type: 'expense', cat: 'cat-exp-health', acc: 'acc-bank', title: 'Pharmacy', amounts: [2850, 4100, 1950], day: 13, tags: [] },
    { type: 'expense', cat: 'cat-exp-shopping', acc: 'acc-bank', title: 'Apparel & Essentials', amounts: [14800, 8900, 11200], day: 15, tags: [] },
    { type: 'income', cat: 'cat-inc-freelance', acc: 'acc-bank', title: 'Design Consulting', amounts: [85000, 62000, 74000], day: 16, tags: ['work'] },
    { type: 'transfer', cat: null, acc: 'acc-bank', toAcc: 'acc-savings', title: 'Monthly Savings', amounts: [60000, 60000, 60000], day: 17, tags: [] },
    { type: 'expense', cat: 'cat-exp-groceries', acc: 'acc-cash', title: 'Local Bakery & Produce', amounts: [4320, 5190, 4780], day: 19, tags: [] },
    { type: 'expense', cat: 'cat-exp-personal', acc: 'acc-cash', title: 'Haircut & Care', amounts: [3500, 3200, 3800], day: 21, tags: [] },
    { type: 'expense', cat: 'cat-exp-food', acc: 'acc-cash', title: 'Lunch Takeaway', amounts: [2150, 1980, 2400], day: 23, tags: ['work'] },
    { type: 'expense', cat: 'cat-exp-transport', acc: 'acc-bank', title: 'Ride Share', amounts: [2750, 3100, 2250], day: 25, tags: ['trip'] },
  ];

  months.forEach((mKey, idx) => {
    for (const tpl of templates) {
      if (mKey === curMonth && tpl.day > todayDay && tpl.day > 12) continue;
      const dt = dateInMonth(mKey, tpl.day);
      if (compareISO(dt, today) > 0) continue;
      pushTx({
        type: tpl.type,
        amount: tpl.amounts[idx],
        categoryId: tpl.cat,
        accountId: tpl.acc,
        toAccountId: tpl.toAcc || null,
        date: dt,
        title: tpl.title,
        tags: tpl.tags,
      });
    }
  });

  // USD Card expenses
  pushTx({
    type: 'expense',
    amount: 1499,
    categoryId: 'cat-exp-entertainment',
    accountId: 'acc-usd',
    date: addDays(today, -2),
    title: 'Apple One Subscription',
    tags: [],
  });
  pushTx({
    type: 'expense',
    amount: 4900,
    categoryId: 'cat-exp-education',
    accountId: 'acc-usd',
    date: addDays(today, -6),
    title: 'Online Course',
    tags: ['work'],
  });
  pushTx({
    type: 'expense',
    amount: 8500,
    categoryId: 'cat-exp-travel',
    accountId: 'acc-usd',
    date: addDays(today, -14),
    title: 'Airport Lounge & Booking',
    tags: ['trip'],
  });

  // Split transaction (Groceries + Shopping)
  pushTx({
    type: 'expense',
    amount: 9500,
    categoryId: 'cat-exp-groceries',
    accountId: 'acc-bank',
    date: addDays(today, -1),
    title: 'Department Store Run',
    tags: [],
    splits: [
      { categoryId: 'cat-exp-groceries', amount: 6000 },
      { categoryId: 'cat-exp-shopping', amount: 3500 },
    ],
  });

  // Recent today tx
  pushTx({
    type: 'expense',
    amount: 1850,
    categoryId: 'cat-exp-food',
    accountId: 'acc-cash',
    date: today,
    title: 'Morning Espresso',
    tags: ['work'],
  });

  const materialized = materializeRecurring(txs, today);
  fresh.transactions = materialized.transactions;

  fresh.budgets = [
    { id: generateId(), categoryId: null, amount: 350000, updatedAt: now },
    { id: generateId(), categoryId: 'cat-exp-groceries', amount: 45000, updatedAt: now },
    { id: generateId(), categoryId: 'cat-exp-food', amount: 25000, updatedAt: now },
    { id: generateId(), categoryId: 'cat-exp-shopping', amount: 20000, updatedAt: now },
    { id: generateId(), categoryId: 'cat-exp-transport', amount: 15000, updatedAt: now },
  ];

  fresh.goals = [
    {
      id: generateId(),
      name: 'Emergency Fund',
      emoji: '🛡️',
      color: 'green',
      target: 1500000,
      deadline: addMonthsClamped(today, 10, parseISO(today).d),
      contributions: [
        { id: generateId(), date: addDays(today, -45), amount: 500000, note: 'Initial deposit' },
        { id: generateId(), date: addDays(today, -15), amount: 250000, note: 'Monthly transfer' },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId(),
      name: 'New Laptop',
      emoji: '💻',
      color: 'blue',
      target: 320000,
      deadline: null,
      contributions: [
        { id: generateId(), date: addDays(today, -20), amount: 120000, note: 'Freelance bonus' },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  fresh.debts = [
    {
      id: generateId(),
      person: 'Ali',
      direction: 'lent',
      currency,
      note: 'Dinner & tickets split',
      dueDate: addDays(today, 14),
      entries: [
        { id: generateId(), type: 'principal', amount: 50000, date: addDays(today, -18), accountId: 'acc-bank', note: 'Paid upfront' },
        { id: generateId(), type: 'repayment', amount: 20000, date: addDays(today, -5), accountId: 'acc-cash', note: 'First transfer' },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId(),
      person: 'Sara',
      direction: 'borrowed',
      currency,
      note: 'Shared hotel booking',
      dueDate: addDays(today, 20),
      entries: [
        { id: generateId(), type: 'principal', amount: 35000, date: addDays(today, -9), accountId: null, note: 'Weekend trip' },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  // Sample Bank Loan: Car Loan (MVR 150,000, 9.5% APR, 60 months, 2 recorded installments, next due in 4 days)
  const carPrincipal = 15000000;
  const carApr = 9.5;
  const carTerm = 60;
  const carEmi = computeMonthlyEMI(carPrincipal, carApr, carTerm);
  const carNextDue = addDays(today, 4);
  const carDueDay = clampStartDay(parseISO(carNextDue).d);
  const p1Date = addMonthsClamped(carNextDue, -2, carDueDay);
  const p2Date = addMonthsClamped(carNextDue, -1, carDueDay);
  const p1Split = splitInstallment(carPrincipal, carApr, carEmi);
  const p2Split = splitInstallment(carPrincipal - p1Split.principalPaid, carApr, carEmi);

  fresh.loans = [
    {
      id: generateId(),
      name: 'Car Loan',
      lender: 'Bank of Maldives',
      emoji: '🚗',
      color: 'indigo',
      currency,
      principal: carPrincipal,
      apr: carApr,
      termMonths: carTerm,
      emi: carEmi,
      startDate: p1Date,
      dueDay: carDueDay,
      nextDueDate: carNextDue,
      accountId: 'acc-bank',
      categoryId: 'cat-exp-bills',
      note: 'Auto financing',
      payments: [
        {
          id: generateId(),
          type: 'installment',
          date: p1Date,
          amount: p1Split.total,
          principalPaid: p1Split.principalPaid,
          interestPaid: p1Split.interestPaid,
          txId: null,
          note: 'Installment #1',
        },
        {
          id: generateId(),
          type: 'installment',
          date: p2Date,
          amount: p2Split.total,
          principalPaid: p2Split.principalPaid,
          interestPaid: p2Split.interestPaid,
          txId: null,
          note: 'Installment #2',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  return fresh;
}
