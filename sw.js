const CACHE_NAME = 'laari-v10';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css?v=10',
  './js/app.js?v=10',
  './js/model.js?v=10',
  './js/store.js?v=10',
  './js/firebase.js?v=10',
  './js/sync.js?v=10',
  './js/rates.js?v=10',
  './js/lock.js?v=10',
  './js/keypad.js?v=10',
  './js/calendar.js?v=10',
  './js/icons.js?v=10',
  './js/charts.js?v=10',
  './js/ui.js?v=10',
  './js/screens/onboarding.js?v=10',
  './js/screens/summary.js?v=10',
  './js/screens/activity.js?v=10',
  './js/screens/budgets.js?v=10',
  './js/screens/plan.js?v=10',
  './js/screens/reports.js?v=10',
  './js/screens/settings.js?v=10',
  './js/sheets/transaction.js?v=10',
  './js/sheets/budget.js?v=10',
  './js/sheets/account.js?v=10',
  './js/sheets/category.js?v=10',
  './js/sheets/currency.js?v=10',
  './js/sheets/goal.js?v=10',
  './js/sheets/debt.js?v=10',
  './js/sheets/loan.js?v=10',
  './js/sheets/rate.js?v=10',
  './js/sheets/auth.js?v=10',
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
