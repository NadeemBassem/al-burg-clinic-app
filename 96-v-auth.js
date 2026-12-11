/* v-auth.js — login screen. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;

  var ViewsAuth = {
    login: function (err) {
      var users = DB.all('users').filter(function (u) { return u.isActive; });
      var order = { admin: 0, doctor: 1, reception: 2 };
      users.sort(function (a, b) { return (order[a.role] || 9) - (order[b.role] || 9); });

      var demo = users.map(function (u) {
        return '<button type="button" class="demo-btn" data-act="auth.demo" data-id="' + u.id + '">' +
          '<span class="db-av">' + UI.esc(UI.initials(u.name)) + '</span>' +
          '<span class="grow"><span class="db-n" style="display:block">' + UI.esc(u.name) + '</span>' +
          '<span class="db-r">' + C.ROLE_LABEL[u.role] + ' — ' + UI.esc(u.title || '') + '</span></span>' +
          '<span class="db-go">دخول ←</span></button>';
      }).join('');

      return '<div class="login-wrap">' +
        '<section class="login-brand">' +
          '<div class="lb-top"><img src="emblem.png" alt=""><div><div class="n">مركز البرج للعلاج الطبيعي والتأهيل</div><div class="s">نظام إدارة المركز — نسخة تجريبية</div></div></div>' +
          '<div class="lb-mid"><img src="logo.png" alt="مركز البرج للعلاج الطبيعي والتأهيل بأشمون"><h2>نظام إدارة المركز</h2>' +
            '<p>المرضى · الباكدجات · المواعيد · الفواتير والأقساط · تقفيل اليوم</p></div>' +
          '<div class="lb-foot"><b>بيانات تجريبية بالكامل.</b> الأسماء والأرقام والمواعيد والفلوس هنا وهمية — مفيش أي بيانات مرضى حقيقية.<br>' +
            'النظام شغال أوفلاين-first: البيانات محفوظة على الجهاز نفسه.</div>' +
        '</section>' +
        '<section class="login-form-side"><div class="login-card">' +
          '<div class="lc-logo"><img src="logo.png" alt="مركز البرج"></div>' +
          '<h1>تسجيل الدخول</h1>' +
          '<div class="lc-sub">ادخل برقم الموبايل والرقم السري اللي الأدمن عمله لك.</div>' +
          '<form data-form="auth.login" novalidate>' +
            '<div class="field"><label for="lg-phone">رقم الموبايل</label>' +
              '<input class="input" id="lg-phone" name="phone" type="tel" inputmode="numeric" placeholder="01xxxxxxxxx" autocomplete="username" dir="ltr" style="text-align:right">' +
            '</div>' +
            '<div class="field"><label for="lg-pin">الرقم السري</label>' +
              '<input class="input pin-input" id="lg-pin" name="pin" type="password" inputmode="numeric" maxlength="6" placeholder="••••" autocomplete="current-password">' +
              '<span class="err" id="lg-err" style="display:none"></span>' +
            '</div>' +
            '<button class="btn primary block lg" type="submit">' + UI.icon('lock') + ' دخول</button>' +
          '</form>' +
          '<div class="demo-accounts"><div class="dt">حسابات تجريبية — دوس على أي حساب للدخول</div>' + demo + '</div>' +
        '</div></section>' +
      '</div>';
    }
  };

  root.ViewsAuth = ViewsAuth;

  UI.form('auth.login', function (fd) {
    var phone = String(fd.get('phone') || '').replace(/\D/g, '');
    var pin = String(fd.get('pin') || '').trim();
    var errEl = document.getElementById('lg-err');
    var fail = function (msg) {
      if (errEl) { errEl.textContent = msg; errEl.style.display = 'block'; }
      UI.toast(msg, 'err');
    };
    if (phone.length < 10) return fail('اكتب رقم الموبايل كامل');
    if (!pin) return fail('اكتب الرقم السري');
    var user = DB.all('users').filter(function (u) { return String(u.phone).replace(/\D/g, '') === phone; })[0];
    if (!user) return fail('الرقم ده مش مسجل في المركز');
    if (!user.isActive) return fail('الحساب ده متوقف — كلّم الأدمن');
    if (String(user.pin) !== pin) return fail('الرقم السري غلط');
    App.login(user);
    UI.toast('أهلًا ' + user.name, 'info');
  });

  UI.action('auth.demo', function (id) {
    var u = DB.get('users', id);
    if (!u) return;
    App.login(u);
    UI.toast('دخلت كـ ' + C.ROLE_LABEL[u.role] + ' — ' + u.name, 'info');
  });
})(typeof window !== 'undefined' ? window : globalThis);
