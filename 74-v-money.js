/* v-money.js — payments list, packages, day close, expenses. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;
  var M = { cash: 'كاش', visa: 'فيزا', instapay: 'إنستاباي', vodafone: 'فودافون كاش', transfer: 'تحويل' };
  function pName(id) { var p = DB.get('patients', id); return p ? p.fullName : '—'; }
  function uName(id) { var u = DB.get('users', id); return u ? u.name : '—'; }
  function svcName(id) { var s = DB.get('services', id); return s ? s.name : '—'; }

  var ViewsMoney = {
    payments: function (ctx) {
      var pays = DB.all('payments').slice().sort(function (a, b) { return b.paidAt - a.paidAt; });
      var today = C.todayKey();
      var todayTotal = pays.filter(function (p) { return C.dayKey(p.paidAt) === today && p.direction !== 'out'; })
        .reduce(function (s, p) { return s + p.amount; }, 0);

      var html = '<div class="page-head"><div class="ph-text"><h1>الدفعات</h1>' +
        '<div class="ph-sub">محصّل النهاردة ' + C.moneyC(todayTotal) + ' · ' + C.num(pays.length) + ' حركة مسجلة</div></div>' +
        '<div class="page-actions">' + (App.can('payment.record') ? '<button class="btn primary" data-act="payment.new">' + UI.icon('plus') + ' تسجيل دفعة</button>' : '') + '</div></div>';

      html += '<div class="card"><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr>' +
        '<th>التاريخ</th><th>المريض</th><th>الفاتورة</th><th>الطريقة</th><th>سجلها</th><th class="num">المبلغ</th></tr></thead><tbody>' +
        pays.slice(0, 120).map(function (p) {
          var inv = DB.get('invoices', p.invoiceId);
          return '<tr><td>' + C.fmtDateShort(p.paidAt) + ' ' + C.fmtTime(p.paidAt) + '</td>' +
            '<td class="t-name">' + UI.esc(inv ? pName(inv.patientId) : '—') + '</td>' +
            '<td><a href="#/invoices/' + p.invoiceId + '">' + UI.esc(inv ? inv.number : '—') + '</a></td>' +
            '<td>' + (M[p.method] || p.method) + (p.ref ? ' <span class="t-sub">' + UI.esc(p.ref) + '</span>' : '') + '</td>' +
            '<td>' + UI.esc(uName(p.recordedBy)) + '</td>' +
            '<td class="num" style="font-weight:700;color:' + (p.direction === 'out' ? 'var(--red)' : 'var(--green)') + '">' + (p.direction === 'out' ? '− ' : '') + C.money(p.amount) + '</td></tr>';
        }).join('') + '</tbody></table></div></div></div>';

      if (ctx.query.new === '1' && App.can('payment.record')) setTimeout(function () { UI.acts['payment.new'](); }, 30);
      return { title: 'الدفعات', sub: '', html: html };
    },

    packages: function (ctx) {
      var list = DB.all('packages').slice().sort(function (a, b) { return b.soldAt - a.soldAt; });
      var usage = DB.all('usage'), adj = DB.all('adj'), fr = DB.all('freezes');
      var active = list.filter(function (p) { return C.pkgStatus(p, usage, adj, fr) === 'active'; });
      var totalBal = active.reduce(function (s, p) { return s + C.pkgBalance(p, usage, adj, fr); }, 0);
      var nearEnd = active.filter(function (p) { return C.pkgBalance(p, usage, adj, fr) <= 2; });

      var html = '<div class="page-head"><div class="ph-text"><h1>الباكدجات ورصيد الجلسات</h1>' +
        '<div class="ph-sub">' + active.length + ' باكدج شغال · ' + totalBal + ' جلسة متبقية · ' + nearEnd.length + ' قربوا يخلصوا</div></div>' +
        '<div class="page-actions">' + (App.can('invoice.create') ? '<button class="btn primary" data-act="invoice.new">' + UI.icon('plus') + ' بيع باكدج</button>' : '') + '</div></div>';

      if (!list.length) {
        html += '<div class="card"><div class="card-body">' + UI.empty('box', 'مفيش باكدجات مبيعة', '') + '</div></div>';
        return { title: 'الباكدجات', html: html };
      }
      html += '<div class="card"><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr>' +
        '<th>المريض</th><th>الخدمة</th><th class="num">الرصيد</th><th>الصلاحية</th><th class="num">السعر</th><th>الحالة</th><th></th></tr></thead><tbody>' +
        list.map(function (p) {
          var bal = C.pkgBalance(p, usage, adj, fr);
          var st = C.pkgStatus(p, usage, adj, fr);
          var meta = C.PKG_STATUS[st];
          var exp = C.pkgExpiry(p, fr);
          return '<tr><td class="clickable" data-act="patient.open" data-id="' + p.patientId + '"><div class="t-name">' + UI.esc(pName(p.patientId)) + '</div></td>' +
            '<td>' + UI.esc(svcName(p.serviceId)) + '<div class="t-sub">' + p.sessionsTotal + ' جلسة</div></td>' +
            '<td class="num"><b style="color:' + (bal <= 2 ? 'var(--red)' : 'var(--green)') + '">' + bal + '</b></td>' +
            '<td>' + C.fmtDateShort(exp) + '</td><td class="num">' + C.money(p.priceTotal) + '</td>' +
            '<td>' + UI.badge(meta.label, meta.cls) + '</td>' +
            '<td class="cell-actions">' + (bal > 0 && st === 'active' && App.can('session.record') ?
              '<button class="btn sm" data-act="session.record" data-id="' + p.id + '">تسجيل جلسة</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div></div></div>';
      return { title: 'الباكدجات', sub: '', html: html };
    },

    dayClose: function (ctx) {
      var day = ctx.query.d || C.todayKey();
      var start = C.startOfDayKey(day), end = start + 86400000;
      var pays = DB.all('payments').filter(function (p) { return p.paidAt >= start && p.paidAt < end; });
      var exps = DB.all('expenses').filter(function (x) { return x.date >= start && x.date < end; });
      var byMethod = {};
      pays.filter(function (p) { return p.direction !== 'out'; }).forEach(function (p) { byMethod[p.method] = (byMethod[p.method] || 0) + p.amount; });
      var refunds = pays.filter(function (p) { return p.direction === 'out'; }).reduce(function (s, p) { return s + p.amount; }, 0);
      var cashIn = byMethod.cash || 0;
      var cashOut = exps.filter(function (x) { return x.method === 'cash'; }).reduce(function (s, x) { return s + x.amount; }, 0) + refunds;

      var prev = DB.all('closures').filter(function (c) { return c.date < day; }).sort(function (a, b) { return b.date < a.date ? -1 : 1; });
      prev.sort(function (a, b) { return a.date > b.date ? -1 : 1; });
      var opening = prev.length ? prev[0].countedCash : 0;
      var expected = opening + cashIn - cashOut;
      var closed = DB.first('closures', function (c) { return c.date === day && c.shift === 'morning'; });

      var html = '<div class="page-head"><div class="ph-text"><h1>تقفيل اليوم والكاش</h1>' +
        '<div class="ph-sub">' + C.weekday(start) + ' — ' + C.fmtDate(start) + '</div></div>' +
        '<div class="page-actions">' +
        '<button class="btn" data-act="dayclose.godate" data-id="' + C.dayKey(start - 86400000) + '">اليوم السابق</button>' +
        '<button class="btn" data-act="dayclose.godate" data-id="' + C.todayKey() + '">النهاردة</button>' +
        (App.can('expenses.manage') ? '<button class="btn" data-act="expense.new">' + UI.icon('plus') + ' مصروف</button>' : '') +
        '</div></div>';

      html += '<div class="kpi-strip">' +
        '<div class="kpi"><div class="kl">محصّل النهاردة</div><div class="kv">' + C.money(Object.keys(byMethod).reduce(function (s, k) { return s + byMethod[k]; }, 0)) + '</div><div class="kd">' + pays.filter(function (p) { return p.direction !== 'out'; }).length + ' دفعة</div></div>' +
        '<div class="kpi"><div class="kl">كاش داخل</div><div class="kv">' + C.money(cashIn) + '</div></div>' +
        '<div class="kpi"><div class="kl">كاش خارج</div><div class="kv" style="color:var(--red)">' + C.money(cashOut) + '</div><div class="kd">مصاريف نقدية + استرداد</div></div>' +
        '<div class="kpi accent"><div class="kl">الكاش المتوقع في الدرج</div><div class="kv">' + C.money(expected) + '</div><div class="kd">رصيد بداية الوردية ' + C.money(opening) + '</div></div>' +
        '</div>';

      html += '<div class="grid split-2-1"><div class="stack">';
      html += '<div class="card"><div class="card-head"><h3>المحصّل حسب طريقة الدفع</h3></div><div class="card-body"><div class="cash-grid">' +
        Object.keys(M).map(function (k) {
          return '<div class="cash-cell"><div class="cl">' + M[k] + '</div><div class="cv">' + C.money(byMethod[k] || 0) + '</div></div>';
        }).join('') + '</div>' +
        (refunds ? '<div class="mt2 small" style="color:var(--red)">استردادات: − ' + C.moneyC(refunds) + '</div>' : '') +
        '</div></div>';

      html += '<div class="card"><div class="card-head"><h3>مصاريف اليوم</h3><div class="grow"></div><span class="small muted">' + C.moneyC(exps.reduce(function (s, x) { return s + x.amount; }, 0)) + '</span></div><div class="card-body tight">' +
        (exps.length ? '<table class="mini-table"><thead><tr><th>البند</th><th>الطريقة</th><th>ملاحظة</th><th class="num">المبلغ</th></tr></thead><tbody>' +
          exps.map(function (x) { return '<tr><td>' + UI.esc(x.category) + '</td><td>' + (M[x.method] || x.method) + '</td><td class="muted">' + UI.esc(x.note || '—') + '</td><td class="num">' + C.money(x.amount) + '</td></tr>'; }).join('') + '</tbody></table>'
          : '<div class="card-body muted small">مفيش مصاريف مسجلة النهاردة.</div>') + '</div></div>';
      html += '</div><div class="stack">';

      if (closed) {
        html += '<div class="card"><div class="card-head"><h3>اليوم مقفول</h3><div class="grow"></div>' + UI.badge('مقفول', 'green') + '</div><div class="card-body">' +
          '<div class="totals-line"><span class="tl">الكاش المتوقع</span><span class="tv">' + C.money(closed.expectedCash) + '</span></div>' +
          '<div class="totals-line"><span class="tl">الكاش المعدود</span><span class="tv">' + C.money(closed.countedCash) + '</span></div>' +
          '<div class="diff-box ' + (closed.difference === 0 ? 'zero' : closed.difference > 0 ? 'pos' : 'neg') + ' mt2"><span>الفرق</span><span>' + C.money(closed.difference) + '</span></div>' +
          (closed.reason ? '<div class="small muted mt2">السبب: ' + UI.esc(closed.reason) + '</div>' : '') +
          '<div class="small muted mt2">قفله: ' + UI.esc(uName(closed.closedBy)) + ' — ' + C.fmtTime(closed.closedAt) + '</div>' +
          (App.user.role === 'admin' ? '<div class="divider"></div><button class="btn sm" data-act="dayclose.correct" data-id="' + closed.id + '">تقفيل تصحيحي</button>' : '') +
          '</div></div>';
      } else {
        html += '<div class="card"><div class="card-head"><h3>تقفيل الوردية</h3></div><div class="card-body">' +
          '<form data-form="dayclose.save"><input type="hidden" name="day" value="' + day + '"><input type="hidden" name="opening" value="' + opening + '">' +
          '<div class="field"><label>الكاش المعدود في الدرج</label><input class="input" name="counted" id="dc-counted" type="number" step="0.01" placeholder="0.00"><span class="hint">عدّ الفلوس فعليًا واكتب الرقم.</span></div>' +
          '<div id="dc-diff" class="diff-box zero"><span>الفرق</span><span>—</span></div>' +
          '<div class="field mt2" id="dc-reason-wrap" style="display:none"><label>سبب الفرق *</label><input class="input" name="reason" placeholder="مفيش تقفيل بفرق من غير سبب"></div>' +
          '<div class="inline-note mt2">التقفيل بيقفل حركات اليوم. أي حركة بعده بتتسجل في اليوم اللي بعده، ومفيش تعديل على تقفيل اتقفل.</div>' +
          '<button class="btn primary block mt2" type="submit">' + UI.icon('check') + ' تقفيل اليوم</button></form>' +
          '</div></div>';
      }
      html += '</div></div>';
      return { title: 'تقفيل اليوم', sub: C.fmtDate(start), html: html, after: 'dayclose' };
    },

    expenses: function (ctx) {
      var list = DB.all('expenses').slice().sort(function (a, b) { return b.date - a.date; });
      var month = C.monthKey(C.now());
      var thisMonth = list.filter(function (x) { return C.monthKey(x.date) === month; }).reduce(function (s, x) { return s + x.amount; }, 0);
      var html = '<div class="page-head"><div class="ph-text"><h1>المصاريف</h1><div class="ph-sub">مصاريف الشهر ' + C.moneyC(thisMonth) + '</div></div>' +
        '<div class="page-actions"><button class="btn primary" data-act="expense.new">' + UI.icon('plus') + ' مصروف جديد</button></div></div>';
      html += '<div class="card"><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr>' +
        '<th>التاريخ</th><th>البند</th><th>الطريقة</th><th>سجله</th><th>ملاحظة</th><th class="num">المبلغ</th></tr></thead><tbody>' +
        (list.length ? list.map(function (x) {
          return '<tr><td>' + C.fmtDateShort(x.date) + '</td><td class="t-name">' + UI.esc(x.category) + '</td>' +
            '<td>' + (M[x.method] || x.method) + '</td><td>' + UI.esc(uName(x.createdBy)) + '</td>' +
            '<td class="muted">' + UI.esc(x.note || '—') + '</td><td class="num">' + C.money(x.amount) + '</td></tr>';
        }).join('') : '<tr><td colspan="6">' + UI.empty('money', 'مفيش مصاريف مسجلة') + '</td></tr>') +
        '</tbody></table></div></div></div>';
      return { title: 'المصاريف', sub: '', html: html };
    }
  };

  root.ViewsMoney = ViewsMoney;

  App.register('/payments', { perm: 'payment.record', render: ViewsMoney.payments });
  App.register('/packages', { perm: 'patients.view', render: ViewsMoney.packages });
  App.register('/day-close', { perm: 'day.close', render: ViewsMoney.dayClose, after: function () { ViewsMoney.bindClose(); } });
  App.register('/expenses', { perm: 'expenses.manage', render: ViewsMoney.expenses });

  ViewsMoney.bindClose = function () {
    var inp = document.getElementById('dc-counted');
    var box = document.getElementById('dc-diff');
    var reasonWrap = document.getElementById('dc-reason-wrap');
    var form = document.querySelector('form[data-form="dayclose.save"]');
    if (!inp || !box || !form) return;
    var expected = +(form.querySelector('[name=opening]').value || 0);
    var day = form.querySelector('[name=day]').value;
    var start = C.startOfDayKey(day), end = start + 86400000;
    var pays = DB.all('payments').filter(function (p) { return p.paidAt >= start && p.paidAt < end; });
    var exps = DB.all('expenses').filter(function (x) { return x.date >= start && x.date < end; });
    var cashIn = pays.filter(function (p) { return p.direction !== 'out' && p.method === 'cash'; }).reduce(function (s, p) { return s + p.amount; }, 0);
    var cashOut = exps.filter(function (x) { return x.method === 'cash'; }).reduce(function (s, x) { return s + x.amount; }, 0)
      + pays.filter(function (p) { return p.direction === 'out'; }).reduce(function (s, p) { return s + p.amount; }, 0);
    var exp = expected + cashIn - cashOut;
    inp.oninput = function () {
      var counted = C.toP(inp.value);
      var diff = counted - exp;
      box.className = 'diff-box ' + (diff === 0 ? 'zero' : diff > 0 ? 'pos' : 'neg');
      box.innerHTML = '<span>الفرق</span><span>' + (diff === 0 ? 'مطابق ✓' : C.moneyC(diff)) + '</span>';
      reasonWrap.style.display = diff === 0 ? 'none' : 'block';
    };
  };

  UI.action('dayclose.godate', function (d) { App.go('/day-close?d=' + d); });

  UI.form('dayclose.save', function (fd) {
    var day = fd.get('day');
    var opening = +fd.get('opening') || 0;
    var counted = C.toP(fd.get('counted'));
    var start = C.startOfDayKey(day), end = start + 86400000;
    var pays = DB.all('payments').filter(function (p) { return p.paidAt >= start && p.paidAt < end; });
    var exps = DB.all('expenses').filter(function (x) { return x.date >= start && x.date < end; });
    var cashIn = pays.filter(function (p) { return p.direction !== 'out' && p.method === 'cash'; }).reduce(function (s, p) { return s + p.amount; }, 0);
    var cashOut = exps.filter(function (x) { return x.method === 'cash'; }).reduce(function (s, x) { return s + x.amount; }, 0)
      + pays.filter(function (p) { return p.direction === 'out'; }).reduce(function (s, p) { return s + p.amount; }, 0);
    var expected = opening + cashIn - cashOut;
    var diff = counted - expected;
    if (diff !== 0 && !String(fd.get('reason') || '').trim()) return UI.toast('اكتب سبب الفرق — مفيش تقفيل بفرق من غير سبب', 'err');
    DB.put('closures', {
      id: C.uid('cls'), date: day, shift: 'morning', expectedCash: expected, countedCash: counted,
      difference: diff, reason: String(fd.get('reason') || ''), closedBy: App.user.id, closedAt: C.now(),
      approvedBy: null, collected: { cash: cashIn }
    });
    DB.log(App.user, 'cash.closed', 'closure', day, { difference: diff });
    UI.toast('اتقفل اليوم — الفرق ' + C.moneyC(diff));
    App.render();
  });

  UI.action('dayclose.correct', function (id) {
    var c = DB.get('closures', id);
    if (!c) return;
    UI.modal({
      title: 'تقفيل تصحيحي',
      body: '<form data-form="dayclose.correct"><input type="hidden" name="orig" value="' + id + '">' +
        '<p class="small muted">التقفيل الأصلي بيفضل زي ما هو، والتصحيح بيتسجل كتقفيل جديد مرتبط بيه.</p>' +
        '<div class="field"><label>الكاش المعدود الصح</label><input class="input" name="counted" type="number" step="0.01" value="' + C.fromP(c.countedCash) + '"></div>' +
        '<div class="field"><label>السبب</label><input class="input" name="reason" required></div></form>',
      footer: '<button class="btn primary" data-act="dayclose.correct.save">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
  });
  UI.action('dayclose.correct.save', function () {
    var f = document.querySelector('#modal-host form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  UI.form('dayclose.correct', function (fd) {
    var orig = DB.get('closures', fd.get('orig'));
    var counted = C.toP(fd.get('counted'));
    DB.put('closures', {
      id: C.uid('cls'), date: orig.date, shift: 'correction', expectedCash: orig.expectedCash,
      countedCash: counted, difference: counted - orig.expectedCash, reason: String(fd.get('reason') || ''),
      closedBy: App.user.id, closedAt: C.now(), approvedBy: null, corrects: orig.id, collected: orig.collected
    });
    DB.log(App.user, 'cash.corrected', 'closure', orig.id, { counted: counted });
    UI.closeModal(); UI.toast('اتسجل التقفيل التصحيحي'); App.render();
  });

  /* session recording from package */
  UI.action('session.record', function (pkgId) {
    var pkg = DB.get('packages', pkgId);
    if (!pkg) return;
    var bal = C.pkgBalance(pkg, DB.all('usage'), DB.all('adj'), DB.all('freezes'));
    UI.modal({
      title: 'تسجيل جلسة',
      body: '<p class="small muted">الباكدج: ' + UI.esc(svcName(pkg.serviceId)) + ' — ' + UI.esc(pName(pkg.patientId)) + ' — الرصيد ' + bal + ' جلسة.</p>' +
        '<div class="field"><label>ملاحظة</label><input class="input" id="sr-note" placeholder="اختياري"></div>',
      footer: '<button class="btn primary" data-act="session.record.save" data-id="' + pkgId + '">خصم جلسة</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
  });
  UI.action('session.record.save', function (pkgId) {
    var pkg = DB.get('packages', pkgId);
    var bal = C.pkgBalance(pkg, DB.all('usage'), DB.all('adj'), DB.all('freezes'));
    if (bal <= 0) { UI.closeModal(); return UI.toast('الرصيد خلص', 'err'); }
    var note = document.getElementById('sr-note');
    DB.put('usage', { id: C.uid('use'), packageId: pkgId, appointmentId: null, usedAt: C.now(), usedBy: App.user.id, note: note ? note.value : '' });
    DB.log(App.user, 'package.session', 'package', pkgId, {});
    UI.closeModal();
    UI.toast('اتخصمت جلسة — فاضل ' + (bal - 1), 'info');
    App.render();
  });

  UI.action('pkg.freeze', function (pkgId) {
    UI.modal({
      title: 'تجميد الباكدج',
      body: '<form data-form="pkg.freeze"><input type="hidden" name="packageId" value="' + pkgId + '">' +
        '<div class="field"><label>عدد الأيام</label><input class="input" name="days" type="number" min="1" max="90" value="14"></div>' +
        '<div class="field"><label>السبب</label><input class="input" name="reason" placeholder="سفر / ظرف صحي"></div>' +
        '<div class="inline-note">التجميد بيمدد الصلاحية بنفس المدة، وبيتسجل بتاريخه وسببه.</div></form>',
      footer: '<button class="btn primary" data-act="pkg.freeze.save">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
  });
  UI.action('pkg.freeze.save', function () {
    var f = document.querySelector('#modal-host form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  UI.form('pkg.freeze', function (fd) {
    DB.put('freezes', {
      id: C.uid('frz'), packageId: fd.get('packageId'), days: +fd.get('days') || 0,
      reason: String(fd.get('reason') || ''), approvedBy: App.user.id, at: C.now()
    });
    DB.log(App.user, 'package.frozen', 'package', fd.get('packageId'), { days: fd.get('days') });
    UI.closeModal(); UI.toast('اتجمد الباكدج'); App.render();
  });

  UI.action('pkg.adjust', function (pkgId) {
    UI.modal({
      title: 'تسوية رصيد',
      body: '<form data-form="pkg.adjust"><input type="hidden" name="packageId" value="' + pkgId + '">' +
        '<div class="field"><label>التغيير في الرصيد</label><input class="input" name="delta" type="number" value="-1"><span class="hint">مثال: -1 لخصم جلسة بالغلط، +1 لإرجاعها.</span></div>' +
        '<div class="field"><label>السبب *</label><input class="input" name="reason" required></div></form>',
      footer: '<button class="btn primary" data-act="pkg.adjust.save">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
  });
  UI.action('pkg.adjust.save', function () {
    var f = document.querySelector('#modal-host form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  UI.form('pkg.adjust', function (fd) {
    if (!String(fd.get('reason') || '').trim()) return UI.toast('السبب مطلوب', 'err');
    DB.put('adj', { id: C.uid('adj'), packageId: fd.get('packageId'), delta: +fd.get('delta') || 0, reason: fd.get('reason'), by: App.user.id, at: C.now() });
    DB.log(App.user, 'package.adjusted', 'package', fd.get('packageId'), { delta: fd.get('delta'), reason: fd.get('reason') });
    UI.closeModal(); UI.toast('اتعملت التسوية'); App.render();
  });

  /* expenses */
  UI.action('expense.new', function () {
    var cats = ['إيجار', 'مرتبات', 'مواد ومستلزمات', 'كهربا ومياه', 'إعلانات', 'صيانة', 'أخرى'];
    UI.modal({
      title: 'مصروف جديد',
      body: '<form data-form="expense.save"><div class="form-grid">' +
        '<div class="field"><label>البند</label><select class="select" name="category">' + cats.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>المبلغ (ج.م)</label><input class="input" name="amount" type="number" step="0.01" min="0" required></div>' +
        '<div class="field"><label>طريقة الدفع</label><select class="select" name="method">' + Object.keys(M).map(function (k) { return '<option value="' + k + '">' + M[k] + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>التاريخ</label><input class="input" name="date" type="date" value="' + C.todayKey() + '"></div>' +
        '<div class="field full"><label>ملاحظة</label><input class="input" name="note"></div></div></form>',
      footer: '<button class="btn primary" data-act="expense.save.btn">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
  });
  UI.action('expense.save.btn', function () {
    var f = document.querySelector('#modal-host form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  UI.form('expense.save', function (fd) {
    var amt = C.toP(fd.get('amount'));
    if (amt <= 0) return UI.toast('اكتب مبلغ', 'err');
    DB.put('expenses', {
      id: C.uid('exp'), date: C.startOfDayKey(fd.get('date')), category: fd.get('category'),
      amount: amt, method: fd.get('method'), note: String(fd.get('note') || ''), receiptRef: null, createdBy: App.user.id
    });
    DB.log(App.user, 'expense.added', 'expense', null, { amount: amt, category: fd.get('category') });
    UI.closeModal(); UI.toast('اتسجل المصروف'); App.render();
  });
})(typeof window !== 'undefined' ? window : globalThis);
