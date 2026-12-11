/* app.js — session, router, shell, boot. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI;

  var App = root.App;


  /* ---------------- global delegation ---------------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var name = t.getAttribute('data-act');
    var fn = UI.acts[name];
    if (!fn) return;
    e.preventDefault();
    fn(t.getAttribute('data-id'), t, e);
  });

  document.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    var fn = UI.forms[f.getAttribute('data-form')];
    if (fn) fn(new FormData(f), f, e);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && UI.isModalOpen()) UI.closeModal();
  });

  window.addEventListener('hashchange', function () { App.render(); });
  window.addEventListener('online', function () { App.render(); });
  window.addEventListener('offline', function () { App.render(); });

  /* ---------------- base actions ---------------- */
  UI.action('auth.logout', function () {
    UI.confirm('تخرج من النظام؟', { ok: 'خروج' }).then(function (yes) { if (yes) App.logout(); });
  });
  UI.action('nav.open', function () {
    document.getElementById('sidebar').classList.add('open');
    var s = document.getElementById('scrim'); if (s) s.hidden = false;
  });
  UI.action('nav.close', function () {
    var sb = document.getElementById('sidebar'); if (sb) sb.classList.remove('open');
    var s = document.getElementById('scrim'); if (s) s.hidden = true;
  });
  UI.action('nav.quick', function () {
    var isRec = App.user.role === 'reception';
    UI.modal({
      title: 'إضافة سريعة',
      size: 'slim',
      body: '<div class="stack">' +
        (App.can('patients.edit') ? '<a class="btn block" href="#/patients?new=1">' + UI.icon('user') + ' مريض جديد</a>' : '') +
        (App.can('appointments.manage') ? '<a class="btn block" href="#/appointments?new=1">' + UI.icon('calendar') + ' حجز موعد</a>' : '') +
        (App.can('appointments.manage') ? '<a class="btn block" href="#/queue">' + UI.icon('queue') + ' كشف بدون ميعاد</a>' : '') +
        (App.can('invoice.create') ? '<a class="btn block" href="#/invoices?new=1">' + UI.icon('receipt') + ' فاتورة جديدة</a>' : '') +
        (App.can('payment.record') ? '<a class="btn block" href="#/payments?new=1">' + UI.icon('card') + ' تسجيل دفعة</a>' : '') +
        '</div>'
    });
  });
  UI.action('notif.open', function () { App.openNotifications(); });
  UI.action('notif.read', function (id) {
    var n = DB.get('notifications', id);
    if (n && !n.readAt) { n.readAt = C.now(); DB.put('notifications', n, { op: 'read' }); }
    UI.closeModal();
    if (n && n.entity === 'invoice' && n.entityId) App.go('/invoices/' + n.entityId);
    else App.render();
  });
  UI.action('nav.account', function () {
    var u = App.user;
    UI.modal({
      title: 'حسابي',
      size: 'slim',
      body: '<div class="row" style="gap:12px"><div class="avatar" style="width:46px;height:46px;font-size:15px">' + UI.esc(UI.initials(u.name)) + '</div>' +
        '<div><div style="font-weight:700">' + UI.esc(u.name) + '</div><div class="small muted">' + C.ROLE_LABEL[u.role] + ' — ' + UI.esc(u.title || '') + '</div></div></div>' +
        '<div class="divider"></div><div class="small muted">الصلاحيات: ' +
        C.PERMS.filter(function (p) { return C.can(u, p.key); }).length + ' من ' + C.PERMS.length + '</div>',
      footer: '<button class="btn danger" data-act="auth.logout">' + UI.icon('logout') + ' خروج</button>' +
        '<button class="btn ghost" data-close="1">إغلاق</button>'
    });
  });

  /* ---------------- boot ---------------- */
  function boot() {
    DB.init().then(function () {
      if (!DB.meta('seeded')) {
        root.seedDemoData();
        DB.setMeta('seeded', true);
      }
      App.restore();
      App.render();
      if (root.ViewsMonthly && root.ViewsMonthly.ensureMonthlySnapshot) root.ViewsMonthly.ensureMonthlySnapshot();
    }).catch(function (err) {
      document.getElementById('app').innerHTML =
        '<div style="padding:40px;max-width:520px;margin:0 auto"><h2>تعذر تشغيل قاعدة البيانات المحلية</h2>' +
        '<p class="muted">' + UI.esc(String(err)) + '</p><p class="small">جرّب تفتح النظام في متصفح حديث، أو من نافذة عادية (مش وضع خاص).</p></div>';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
