/* sw.js — offline app shell */
var CACHE = 'alburg-v1';
var ASSETS = ['./', '114-app.css', '115-app2.css', '116-core.js', '117-db.js', '120-ui.js', '118-seed.js', '119-seed2.js',
  '121-app-core.js','123-v-auth.js', '124-v-patients.js', '125-v-patient-file.js', '126-v-appointments.js', '127-v-invoices.js', '128-v-invoice-edit.js',
  '129-v-money.js', '130-v-services.js', '131-v-admin.js', '132-v-reports.js', '133-v-monthly.js', '122-app.js',
  '137-nsa-arabic.woff2', '138-nsa-latin.woff2', '135-emblem.png', '136-logo.png', '134-manifest.webmanifest'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(ASSETS.map(function (a) { return new Request(a, { cache: 'reload' }); })).catch(function () {});
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match('./');
      });
    })
  );
});
