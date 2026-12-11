/* sw.js — offline app shell */
var CACHE = 'alburg-v1';
var ASSETS = ['./', '87-app.css', '88-app2.css', '89-core.js', '90-db.js', '93-ui.js', '91-seed.js', '92-seed2.js',
  '94-app-core.js','96-v-auth.js', '97-v-patients.js', '98-v-patient-file.js', '99-v-appointments.js', '100-v-invoices.js', '101-v-invoice-edit.js',
  '102-v-money.js', '103-v-services.js', '104-v-admin.js', '105-v-reports.js', '106-v-monthly.js', '95-app.js',
  '110-nsa-arabic.woff2', '111-nsa-latin.woff2', '108-emblem.png', '109-logo.png', '107-manifest.webmanifest'];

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
