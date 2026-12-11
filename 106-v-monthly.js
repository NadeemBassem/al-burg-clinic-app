/* v-monthly.js — monthly report (snapshot). */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;
  function pName(id) { var p = DB.get('patients', id); return p ? p.fullName : '—'; }
  function uName(id) { var u = DB.get('users', id); return u ? u.name : '—'; }
  function M(k) { return ({ cash: 'كاش', visa: 'فيزا', instapay: 'إنستاباي', vodafone: 'فودافون كاش', transfer: 'تحويل' })[k] || k; }

  function collectData() {
    return {
      invoices: DB.all('invoices'), lines: DB.all('lines'), payments: DB.all('payments'),
      patients: DB.all('patients'), packages: DB.all('packages'), usage: DB.all('usage'),
      adj: DB.all('adj'), freezes: DB.all('freezes'), appointments: DB.all('appointments'),
      reminders: DB.all('reminders'), expenses: DB.all('expenses'), services: DB.all('services')
    };
  }

  function sec(n, title, summary, tableHtml) {
    return '<div class="rep-sec"><div class="rep-sec-head"><span class="rn">' + n + '</span><h4>' + title + '</h4></div>' +
      '<div class="rep-sec-body">' + (summary ? '<div class="rep-summary">' + summary + '</div>' : '') + tableHtml + '</div></div>';
  }

  var ViewsMonthly = {
    ensureMonthlySnapshot: function () {
      var prev = C.prevMonthKey(C.monthKey(C.now()));
      var exists = DB.first('reports', function (r) { return r.period === prev; });
      if (exists) return;
      var has = DB.all('invoices').some(function (i) { return i.issuedAt && C.monthKey(i.issuedAt) === prev; });
      if (!has) return;
      var snap = C.buildMonthlyReport(collectData(), prev);
      DB.put('reports', { id: C.uid('rep'), period: prev, generatedAt: C.now(), generatedBy: 'auto', snapshot: snap }, { silent: true });
    },

    view: function (ctx) {
      var period = ctx.query.m || C.monthKey(C.now());
      var saved = DB.first('reports', function (r) { return r.period === period; });
      var rep = saved ? saved.snapshot : C.buildMonthlyReport(collectData(), period);
      var s = rep.summary, sess = rep.sessions;

      var html = '<div class="page-head"><div class="ph-text"><h1>التقرير الشهري — ' + C.monthLabel(period) + '</h1>' +
        '<div class="ph-sub">' + (saved ? 'نسخة ثابتة اتولدت ' + C.fmtDT(saved.generatedAt) : 'معاينة حية — لسه ماتحفظتش كنسخة') + '</div></div>' +
        '<div class="page-actions">' +
        '<button class="btn" data-act="rep.prev" data-id="' + C.prevMonthKey(period) + '">' + UI.icon('chevron') + ' الشهر السابق</button>' +
        '<button class="btn" data-act="rep.next" data-id="' + period + '">الشهر التالي ' + UI.icon('arrowLeft') + '</button>' +
        '<button class="btn" data-act="rep.gen" data-id="' + period + '">' + UI.icon('refresh') + ' توليد نسخة</button>' +
        '<button class="btn" data-act="rep.print">' + UI.icon('print') + ' طباعة / PDF</button>' +
        '<button class="btn" data-act="rep.csv" data-id="' + period + '">' + UI.icon('download') + ' CSV</button>' +
        '</div></div>';

      html += '<div class="kpi-strip">' +
        '<div class="kpi"><div class="kl">الإيراد المحصّل</div><div class="kv">' + C.money(s.collected) + '</div><div class="kd">' + rep.summary.invoices + ' فاتورة</div></div>' +
        '<div class="kpi"><div class="kl">الخصومات</div><div class="kv">' + C.money(s.discounts) + '</div><div class="kd">منها عام ' + C.money(s.generalDiscounts) + '</div></div>' +
        '<div class="kpi"><div class="kl">المصاريف</div><div class="kv">' + C.money(s.expenses) + '</div></div>' +
        '<div class="kpi accent"><div class="kl">صافي الشهر</div><div class="kv">' + C.money(s.netProfit) + '</div><div class="kd">محصّل − مصاريف</div></div>' +
        '<div class="kpi"><div class="kl">التزام جلسات</div><div class="kv">' + C.money(sess.liability) + '</div><div class="kd">دين مش إيراد</div></div>' +
        '</div>';

      html += sec(1, 'ملخص الشهر',
        'محصّل ' + C.moneyC(s.collected) + ' من ' + rep.summary.invoices + ' فاتورة، خصومات ' + C.moneyC(s.discounts) + '، و' + s.newPatients + ' مريض جديد.',
        '<table class="mini-table"><tbody>' +
        '<tr><td>الإيراد المحصّل</td><td class="num">' + C.money(s.collected) + '</td></tr>' +
        '<tr><td>الاستردادات</td><td class="num">' + C.money(s.refunds) + '</td></tr>' +
        '<tr><td>عدد الفواتير الصادرة</td><td class="num">' + rep.summary.invoices + '</td></tr>' +
        '<tr><td>إجمالي الخصومات</td><td class="num">' + C.money(s.discounts) + '</td></tr>' +
        '<tr><td>عدد المرضى الجدد</td><td class="num">' + s.newPatients + '</td></tr>' +
        '</tbody></table>');

      html += sec(2, 'الخدمات', 'أعلى خدمة: ' + (rep.services[0] ? rep.services[0].name + ' — ' + C.moneyC(rep.services[0].net) : '—'),
        '<table class="mini-table"><thead><tr><th>الخدمة</th><th class="num">مرات البيع</th><th class="num">الوحدات</th><th class="num">قبل الخصم</th><th class="num">بعد الخصم</th><th class="num">متوسط الوحدة</th></tr></thead><tbody>' +
        (rep.services.length ? rep.services.map(function (x) {
          return '<tr><td>' + UI.esc(x.name) + '</td><td class="num">' + x.count + '</td><td class="num">' + x.units + '</td>' +
            '<td class="num">' + C.money(x.gross) + '</td><td class="num">' + C.money(x.net) + '</td>' +
            '<td class="num">' + C.money(x.units ? Math.round(x.net / x.units) : 0) + '</td></tr>';
        }).join('') : '<tr><td colspan="6" class="muted">مفيش بيع في الشهر ده</td></tr>') + '</tbody></table>');

      html += sec(3, 'الخصومات', 'إجمالي الخصومات ' + C.moneyC(s.discounts) + '، منها خصم عام ' + C.moneyC(s.generalDiscounts) + '.',
        '<div class="small muted">تفصيل مين عمل الخصومات وأسبابها في سجل التغييرات. الفواتير نفسها محفوظة بأرقامها.</div>');

      html += sec(4, 'التحصيل', 'أكبر طريقة دفع: ' + (Object.keys(rep.collections).sort(function (a, b) { return rep.collections[b] - rep.collections[a]; })[0] || '—'),
        '<table class="mini-table"><thead><tr><th>طريقة الدفع</th><th class="num">المبلغ</th></tr></thead><tbody>' +
        (Object.keys(rep.collections).length ? Object.keys(rep.collections).map(function (k) {
          return '<tr><td>' + M(k) + '</td><td class="num">' + C.money(rep.collections[k]) + '</td></tr>';
        }).join('') : '<tr><td colspan="2" class="muted">مفيش تحصيل</td></tr>') + '</tbody></table>');

      html += sec(5, 'المتأخرات', 'إجمالي المتبقي على المرضى ' + C.moneyC(rep.arrears.total) + '.',
        '<table class="mini-table"><thead><tr><th>الفئة</th><th class="num">المبلغ</th></tr></thead><tbody>' +
        '<tr><td>٠–٣٠ يوم</td><td class="num">' + C.money(rep.arrears.buckets.b0) + '</td></tr>' +
        '<tr><td>٣١–٦٠ يوم</td><td class="num">' + C.money(rep.arrears.buckets.b30) + '</td></tr>' +
        '<tr><td>٦١–٩٠ يوم</td><td class="num">' + C.money(rep.arrears.buckets.b60) + '</td></tr>' +
        '<tr><td>أكثر من ٩٠ يوم</td><td class="num">' + C.money(rep.arrears.buckets.b60p) + '</td></tr></tbody></table>');

      html += sec(6, 'الجلسات', sess.used + ' جلسة اتستهلكت من ' + sess.sold + ' جلسة مبيعة. الرصيد المتبقي ' + sess.remaining + ' جلسة.',
        '<table class="mini-table"><tbody>' +
        '<tr><td>جلسات مبيعة في باكدجات</td><td class="num">' + sess.sold + '</td></tr>' +
        '<tr><td>جلسات مستهلكة</td><td class="num">' + sess.used + '</td></tr>' +
        '<tr><td>الجلسات الفاضلة آخر الشهر</td><td class="num">' + sess.remaining + '</td></tr>' +
        '<tr><td>نسبة الاستهلاك</td><td class="num">' + sess.consumption + '%</td></tr>' +
        '<tr><td>باكدجات خلصت</td><td class="num">' + sess.packagesDone + '</td></tr>' +
        '</tbody></table>');

      html += sec(7, 'المرضى', rep.patients.new + ' مريض جديد في الشهر.', '<div class="small muted">تفصيل المرضى النشطين والمنقطعين في قايمة المتابعة.</div>');

      var docRows = Object.keys(rep.doctors).map(function (k) { return { name: uName(k), d: rep.doctors[k] }; });
      html += sec(8, 'الدكاترة', docRows.length + ' دكتور ليهم نشاط في الشهر.',
        '<table class="mini-table"><thead><tr><th>الدكتور</th><th class="num">الجلسات</th><th class="num">الإيراد المرتبط</th><th class="num">خصومات</th></tr></thead><tbody>' +
        (docRows.length ? docRows.map(function (r) {
          return '<tr><td>' + UI.esc(r.name) + '</td><td class="num">' + r.d.sessions + '</td><td class="num">' + C.money(r.d.revenue) + '</td><td class="num">' + C.money(r.d.discounts) + '</td></tr>';
        }).join('') : '<tr><td colspan="4" class="muted">—</td></tr>') + '</tbody></table>');

      html += sec(9, 'التذكيرات والمواعيد', rep.reminders.sent + ' تذكير اتبعت، ' + rep.reminders.late + ' متأخر، و' + rep.reminders.noShow + ' غياب.',
        '<table class="mini-table"><tbody>' +
        '<tr><td>تذكيرات اتبعت</td><td class="num">' + rep.reminders.sent + '</td></tr>' +
        '<tr><td>تذكيرات متأخرة</td><td class="num">' + rep.reminders.late + '</td></tr>' +
        '<tr><td>مواعيد تمت</td><td class="num">' + rep.reminders.completed + '</td></tr>' +
        '<tr><td>غياب (no-show)</td><td class="num">' + rep.reminders.noShow + '</td></tr>' +
        '</tbody></table>');

      var cats = Object.keys(rep.expenses.byCategory);
      html += sec(10, 'المصاريف وصافي الربح', 'مصاريف ' + C.moneyC(rep.expenses.total) + '، صافي ' + C.moneyC(s.netProfit) + '.',
        '<table class="mini-table"><thead><tr><th>البند</th><th class="num">المبلغ</th></tr></thead><tbody>' +
        (cats.length ? cats.map(function (k) { return '<tr><td>' + UI.esc(k) + '</td><td class="num">' + C.money(rep.expenses.byCategory[k]) + '</td></tr>'; }).join('') : '<tr><td colspan="2" class="muted">مفيش مصاريف</td></tr>') +
        '<tr><td><b>الإجمالي</b></td><td class="num"><b>' + C.money(rep.expenses.total) + '</b></td></tr>' +
        '<tr><td><b>صافي الشهر</b></td><td class="num"><b>' + C.money(s.netProfit) + '</b></td></tr></tbody></table>');

      html += sec(11, 'التزام الجلسات', 'قيمة الجلسات المبيعة اللي لسه ماتعملتش ' + C.moneyC(sess.liability) + ' — ده دين عليك مش إيراد.',
        '<div class="small muted">الرقم = مجموع الجلسات الفاضلة في الباكدجات المفتوحة × سعر الجلسة وقت البيع. من غير الرقم ده، الشهر اللي فيه بيع كبير بيبان أحسن شهر في تاريخ العيادة.</div>');

      return { title: 'التقرير الشهري', sub: C.monthLabel(period), html: html };
    }
  };

  root.ViewsMonthly = ViewsMonthly;
  App.register('/reports', { perm: 'reports.view', render: ViewsMonthly.view });

  UI.action('rep.prev', function (p) { App.go('/reports?m=' + p); });
  UI.action('rep.next', function (p) {
    var next = p.split('-');
    var y = +next[0], m = +next[1];
    var nx = m === 12 ? (y + 1) + '-01' : y + '-' + (m < 9 ? '0' : '') + (m + 1);
    App.go('/reports?m=' + nx);
  });
  UI.action('rep.gen', function (period) {
    var snap = C.buildMonthlyReport(collectData(), period);
    var existing = DB.first('reports', function (r) { return r.period === period; });
    DB.put('reports', {
      id: existing ? existing.id : C.uid('rep'), period: period,
      generatedAt: C.now(), generatedBy: App.user.id, snapshot: snap
    }, { silent: true });
    DB.log(App.user, 'report.generated', 'report', period, {});
    UI.toast('اتولدت نسخة ثابتة للتقرير');
    App.render();
  });
  UI.action('rep.print', function () { window.print(); });
  UI.action('rep.csv', function (period) {
    var rep = C.buildMonthlyReport(collectData(), period);
    var rows = [['التقرير الشهري', C.monthLabel(period)], ['الإيراد المحصّل', C.money(rep.summary.collected)], ['الخصومات', C.money(rep.summary.discounts)], ['المصاريف', C.money(rep.summary.expenses)], ['صافي الشهر', C.money(rep.summary.netProfit)], []];
    rows.push(['الخدمة', 'مرات البيع', 'الوحدات', 'قبل الخصم', 'بعد الخصم']);
    rep.services.forEach(function (s) { rows.push([s.name, s.count, s.units, C.money(s.gross), C.money(s.net)]); });
    rows.push([]);
    rows.push(['طريقة الدفع', 'المبلغ']);
    Object.keys(rep.collections).forEach(function (k) { rows.push([M(k), C.money(rep.collections[k])]); });
    UI.csv('monthly-' + period + '.csv', rows);
  });
})(typeof window !== 'undefined' ? window : globalThis);
