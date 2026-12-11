/* sw.js — offline app shell */
var CACHE = 'alburg-v1';
var ASSETS = ['./', '59-app.css', '60-app2.css', '61-core.js', '62-db.js', '65-ui.js', '63-seed.js', '64-seed2.js',
  '66-app-core.js','68-v-auth.js', '69-v-patients.js', '70-v-patient-file.js', '71-v-appointments.js', '72-v-invoices.js', '73-v-invoice-edit.js',
  '74-v-money.js', '75-v-services.js', '76-v-admin.js', '77-v-reports.js', '78-v-monthly.js', '67-app.js',
  '83-nsa-arabic.woff2', '84-nsa-latin.woff2', '81-emblem.png', '82-logo.png', '80-manifest.webmanifest'];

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
