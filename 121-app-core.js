/* app-core.js — App object: router, shell, session. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI;

  var NAV = [
    { group: 'اليوم', items: [
      { path: '/', label: 'الرئيسية', icon: 'home', roles: ['admin', 'doctor', 'reception'] },
      { path: '/appointments', label: 'المواعيد', icon: 'calendar', roles: ['admin', 'doctor', 'reception'] },
      { path: '/queue', label: 'طابور الكشف', icon: 'queue', roles: ['admin', 'reception'] }
    ] },
    { group: 'المرضى والملف', items: [
      { path: '/patients', label: 'المرضى', icon: 'users', roles: ['admin', 'doctor', 'reception'] }
    ] },
    { group: 'الفلوس', items: [
      { path: '/invoices', label: 'الفواتير', icon: 'receipt', roles: ['admin', 'doctor', 'reception'] },
      { path: '/payments', label: 'الدفعات', icon: 'card', roles: ['admin', 'doctor', 'reception'] },
      { path: '/packages', label: 'الباكدجات', icon: 'box', roles: ['admin', 'doctor', 'reception'] },
      { path: '/day-close', label: 'تقفيل اليوم', icon: 'wallet', roles: ['admin', 'reception'] },
      { path: '/expenses', label: 'المصاريف', icon: 'money', roles: ['admin', 'reception'] }
    ] },
    { group: 'المتابعة', items: [
      { path: '/reminders', label: 'التذكيرات', icon: 'wa', roles: ['admin', 'doctor', 'reception'], count: 'reminders' },
      { path: '/dashboard', label: 'داشبورد الدكتور', icon: 'chart', roles: ['admin', 'doctor'] },
      { path: '/reports', label: 'التقرير الشهري', icon: 'clipboard', roles: ['admin', 'doctor'] },
      { path: '/services', label: 'الخدمات والأسعار', icon: 'tag', roles: ['admin', 'doctor'] }
    ] },
    { group: 'الإدارة', items: [
      { path: '/users', label: 'المستخدمين والصلاحيات', icon: 'shield', roles: ['admin'] },
      { path: '/settings', label: 'إعدادات المركز', icon: 'settings', roles: ['admin'] },
      { path: '/audit', label: 'سجل التغييرات', icon: 'list', roles: ['admin'] }
    ] }
  ];


  var App = {
    user: null,
    routes: [],
    current: null,
    counts: {},

    register: function (pattern, def) {
      this.routes.push({ pattern: pattern, parts: pattern.split('/').filter(Boolean), def: def });
    },

    match: function (path) {
      var segs = path.split('/').filter(Boolean);
      var best = null, bestScore = -1;
      for (var i = 0; i < this.routes.length; i++) {
        var r = this.routes[i];
        if (r.parts.length !== segs.length) continue;
        var params = {}, ok = true, score = 0;
        for (var j = 0; j < r.parts.length; j++) {
          if (r.parts[j].charAt(0) === ':') params[r.parts[j].slice(1)] = decodeURIComponent(segs[j]);
          else if (r.parts[j] !== segs[j]) { ok = false; break; }
          else score++;
        }
        if (ok && score > bestScore) { best = { route: r, params: params }; bestScore = score; }
      }
      return best;
    },

    parseHash: function () {
      var h = location.hash.replace(/^#/, '') || '/';
      var q = {};
      var qi = h.indexOf('?');
      if (qi > -1) {
        h.slice(qi + 1).split('&').forEach(function (kv) {
          if (!kv) return;
          var p = kv.split('=');
          q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
        });
        h = h.slice(0, qi);
      }
      if (h.charAt(0) !== '/') h = '/' + h;
      return { path: h, query: q };
    },

    go: function (path, replace) {
      var target = '#' + path;
      if (replace) location.replace(target); else location.hash = target;
    },

    can: function (perm) { return C.can(this.user, perm); },

    requirePerm: function (perm) {
      if (!perm) return true;
      if (this.can(perm)) return true;
      var el = document.getElementById('view');
      if (el) el.innerHTML = '<div class="card"><div class="card-body">' + UI.empty('lock', 'مالكش صلاحية للشاشة دي', 'كلّم الأدمن لو محتاج الصلاحية.') + '</div></div>';
      return false;
    },

    /* ---------------- session ---------------- */
    login: function (user) {
      this.user = user;
      try { localStorage.setItem('alburg_session', JSON.stringify({ id: user.id, at: C.now() })); } catch (e) {}
      this.render();
    },
    logout: function () {
      this.user = null;
      try { localStorage.removeItem('alburg_session'); } catch (e) {}
      UI.closeModal();
      this.render();
    },
    restore: function () {
      try {
        var s = JSON.parse(localStorage.getItem('alburg_session') || 'null');
        if (!s) return;
        if (C.now() - s.at > 12 * 3600000) return;
        var u = DB.get('users', s.id);
        if (u && u.isActive) this.user = u;
      } catch (e) {}
    },

    /* ---------------- counts for nav ---------------- */
    refreshCounts: function () {
      var u = this.user; if (!u) return;
      var c = {};
      var today = C.todayKey();
      c.reminders = DB.all('reminders').filter(function (r) { return r.status === 'pending' && C.dayKey(r.dueAt) <= today; }).length;
      c.queue = DB.all('appointments').filter(function (a) {
        return a.walkIn && C.dayKey(a.startsAt) === today && (a.status === 'arrived' || a.status === 'scheduled');
      }).length;
      c.unread = DB.all('notifications').filter(function (n) { return n.userId === u.id && !n.readAt; }).length;
      this.counts = c;
    },

    /* ---------------- shell ---------------- */
    shell: function (title, sub, contentHtml, opts) {
      var self = this;
      var u = this.user;
      var nav = NAV.map(function (g) {
        var items = g.items.filter(function (i) { return i.roles.indexOf(u.role) > -1; });
        if (!items.length) return '';
        return '<div class="nav-group">' + UI.esc(g.group) + '</div>' + items.map(function (i) {
          var active = self.currentPath && (i.path === '/' ? self.currentPath === '/' : self.currentPath.indexOf(i.path) === 0);
          var cnt = i.count && self.counts[i.count] ? '<span class="cnt">' + self.counts[i.count] + '</span>' : '';
          return '<a href="#' + i.path + '" class="' + (active ? 'active' : '') + '">' + UI.icon(i.icon) + '<span>' + UI.esc(i.label) + '</span>' + cnt + '</a>';
        }).join('');
      }).join('');

      var unread = this.counts.unread || 0;
      var online = navigator.onLine;
      var pend = DB.pendingSync;

      return '<div class="shell">' +
        '<aside class="sidebar" id="sidebar">' +
          '<div class="sidebar-brand"><img src="135-emblem.png" alt="شعار مركز البرج"><div><div class="bn">مركز البرج</div><div class="bs">للعلاج الطبيعي والتأهيل</div></div></div>' +
          '<nav class="nav">' + nav + '</nav>' +
          '<div class="sidebar-foot"><div class="user-chip" data-act="nav.account">' +
            '<div class="avatar">' + UI.esc(UI.initials(u.name)) + '</div>' +
            '<div class="grow"><div class="un">' + UI.esc(u.name) + '</div><div class="ur">' + C.ROLE_LABEL[u.role] + '</div></div>' +
            '<span class="out" data-act="auth.logout" title="خروج" role="button" tabindex="0">' + UI.icon('logout') + '</span>' +
          '</div></div>' +
        '</aside>' +
        '<div class="scrim" id="scrim" hidden data-act="nav.close"></div>' +
        '<main>' +
          '<header class="topbar">' +
            '<button class="icon-btn hamburger" data-act="nav.open" aria-label="القائمة">' + UI.icon('menu') + '</button>' +
            '<div><div class="tb-title">' + UI.esc(title || '') + '</div>' + (sub ? '<div class="tb-sub">' + UI.esc(sub) + '</div>' : '') + '</div>' +
            '<div class="grow"></div>' +
            '<div class="offline-bar ' + (online ? '' : 'on') + '" title="' + (online ? 'متصل بالإنترنت' : 'بدون إنترنت — الشغل مستمر والمزامنة هتتم لما النت يرجع') + '">' +
              '<span class="ld"></span>' + (online ? 'متصل' : 'أوفلاين') + (pend ? ' — ' + pend + ' في الطابور' : '') +
            '</div>' +
            '<button class="icon-btn" data-act="notif.open" aria-label="الإشعارات">' + UI.icon('bell') + (unread ? '<span class="dot"></span>' : '') + '</button>' +
            '<button class="icon-btn" data-act="nav.quick" aria-label="إضافة سريعة" title="إضافة سريعة">' + UI.icon('plus') + '</button>' +
          '</header>' +
          '<div class="content" id="view">' + contentHtml + '</div>' +
        '</main>' +
      '</div>';
    },

    render: function () {
      var app = document.getElementById('app');
      if (!this.user) {
        app.innerHTML = root.ViewsAuth.login();
        this.currentPath = null;
        return;
      }
      this.refreshCounts();
      var parsed = this.parseHash();
      var m = this.match(parsed.path);
      this.currentPath = parsed.path;
      if (!m) {
        app.innerHTML = this.shell('مش موجود', '', '<div class="card"><div class="card-body">' + UI.empty('alert', 'الصفحة مش موجودة', 'ارجع للرئيسية.', '<a class="btn primary" href="#/">الرئيسية</a>') + '</div></div>');
        return;
      }
      var def = m.route.def;
      var ctx = { params: m.params, query: parsed.query, app: this };
      if (def.perm && !this.can(def.perm)) {
        app.innerHTML = this.shell('مش مسموح', C.ROLE_LABEL[this.user.role],
          '<div class="card"><div class="card-body">' + UI.empty('lock', 'مالكش صلاحية للشاشة دي', 'كلّم الأدمن لو محتاج الصلاحية.', '<a class="btn" href="#/">الرئيسية</a>') + '</div></div>');
        return;
      }
      var out;
      try {
        out = def.render(ctx);
      } catch (err) {
        console.error(err);
        out = { title: 'خطأ', sub: '', html: '<div class="card"><div class="card-body">' + UI.empty('alert', 'حصل خطأ في الشاشة', String(err && err.message || err)) + '</div></div>' };
      }
      if (out === null) return; // view rendered itself (login)
      app.innerHTML = this.shell(out.title, out.sub, out.html, out);
      if (def.after) def.after(ctx);
      window.scrollTo(0, 0);
    },

    /* ---------------- notifications ---------------- */
    openNotifications: function () {
      var self = this;
      var list = DB.all('notifications').filter(function (n) { return n.userId === self.user.id; })
        .sort(function (a, b) { return b.createdAt - a.createdAt; });
      var body = list.length ? '<div class="list">' + list.map(function (n) {
        return '<div class="notif ' + (n.readAt ? '' : 'unread') + '" data-act="notif.read" data-id="' + n.id + '">' +
          '<div class="n-ic">' + UI.icon(n.type === 'line_deleted' ? 'alert' : 'bell') + '</div>' +
          '<div class="grow"><div class="n-t">' + UI.esc(n.title) + '</div><div class="n-b">' + UI.esc(n.body) + '</div>' +
          '<div class="n-time">' + UI.timeAgo(n.createdAt) + '</div></div></div>';
      }).join('') + '</div>' : UI.empty('bell', 'مفيش إشعارات', 'كل حاجة تمام.');
      UI.modal({ title: 'الإشعارات', body: body, size: '' });
    }
  };

  root.App = App;
})(typeof window !== 'undefined' ? window : globalThis);
