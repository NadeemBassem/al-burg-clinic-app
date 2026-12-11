/* v-reports.js — home screens + doctor dashboard. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;
  function pName(id) { var p = DB.get('patients', id); return p ? p.fullName : '—'; }
  function uName(id) { var u = DB.get('users', id); return u ? u.name : '—'; }
  function svcName(id) { var s = DB.get('services', id); return s ? s.name : '—'; }

  function todayStats() {
    var start = C.startOfDayKey(C.todayKey()), end = start + 86400000;
    var appts = DB.all('appointments').filter(function (a) { return a.startsAt >= start && a.startsAt < end; });
    var pays = DB.all('payments').filter(function (p) { return p.paidAt >= start && p.paidAt < end && p.direction !== 'out'; });
    var collected = pays.reduce(function (s, p) { return s + p.amount; }, 0);
    var rems = DB.all('reminders').filter(function (r) { return r.status === 'pending'; });
    var queue = appts.filter(function (a) { return a.walkIn && (a.status === 'arrived' || a.status === 'scheduled'); });
    return {
      appts: appts, collected: collected,
      completed: appts.filter(function (a) { return a.status === 'completed'; }).length,
      upcoming: appts.filter(function (a) { return a.startsAt >= C.now() && a.status !== 'completed' && a.status !== 'cancelled'; }),
      reminders: rems, queue: queue
    };
  }

  var ViewsReports = {
    home: function () {
      var u = App.user;
      var st = todayStats();
      var month = C.monthKey(C.now());
      var mr = C.monthRange(month);
      var monthPays = DB.all('payments').filter(function (p) { return p.paidAt >= mr[0] && p.paidAt < mr[1] && p.direction !== 'out'; });
      var monthTotal = monthPays.reduce(function (s, p) { return s + p.amount; }, 0);
      var newPatients = DB.all('patients').filter(function (p) { return p.createdAt >= mr[0]; }).length;
      var dueTotal = DB.all('invoices').reduce(function (s, i) {
        return (i.status === 'draft' || i.status === 'cancelled') ? s : s + C.invoiceDue(i, DB.all('payments'));
      }, 0);
      var usage = DB.all('usage'), adj = DB.all('adj'), fr = DB.all('freezes');
      var nearEnd = DB.all('packages').filter(function (p) {
        var b = C.pkgBalance(p, usage, adj, fr);
        return b > 0 && b <= 2 && C.pkgStatus(p, usage, adj, fr) === 'active';
      });

      var html = '<div class="today-bar"><div class="date-chip">' + UI.icon('calendar') + C.weekday(C.now()) + ' — ' + C.fmtDate(C.now()) + '</div>' +
        '<div class="date-chip">' + UI.icon('clock') + C.fmtTime(C.now()) + '</div>' +
        '<div class="grow"></div>' +
        (App.can('invoice.create') ? '<button class="btn sm primary" data-act="invoice.new">' + UI.icon('receipt') + ' فاتورة</button>' : '') +
        (App.can('appointments.manage') ? '<button class="btn sm" data-act="appt.new">' + UI.icon('calendar') + ' حجز</button>' : '') +
        '</div>';

      html += '<div class="kpi-strip">' +
        '<div class="kpi"><div class="kl">مواعيد النهاردة</div><div class="kv">' + st.appts.length + '</div><div class="kd">' + st.completed + ' تمت</div></div>' +
        '<div class="kpi accent"><div class="kl">محصّل النهاردة</div><div class="kv">' + C.money(st.collected) + '</div><div class="kd">ج.م</div></div>' +
        '<div class="kpi"><div class="kl">تذكيرات مستحقة</div><div class="kv">' + st.reminders.length + '</div><div class="kd">في الطابور</div></div>' +
        '<div class="kpi"><div class="kl">متبقي على المرضى</div><div class="kv" style="color:var(--red)">' + C.money(dueTotal) + '</div><div class="kd">إجمالي المفتوح</div></div>' +
        '<div class="kpi"><div class="kl">باكدجات قربت تخلص</div><div class="kv">' + nearEnd.length + '</div><div class="kd">رصيد ٢ أو أقل</div></div>' +
        '</div>';

      html += '<div class="grid split-2-1"><div class="stack">';

      // today's schedule
      html += '<div class="card"><div class="card-head"><h3>مواعيد النهاردة</h3><div class="grow"></div><a class="small" href="#/appointments">كل المواعيد ←</a></div><div class="card-body tight">' +
        (st.appts.length ? st.appts.sort(function (a, b) { return a.startsAt - b.startsAt; }).map(function (a) {
          var s = C.APPT_STATUS[a.status];
          return '<div class="appt-row"><div class="appt-time">' + C.fmtTime(a.startsAt) + '</div>' +
            '<div class="appt-main"><div class="appt-name">' + UI.esc(pName(a.patientId)) + (a.walkIn ? ' <span class="badge gray" style="font-size:10px">بدون ميعاد</span>' : '') + '</div>' +
            '<div class="appt-svc">' + UI.esc(svcName(a.serviceId)) + ' · ' + UI.esc(uName(a.doctorId)) + '</div></div>' +
            '<div class="appt-side">' + UI.badge(s.label, s.cls) + '<button class="btn sm" data-act="appt.open" data-id="' + a.id + '">إدارة</button></div></div>';
        }).join('') : UI.empty('calendar', 'مفيش مواعيد النهاردة', '')) +
        '</div></div>';

      // packages near end
      if (nearEnd.length) {
        html += '<div class="card"><div class="card-head"><h3>باكدجات قربت تخلص</h3><div class="grow"></div><span class="badge amber">' + nearEnd.length + '</span></div><div class="card-body tight">' +
          '<table class="mini-table"><thead><tr><th>المريض</th><th>الخدمة</th><th class="num">الرصيد</th><th></th></tr></thead><tbody>' +
          nearEnd.map(function (p) {
            return '<tr><td>' + UI.esc(pName(p.patientId)) + '</td><td>' + UI.esc(svcName(p.serviceId)) + '</td>' +
              '<td class="num"><b style="color:var(--red)">' + C.pkgBalance(p, usage, adj, fr) + '</b></td>' +
              '<td><button class="btn sm ghost" data-act="patient.open" data-id="' + p.patientId + '">الملف</button></td></tr>';
          }).join('') + '</tbody></table></div></div>';
      }
      html += '</div><div class="stack">';

      // reminders
      html += '<div class="card"><div class="card-head"><h3>تذكيرات مستحقة</h3><div class="grow"></div><a class="small" href="#/reminders">الطابور ←</a></div><div class="card-body tight">' +
        (st.reminders.length ? st.reminders.slice(0, 6).map(function (r) {
          return '<div class="list-item" style="padding:8px 12px"><span class="tl-dot ' + (r.dueAt < C.now() ? 'gray' : 'green') + '"></span>' +
            '<div class="li-main"><div class="li-t">' + UI.esc(pName(r.patientId)) + '</div>' +
            '<div class="li-s">' + (r.type.indexOf('appointment') === 0 ? 'تذكير موعد' : r.type === 'installment_overdue' ? 'قسط متأخر' : 'قسط قريب') + ' · ' + C.fmtDateShort(r.dueAt) + '</div></div></div>';
        }).join('') : '<div class="card-body muted small">مفيش تذكيرات مستحقة.</div>') + '</div></div>';

      // month snapshot
      html += '<div class="card"><div class="card-head"><h3>الشهر الحالي</h3></div><div class="card-body">' +
        '<div class="totals-line"><span class="tl">محصّل</span><span class="tv">' + C.moneyC(monthTotal) + '</span></div>' +
        '<div class="totals-line"><span class="tl">مرضى جدد</span><span class="tv">' + newPatients + '</span></div>' +
        '<div class="totals-line"><span class="tl">جلسات اتسجلت</span><span class="tv">' + DB.all('usage').filter(function (x) { return x.usedAt >= mr[0]; }).length + '</span></div>' +
        (App.can('reports.view') ? '<a class="btn sm block mt2" href="#/reports">التقرير الشهري</a>' : '') +
        '</div></div>';

      html += '</div></div>';
      return { title: 'الرئيسية', sub: C.ROLE_LABEL[u.role] + ' — ' + u.name, html: html };
    },

    dashboard: function (ctx) {
      var period = ctx.query.p || 'month';
      var range;
      if (period === 'week') range = [C.startOfDayKey(C.dayKey(C.addDays(C.now(), -6))), C.now() + 86400000];
      else if (period === '30') range = [C.addDays(C.now(), -30), C.now() + 86400000];
      else range = C.monthRange(C.monthKey(C.now()));
      var inR = function (ts) { return ts >= range[0] && ts < range[1]; };

      var svcFilter = ctx.query.svc || '';
      var docFilter = ctx.query.doc || (App.user.role === 'doctor' ? '' : '');
      var payFilter = ctx.query.pay || '';

      var invs = DB.all('invoices').filter(function (i) { return i.status !== 'draft' && inR(i.issuedAt) && (!docFilter || i.doctorId === docFilter); });
      var pays = DB.all('payments');
      var lines = [];
      invs.forEach(function (i) {
        DB.all('lines').filter(function (l) { return l.invoiceId === i.id && !l.deletedAt; }).forEach(function (l) { lines.push({ l: l, inv: i }); });
      });
      if (svcFilter) lines = lines.filter(function (x) { return x.l.serviceId === svcFilter; });

      var bySvc = {};
      lines.forEach(function (x) {
        var k = x.l.serviceId || 'other';
        if (!bySvc[k]) bySvc[k] = { name: x.l.description, count: 0, units: 0, gross: 0, net: 0, disc: 0 };
        var c = C.computeLine(x.l);
        bySvc[k].count++; bySvc[k].units += x.l.qty;
        bySvc[k].gross += c.grossTotal; bySvc[k].net += c.lineTotal; bySvc[k].disc += c.dAmount * x.l.qty;
      });
      var svcRows = Object.keys(bySvc).map(function (k) { return bySvc[k]; }).sort(function (a, b) { return b.net - a.net; });
      var maxNet = svcRows.length ? svcRows[0].net : 1;

      var collected = pays.filter(function (p) { return p.direction !== 'out' && inR(p.paidAt); }).reduce(function (s, p) { return s + p.amount; }, 0);
      var sessions = DB.all('usage').filter(function (x) { return inR(x.usedAt); }).length;
      var apptCount = DB.all('appointments').filter(function (a) { return inR(a.startsAt) && a.status !== 'cancelled'; }).length;
      var newP = DB.all('patients').filter(function (p) { return inR(p.createdAt); }).length;

      var html = '<div class="page-head"><div class="ph-text"><h1>داشبورد الدكتور</h1>' +
        '<div class="ph-sub">الأرقام دي كلها بترجع لفاتورة أو جلسة مسجلة — السعر اللي كان ساعتها، مش سعر النهاردة</div></div>' +
        '<div class="page-actions"><div class="seg">' +
        [['week', 'الأسبوع'], ['month', 'الشهر'], ['30', '٣٠ يوم']].map(function (o) {
          return '<button data-act="dash.period" data-id="' + o[0] + '" class="' + (period === o[0] ? 'on' : '') + '">' + o[1] + '</button>';
        }).join('') + '</div>' +
        '<button class="btn" data-act="dash.csv">' + UI.icon('download') + ' CSV</button></div></div>';

      html += '<div class="kpi-strip">' +
        '<div class="kpi"><div class="kl">الإيراد المحصّل</div><div class="kv">' + C.money(collected) + '</div><div class="kd">من الدفعات</div></div>' +
        '<div class="kpi"><div class="kl">فواتير صادرة</div><div class="kv">' + invs.length + '</div></div>' +
        '<div class="kpi"><div class="kl">جلسات اتسجلت</div><div class="kv">' + sessions + '</div><div class="kd">من رصيد الباكدجات</div></div>' +
        '<div class="kpi"><div class="kl">مواعيد</div><div class="kv">' + apptCount + '</div></div>' +
        '<div class="kpi"><div class="kl">مرضى جدد</div><div class="kv">' + newP + '</div></div>' +
        '</div>';

      html += '<div class="grid split-2-1"><div class="stack">';
      html += '<div class="card"><div class="card-head"><h3>أداء الخدمات</h3><div class="grow"></div>' +
        '<select class="select" id="dash-svc" style="width:auto;min-width:150px"><option value="">كل الخدمات</option>' +
        DB.all('services').map(function (s) { return '<option value="' + s.id + '" ' + (svcFilter === s.id ? 'selected' : '') + '>' + UI.esc(s.name) + '</option>'; }).join('') +
        '</select></div><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr>' +
        '<th>الخدمة</th><th class="num">مرات البيع</th><th class="num">الوحدات</th><th class="num">قبل الخصم</th><th class="num">بعد الخصم</th><th class="num">متوسط السعر الفعلي</th>' +
        '</tr></thead><tbody>' + (svcRows.length ? svcRows.map(function (r) {
          return '<tr><td><div class="t-name">' + UI.esc(r.name) + '</div><div class="bar-track" style="width:120px;margin-top:4px"><div class="bar-fill" style="width:' + Math.round(r.net / maxNet * 100) + '%"></div></div></td>' +
            '<td class="num">' + r.count + '</td><td class="num">' + r.units + '</td>' +
            '<td class="num">' + C.money(r.gross) + '</td><td class="num"><b>' + C.money(r.net) + '</b></td>' +
            '<td class="num">' + C.money(r.units ? Math.round(r.net / r.units) : 0) + '</td></tr>';
        }).join('') : '<tr><td colspan="6">' + UI.empty('chart', 'مفيش بيانات في الفترة دي') + '</td></tr>') +
        '</tbody></table></div></div></div>';

      // patients & services
      var rows = [];
      invs.forEach(function (inv) {
        DB.all('lines').filter(function (l) { return l.invoiceId === inv.id && !l.deletedAt; }).forEach(function (l) {
          if (svcFilter && l.serviceId !== svcFilter) return;
          var paid = C.invoicePaid(pays, inv.id);
          var st = paid >= inv.total ? 'مدفوعة' : paid > 0 ? 'جزئي' : 'غير مدفوعة';
          if (payFilter && st !== payFilter) return;
          rows.push({ patient: pName(inv.patientId), patientId: inv.patientId, service: l.description, at: inv.issuedAt, price: l.netUnit, qty: l.qty, inv: inv.number, status: st, doctor: uName(inv.doctorId) });
        });
      });
      rows.sort(function (a, b) { return b.at - a.at; });

      html += '<div class="card"><div class="card-head"><h3>المرضى والخدمات</h3><div class="grow"></div>' +
        '<select class="select" id="dash-pay" style="width:auto;min-width:130px"><option value="">كل حالات الدفع</option>' +
        ['مدفوعة', 'جزئي', 'غير مدفوعة'].map(function (s) { return '<option ' + (payFilter === s ? 'selected' : '') + '>' + s + '</option>'; }).join('') +
        '</select></div><div class="card-body tight"><div class="table-wrap"><table class="t compact"><thead><tr>' +
        '<th>المريض</th><th>الخدمة</th><th>التاريخ</th><th class="num">السعر وقتها</th><th>الفاتورة</th><th>الدفع</th>' +
        '</tr></thead><tbody>' + (rows.length ? rows.slice(0, 40).map(function (r) {
          return '<tr><td class="clickable" data-act="patient.open" data-id="' + r.patientId + '"><div class="t-name">' + UI.esc(r.patient) + '</div></td>' +
            '<td>' + UI.esc(r.service) + (r.qty > 1 ? ' × ' + r.qty : '') + '</td>' +
            '<td>' + C.fmtDateShort(r.at) + '</td><td class="num">' + C.money(r.price) + '</td>' +
            '<td>' + UI.esc(r.inv) + '</td><td>' + UI.badge(r.status, r.status === 'مدفوعة' ? 'green' : r.status === 'جزئي' ? 'amber' : 'red') + '</td></tr>';
        }).join('') : '<tr><td colspan="6">' + UI.empty('users', 'مفيش صفوف') + '</td></tr>') +
        '</tbody></table></div></div></div>';
      html += '</div><div class="stack">';

      var top = DB.all('invoices').filter(function (i) { return i.status !== 'cancelled' && i.status !== 'draft'; })
        .map(function (i) { return { inv: i, due: C.invoiceDue(i, pays) }; })
        .filter(function (x) { return x.due > 0; }).sort(function (a, b) { return b.due - a.due; }).slice(0, 6);

      html += '<div class="card"><div class="card-head"><h3>أكبر متأخرات</h3></div><div class="card-body tight">' +
        (top.length ? top.map(function (x) {
          return '<div class="list-item" style="padding:8px 12px"><div class="li-main"><div class="li-t">' + UI.esc(pName(x.inv.patientId)) + '</div>' +
            '<div class="li-s">' + UI.esc(x.inv.number) + ' · ' + C.fmtDateShort(x.inv.issuedAt) + '</div></div>' +
            '<div class="li-r" style="color:var(--red)">' + C.money(x.due) + '</div></div>';
        }).join('') : '<div class="card-body muted small">مفيش متأخرات.</div>') + '</div></div>';

      html += '<div class="card"><div class="card-head"><h3>ملاحظة مهمة</h3></div><div class="card-body small muted">' +
        'الداشبورد بيقرا من اللي اتسجل. جلسة اتعملت ومحدش سجلها في النظام مابتظهرش في أي رقم — عشان كده تسجيل الجلسة وتسجيل الدفعة هو اللي بيخلي الأرقام صح.' +
        '</div></div>';
      html += '</div></div>';

      return { title: 'داشبورد الدكتور', sub: period === 'month' ? C.monthLabel(C.monthKey(C.now())) : period === 'week' ? 'آخر ٧ أيام' : 'آخر ٣٠ يوم', html: html, after: 'dash' };
    }
  };

  root.ViewsReports = ViewsReports;

  App.register('/', { render: ViewsReports.home });
  App.register('/dashboard', { perm: 'reports.view', render: ViewsReports.dashboard });

  UI.action('dash.period', function (p) {
    var q = App.parseHash().query;
    App.go('/dashboard?p=' + p + (q.svc ? '&svc=' + q.svc : '') + (q.pay ? '&pay=' + q.pay : ''));
  });
  UI.action('dash.csv', function () {
    var rows = [['المريض', 'الخدمة', 'التاريخ', 'السعر', 'الكمية', 'الفاتورة', 'الدفع', 'الدكتور']];
    var pays = DB.all('payments');
    DB.all('invoices').filter(function (i) { return i.status !== 'draft' && i.status !== 'cancelled'; }).forEach(function (inv) {
      var paid = C.invoicePaid(pays, inv.id);
      var st = paid >= inv.total ? 'مدفوعة' : paid > 0 ? 'جزئي' : 'غير مدفوعة';
      DB.all('lines').filter(function (l) { return l.invoiceId === inv.id && !l.deletedAt; }).forEach(function (l) {
        rows.push([pName(inv.patientId), l.description, C.fmtDateShort(inv.issuedAt), C.money(l.netUnit), l.qty, inv.number, st, uName(inv.doctorId)]);
      });
    });
    UI.csv('doctor-dashboard.csv', rows);
  });

  document.addEventListener('change', function (e) {
    if (!e.target) return;
    if (e.target.id === 'dash-svc' || e.target.id === 'dash-pay') {
      var q = App.parseHash().query;
      App.go('/dashboard?p=' + (q.p || 'month') + '&svc=' + (document.getElementById('dash-svc') ? document.getElementById('dash-svc').value : (q.svc || '')) +
        '&pay=' + encodeURIComponent(document.getElementById('dash-pay') ? document.getElementById('dash-pay').value : (q.pay || '')));
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
