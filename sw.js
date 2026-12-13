const CACHE_NAME = 'ledger-v4';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/model.js',
  './js/store.js',
  './js/rates.js',
  './js/lock.js',
  './js/keypad.js',
  './js/calendar.js',
  './js/icons.js',
  './js/charts.js',
  './js/ui.js',
  './js/screens/onboarding.js',
  './js/screens/summary.js',
  './js/screens/activity.js',
  './js/screens/budgets.js',
  './js/screens/plan.js',
  './js/screens/reports.js',
  './js/screens/settings.js',
  './js/sheets/transaction.js',
  './js/sheets/budget.js',
  './js/sheets/account.js',
  './js/sheets/category.js',
  './js/sheets/currency.js',
  './js/sheets/goal.js',
  './js/sheets/debt.js',
  './js/sheets/loan.js',
  './js/sheets/rate.js',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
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

  // Network-first, falling back to cache so development stays fresh while offline works reliably.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
