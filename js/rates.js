import { setRatesCache } from './store.js?v=12';
import { showToast } from './ui.js?v=12';

const RATES_KEY = 'ledger.rates';
const RATES_URL = 'https://open.er-api.com/v6/latest/USD';
const STALE_MS = 12 * 60 * 60 * 1000; // 12 hours

export function loadCachedRates() {
  try {
    const raw = localStorage.getItem(RATES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.usdRates && typeof parsed.usdRates === 'object') {
      setRatesCache(parsed, false);
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function refreshRates({ force = false } = {}) {
  const existing = loadCachedRates();
  if (!force && existing && existing.fetchedAt) {
    const age = Date.now() - Date.parse(existing.fetchedAt);
    if (Number.isFinite(age) && age < STALE_MS) {
      return { ok: true, cached: true };
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (force) showToast('Offline — using saved rates');
    return { ok: false, offline: true };
  }

  try {
    const res = await fetch(RATES_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || data.result !== 'success' || !data.rates || typeof data.rates !== 'object') {
      throw new Error('Unexpected rates payload');
    }
    const cache = {
      usdRates: data.rates,
      fetchedAt: new Date().toISOString(),
      providerUpdatedUtc: data.time_last_update_utc || null,
    };
    try {
      localStorage.setItem(RATES_KEY, JSON.stringify(cache));
    } catch {
      // ignore storage quota errors for cache
    }
    setRatesCache(cache, true);
    if (force) showToast('Exchange rates updated');
    return { ok: true, cached: false };
  } catch {
    if (force) showToast('Could not update rates right now');
    return { ok: false };
  }
}
