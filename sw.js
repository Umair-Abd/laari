const CACHE_NAME = 'laari-v12';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css?v=12',
  './js/app.js?v=12',
  './js/model.js?v=12',
  './js/store.js?v=12',
  './js/firebase.js?v=12',
  './js/sync.js?v=12',
  './js/rates.js?v=12',
  './js/lock.js?v=12',
  './js/keypad.js?v=12',
  './js/calendar.js?v=12',
  './js/icons.js?v=12',
  './js/charts.js?v=12',
  './js/ui.js?v=12',
  './js/screens/onboarding.js?v=12',
  './js/screens/summary.js?v=12',
  './js/screens/activity.js?v=12',
  './js/screens/budgets.js?v=12',
  './js/screens/plan.js?v=12',
  './js/screens/reports.js?v=12',
  './js/screens/settings.js?v=12',
  './js/sheets/transaction.js?v=12',
  './js/sheets/budget.js?v=12',
  './js/sheets/account.js?v=12',
  './js/sheets/category.js?v=12',
  './js/sheets/currency.js?v=12',
  './js/sheets/goal.js?v=12',
  './js/sheets/debt.js?v=12',
  './js/sheets/loan.js?v=12',
  './js/sheets/rate.js?v=12',
  './js/sheets/auth.js?v=12',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with no-cache validation so Safari never serves mixed stale ES modules.
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic' && !res.redirected) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        // iOS WebKit rejects redirected responses returned from a Service Worker on navigation.
        if (res && res.redirected && req.mode === 'navigate') {
          return new Response(res.body, {
            status: res.status,
            statusText: res.statusText,
            headers: res.headers,
          });
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
