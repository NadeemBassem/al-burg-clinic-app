/* v-appointments.js — calendar, booking, walk-in queue. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;

  function doctors() { return DB.all('users').filter(function (u) { return u.role === 'doctor' && u.isActive; }); }
  function services() { return DB.all('services').filter(function (s) { return s.isActive; }); }
  function svcName(id) { var s = DB.get('services', id); return s ? s.name : '—'; }
  function userName(id) { var u = DB.get('users', id); return u ? u.name : '—'; }
  function patientName(id) { var p = DB.get('patients', id); return p ? p.fullName : '—'; }

  function apptRow(a) {
    var st = C.APPT_STATUS[a.status] || C.APPT_STATUS.scheduled;
    return '<div class="appt-row"><div class="appt-time">' + C.fmtTimeHtml(a.startsAt) + '</div>' +
      '<div class="appt-main"><div class="appt-name">' + UI.esc(patientName(a.patientId)) +
      (a.walkIn ? ' <span class="badge gray" style="font-size:10px">بدون ميعاد</span>' : '') +
      (a.packageId ? ' <span class="badge green" style="font-size:10px">باكدج</span>' : '') + '</div>' +
      '<div class="appt-svc">' + UI.esc(svcName(a.serviceId)) + ' · ' + UI.esc(userName(a.doctorId)) + (a.notes ? ' · ' + UI.esc(a.notes) : '') + '</div></div>' +
      '<div class="appt-side">' + UI.badge(st.label, st.cls) +
      '<button class="btn sm" data-act="appt.open" data-id="' + a.id + '">إدارة</button></div></div>';
  }

  var ViewsAppointments = {
    list: function (ctx) {
      var day = ctx.query.d || C.todayKey();
      var docFilter = ctx.query.doc || '';
      var start = C.startOfDayKey(day), end = start + 86400000;
      var list = DB.all('appointments').filter(function (a) {
        return a.startsAt >= start && a.startsAt < end && (!docFilter || a.doctorId === docFilter);
      }).sort(function (a, b) { return a.startsAt - b.startsAt; });

      var weekStart = start - C.weekdayIndex(start) * 86400000;
      var strip = '';
      for (var i = 0; i < 7; i++) {
        var dts = weekStart + i * 86400000;
        var dk = C.dayKey(dts);
        var cnt = DB.all('appointments').filter(function (a) { return C.dayKey(a.startsAt) === dk && a.status !== 'cancelled'; }).length;
        strip += '<div class="day-pill ' + (dk === day ? 'on' : '') + '" data-act="appt.goday" data-id="' + dk + '">' +
          '<div class="dp-d">' + C.AR_DAYS[C.weekdayIndex(dts)].replace('ال', '') + '</div>' +
          '<div class="dp-n">' + (+dk.slice(8)) + '</div><div class="dp-c">' + (cnt ? cnt + ' موعد' : '—') + '</div></div>';
      }

      var html = '<div class="page-head"><div class="ph-text"><h1>المواعيد</h1>' +
        '<div class="ph-sub">' + C.weekday(start) + ' — ' + C.fmtDate(start) + ' · ' + C.num(list.length) + ' موعد</div></div>' +
        '<div class="page-actions">' +
        (App.can('appointments.manage') ? '<button class="btn" data-act="appt.series">' + UI.icon('refresh') + ' حجز سلسلة</button>' : '') +
        (App.can('appointments.manage') ? '<button class="btn primary" data-act="appt.new">' + UI.icon('plus') + ' حجز موعد</button>' : '') +
        '</div></div>';

      html += '<div class="week-strip">' + strip + '</div>';
      html += '<div class="row mb2" style="gap:8px">' +
        '<button class="btn sm ghost" data-act="appt.goday" data-id="' + C.dayKey(start - 86400000) + '">' + UI.icon('chevron') + ' اليوم السابق</button>' +
        '<button class="btn sm ghost" data-act="appt.goday" data-id="' + C.todayKey() + '">النهاردة</button>' +
        '<button class="btn sm ghost" data-act="appt.goday" data-id="' + C.dayKey(start + 86400000) + '">اليوم التالي ' + UI.icon('arrowLeft') + '</button>' +
        '<div class="grow"></div>' +
        '<select class="select" style="width:auto;min-width:170px" data-act="appt.docfilter" id="docfilter">' +
          '<option value="">كل الدكاترة</option>' + doctors().map(function (d) {
            return '<option value="' + d.id + '" ' + (docFilter === d.id ? 'selected' : '') + '>' + UI.esc(d.name) + '</option>';
          }).join('') + '</select></div>';

      var groups = {};
      list.forEach(function (a) { (groups[a.doctorId] = groups[a.doctorId] || []).push(a); });
      var cols = Object.keys(groups).map(function (did) {
        return '<div class="card"><div class="card-head"><h3>' + UI.esc(userName(did)) + '</h3><div class="grow"></div>' +
          '<span class="small muted">' + groups[did].length + ' موعد</span></div><div class="card-body tight">' +
          groups[did].map(apptRow).join('') + '</div></div>';
      }).join('');
      html += cols ? '<div class="day-cols">' + cols + '</div>'
        : '<div class="card"><div class="card-body">' + UI.empty('calendar', 'مفيش مواعيد في اليوم ده', 'تقدر تحجز موعد جديد أو تضيف كشف بدون ميعاد.', App.can('appointments.manage') ? '<button class="btn primary" data-act="appt.new">حجز موعد</button>' : '') + '</div></div>';

      if (ctx.query.new === '1' && App.can('appointments.manage')) setTimeout(function () { ViewsAppointments.openForm(); }, 30);
      return { title: 'المواعيد', sub: C.fmtDate(start), html: html };
    },

    queue: function (ctx) {
      var today = C.todayKey();
      var q = DB.all('appointments').filter(function (a) { return a.walkIn && C.dayKey(a.startsAt) === today; })
        .sort(function (a, b) { return (a.queueNo || 0) - (b.queueNo || 0); });
      var waiting = q.filter(function (a) { return a.status === 'arrived' || a.status === 'scheduled'; });
      var done = q.filter(function (a) { return a.status === 'completed'; });
      var nextNo = q.reduce(function (m, a) { return Math.max(m, a.queueNo || 0); }, 0) + 1;

      var html = '<div class="page-head"><div class="ph-text"><h1>طابور الكشف بدون ميعاد</h1>' +
        '<div class="ph-sub">' + C.weekday(C.now()) + ' — ' + C.fmtDate(C.now()) + ' · ' + waiting.length + ' مستني</div></div>' +
        '<div class="page-actions">' + (App.can('appointments.manage') ? '<button class="btn primary" data-act="queue.add">' + UI.icon('plus') + ' إضافة للطابور</button>' : '') + '</div></div>';

      html += '<div class="grid split-2-1"><div class="card"><div class="card-head"><h3>المستنيين دلوقتي</h3><div class="grow"></div>' +
        '<span class="badge amber">' + waiting.length + ' في الانتظار</span></div><div class="card-body tight">' +
        (waiting.length ? waiting.map(function (a) {
          var mins = Math.max(0, Math.round((C.now() - a.startsAt) / 60000));
          return '<div class="queue-item waiting"><div class="queue-no">' + a.queueNo + '</div>' +
            '<div class="grow"><div class="t-name">' + UI.esc(patientName(a.patientId)) + '</div>' +
            '<div class="t-sub">' + UI.esc(svcName(a.serviceId)) + ' · ' + UI.esc(userName(a.doctorId)) + ' · مستني من ' + mins + ' دقيقة</div></div>' +
            '<button class="btn sm primary" data-act="appt.open" data-id="' + a.id + '">بدء الكشف</button></div>';
        }).join('') : UI.empty('queue', 'الطابور فاضي', 'أي مريض بييجي بدون ميعاد يتضاف هنا وياخد رقم دور.')) +
        '</div></div>' +
        '<div class="stack"><div class="card"><div class="card-head"><h3>اتعملوا النهاردة</h3></div><div class="card-body tight">' +
        (done.length ? done.map(function (a) {
          return '<div class="queue-item done"><div class="queue-no">' + a.queueNo + '</div><div class="grow"><div class="t-name">' + UI.esc(patientName(a.patientId)) + '</div>' +
            '<div class="t-sub">' + C.fmtTime(a.startsAt) + ' · ' + UI.esc(svcName(a.serviceId)) + '</div></div>' + UI.badge('تمت', 'green') + '</div>';
        }).join('') : '<div class="card-body muted small">لسه محدش خلص.</div>') +
        '</div></div>' +
        '<div class="card"><div class="card-head"><h3>ملاحظة</h3></div><div class="card-body small muted">الكشف بدون ميعاد بيتسجل وبيتحاسب زي أي موعد، بس بيتحسب في التقرير إنه كشف عشوائي عشان تعرف حجمه.</div></div>' +
        '</div></div>';

      ViewsAppointments._nextQueueNo = nextNo;
      return { title: 'طابور الكشف', sub: '', html: html };
    },

    openForm: function (opts) {
      opts = opts || {};
      var svcList = services();
      var docs = doctors();
      var dfltDoc = App.user.role === 'doctor' ? App.user.id : (docs[0] || {}).id;
      UI.modal({
        title: opts.walkIn ? 'كشف بدون ميعاد' : 'حجز موعد',
        size: 'wide',
        body: '<form data-form="appt.save" id="appt-form">' +
          '<input type="hidden" name="walkIn" value="' + (opts.walkIn ? '1' : '') + '">' +
          '<div class="form-grid">' +
          '<div class="field full"><label>المريض *</label><select class="select" name="patientId" id="ap-patient" required>' +
            '<option value="">— اختار المريض —</option>' +
            DB.all('patients').sort(function (a, b) { return a.fullName.localeCompare(b.fullName, 'ar'); }).map(function (p) {
              return '<option value="' + p.id + '" ' + (opts.patientId === p.id ? 'selected' : '') + '>' + UI.esc(p.fullName) + ' — ' + UI.esc(UI.fmtPhone(p.phone)) + '</option>';
            }).join('') + '</select></div>' +
          '<div class="field"><label>الدكتور</label><select class="select" name="doctorId" id="ap-doc">' + docs.map(function (d) {
            return '<option value="' + d.id + '" ' + (d.id === dfltDoc ? 'selected' : '') + '>' + UI.esc(d.name) + '</option>';
          }).join('') + '</select></div>' +
          '<div class="field"><label>الخدمة</label><select class="select" name="serviceId" id="ap-svc">' + svcList.map(function (s) {
            var pr = C.currentPrice(DB.all('prices'), s.id);
            return '<option value="' + s.id + '">' + UI.esc(s.name) + ' — ' + (pr ? C.money(pr.price) + ' ج.م' : 'بدون سعر') + '</option>';
          }).join('') + '</select></div>' +
          '<div class="field"><label>التاريخ</label><input class="input" type="date" name="date" id="ap-date" value="' + (opts.date || C.todayKey()) + '"></div>' +
          '<div class="field"><label>الوقت</label><input class="input" type="time" name="time" id="ap-time" value="' + (opts.time || '10:00') + '"></div>' +
          '<div class="field"><label>المدة (دقيقة)</label><input class="input" type="number" name="durationMin" id="ap-dur" value="30" min="5" step="5"></div>' +
          '<div class="field full"><label>ملاحظة</label><input class="input" name="notes" placeholder="اختياري"></div>' +
          '</div></form>',
        footer: '<button class="btn primary" data-act="appt.save">' + UI.icon('check') + ' حفظ الحجز</button><button class="btn ghost" data-close="1">إلغاء</button>'
      });
      var svcSel = document.getElementById('ap-svc');
      var dur = document.getElementById('ap-dur');
      if (svcSel && dur) svcSel.onchange = function () {
        var s = DB.get('services', svcSel.value);
        if (s) dur.value = s.durationMin;
      };
    }
  };

  root.ViewsAppointments = ViewsAppointments;

  App.register('/appointments', { perm: 'patients.view', render: ViewsAppointments.list });
  App.register('/queue', { perm: 'patients.view', render: ViewsAppointments.queue });

  UI.action('appt.goday', function (d) { App.go('/appointments?d=' + d); });
  UI.action('appt.docfilter', function () {});
  UI.action('appt.new', function (pid) {
    var valid = pid && DB.get('patients', pid) ? pid : '';
    ViewsAppointments.openForm({ patientId: valid });
  });
  UI.action('appt.series', function () {
    var docs = doctors();
    UI.modal({
      title: 'حجز سلسلة جلسات',
      body: '<form data-form="appt.series" id="series-form"><div class="form-grid">' +
        '<div class="field full"><label>المريض</label><select class="select" name="patientId">' +
          DB.all('patients').map(function (p) { return '<option value="' + p.id + '">' + UI.esc(p.fullName) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>الدكتور</label><select class="select" name="doctorId">' +
          docs.map(function (d) { return '<option value="' + d.id + '">' + UI.esc(d.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>الخدمة</label><select class="select" name="serviceId">' +
          services().filter(function (s) { return s.type === 'package'; }).map(function (s) { return '<option value="' + s.id + '">' + UI.esc(s.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>عدد الجلسات</label><input class="input" type="number" name="count" value="10" min="2" max="24"></div>' +
        '<div class="field"><label>التكرار</label><select class="select" name="freq"><option value="7">كل أسبوع</option><option value="3">مرتين في الأسبوع</option><option value="14">كل أسبوعين</option></select></div>' +
        '<div class="field"><label>أول جلسة</label><input class="input" type="date" name="date" value="' + C.todayKey() + '"></div>' +
        '<div class="field"><label>الوقت</label><input class="input" type="time" name="time" value="10:00"></div>' +
        '</div><div class="inline-note">النظام بيقترح نفس الميعاد كل دورة ويحجزهم مرة واحدة. أي موعد بيتلغي بيظهر في «محتاج إعادة حجز» وباقي السلسلة مابتتأثرش.</div></form>',
      footer: '<button class="btn primary" data-act="appt.series.save">حجز السلسلة</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
  });
  UI.action('appt.series.save', function () {
    var f = document.querySelector('#modal-host form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  UI.form('appt.series', function (fd) {
    var count = Math.max(2, Math.min(24, +fd.get('count') || 10));
    var step = +fd.get('freq') || 7;
    var startTs = C.timeToTs(fd.get('date'), fd.get('time'));
    var svc = DB.get('services', fd.get('serviceId'));
    var sid = C.uid('ser');
    var made = 0;
    for (var i = 0; i < count; i++) {
      var at = startTs + i * step * 86400000;
      var conflict = DB.all('appointments').some(function (a) {
        return a.doctorId === fd.get('doctorId') && a.status !== 'cancelled' && C.overlaps(at, svc.durationMin, a.startsAt, a.durationMin);
      });
      if (conflict) continue;
      DB.put('appointments', {
        id: C.uid('apt'), patientId: fd.get('patientId'), doctorId: fd.get('doctorId'),
        serviceId: svc.id, startsAt: at, durationMin: svc.durationMin, status: 'scheduled',
        notes: '', walkIn: false, packageId: null, queueNo: null, seriesId: sid,
        createdAt: C.now(), createdBy: App.user.id
      });
      made++;
    }
    DB.log(App.user, 'appointment.series', 'appointment', sid, { count: made });
    UI.closeModal();
    UI.toast('اتحجزت ' + made + ' جلسة من ' + count + (made < count ? ' — الباقي فيه تعارض في الميعاد' : ''), made < count ? 'warn' : '');
    App.render();
  });

  UI.action('queue.add', function () { ViewsAppointments.openForm({ walkIn: true }); });
  UI.action('appt.save', function () {
    var f = document.getElementById('appt-form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  UI.form('appt.save', function (fd) {
    var pid = fd.get('patientId');
    if (!pid) return UI.toast('اختار المريض', 'err');
    var svc = DB.get('services', fd.get('serviceId'));
    var at = C.timeToTs(fd.get('date'), fd.get('time'));
    var dur = +fd.get('durationMin') || (svc ? svc.durationMin : 30);
    var walkIn = fd.get('walkIn') === '1';
    var conflict = DB.all('appointments').filter(function (a) {
      return a.doctorId === fd.get('doctorId') && a.status !== 'cancelled' && C.overlaps(at, dur, a.startsAt, a.durationMin);
    })[0];
    if (conflict && !walkIn) {
      return UI.toast('الدكتور عنده موعد في نفس الوقت: ' + patientName(conflict.patientId) + ' — ' + C.fmtTime(conflict.startsAt), 'err');
    }
    var queueNo = null;
    if (walkIn) {
      var today = C.todayKey();
      queueNo = DB.all('appointments').filter(function (a) { return a.walkIn && C.dayKey(a.startsAt) === today; })
        .reduce(function (m, a) { return Math.max(m, a.queueNo || 0); }, 0) + 1;
    }
    var pkg = DB.all('packages').filter(function (k) {
      return k.patientId === pid && k.serviceId === (svc ? svc.id : '') && C.pkgStatus(k, DB.all('usage'), DB.all('adj'), DB.all('freezes')) === 'active'
        && C.pkgBalance(k, DB.all('usage'), DB.all('adj'), DB.all('freezes')) > 0;
    })[0];
    DB.put('appointments', {
      id: C.uid('apt'), patientId: pid, doctorId: fd.get('doctorId'), serviceId: svc.id,
      startsAt: at, durationMin: dur, status: walkIn ? 'arrived' : 'scheduled',
      notes: String(fd.get('notes') || ''), walkIn: walkIn, packageId: pkg ? pkg.id : null, queueNo: queueNo,
      createdAt: C.now(), createdBy: App.user.id
    });
    DB.log(App.user, 'appointment.created', 'appointment', null, { patient: patientName(pid), at: C.fmtDT(at) });
    UI.closeModal();
    UI.toast(walkIn ? 'اتضاف للطابور برقم ' + queueNo : 'اتحجز الموعد');
    App.render();
  });

  UI.action('appt.open', function (id) {
    var a = DB.get('appointments', id);
    if (!a) return;
    var st = C.APPT_STATUS[a.status];
    var pkg = a.packageId ? DB.get('packages', a.packageId) : null;
    var pkgBal = pkg ? C.pkgBalance(pkg, DB.all('usage'), DB.all('adj'), DB.all('freezes')) : 0;
    var body = '<div class="row"><div class="grow"><div class="t-name" style="font-size:15px">' + UI.esc(patientName(a.patientId)) + '</div>' +
      '<div class="small muted">' + C.fmtDate(a.startsAt) + ' — ' + C.fmtTime(a.startsAt) + ' · ' + UI.esc(svcName(a.serviceId)) + ' · ' + UI.esc(userName(a.doctorId)) + '</div></div>' +
      UI.badge(st.label, st.cls) + '</div>' +
      (pkg ? '<div class="inline-note mt2">الجلسة هتتخصم من باكدج «' + UI.esc(svcName(pkg.serviceId)) + '» — الرصيد الحالي ' + pkgBal + ' جلسة.</div>' : '') +
      (a.notes ? '<div class="mt2 small muted">ملاحظة: ' + UI.esc(a.notes) + '</div>' : '') +
      '<div class="divider"></div><div class="btn-row">' +
      (a.status === 'scheduled' || a.status === 'confirmed' ? '<button class="btn" data-act="appt.status" data-id="' + a.id + ':arrived">' + UI.icon('check') + ' تسجيل حضور</button>' : '') +
      (a.status !== 'completed' && a.status !== 'cancelled' ? '<button class="btn primary" data-act="appt.status" data-id="' + a.id + ':completed">' + UI.icon('check') + ' تمت الجلسة' + (pkg ? ' (خصم من الرصيد)' : '') + '</button>' : '') +
      (a.status !== 'no_show' && a.status !== 'completed' ? '<button class="btn danger" data-act="appt.status" data-id="' + a.id + ':no_show">غياب</button>' : '') +
      (a.status !== 'cancelled' ? '<button class="btn ghost" data-act="appt.status" data-id="' + a.id + ':cancelled">إلغاء</button>' : '') +
      '</div><div class="divider"></div><div class="btn-row">' +
      '<button class="btn sm" data-act="invoice.new" data-id="' + a.patientId + '">فاتورة جديدة</button>' +
      '<a class="btn sm" href="#/patients/' + a.patientId + '">ملف المريض</a>' +
      '</div>';
    UI.modal({ title: 'إدارة الموعد', body: body, footer: '<button class="btn ghost" data-close="1">إغلاق</button>' });
  });

  UI.action('appt.status', function (id) {
    var parts = String(id).split(':');
    var a = DB.get('appointments', parts[0]);
    var status = parts[1];
    if (!a) return;
    if (status === 'completed') {
      if (a.packageId) {
        var pkg = DB.get('packages', a.packageId);
        var bal = C.pkgBalance(pkg, DB.all('usage'), DB.all('adj'), DB.all('freezes'));
        if (bal <= 0) {
          UI.closeModal();
          return UI.toast('رصيد الباكدج خلص — اعمل باكدج جديد أو جلسة فردية', 'warn');
        }
        DB.put('usage', { id: C.uid('use'), packageId: a.packageId, appointmentId: a.id, usedAt: C.now(), usedBy: App.user.id, note: '' });
        var left = bal - 1;
        if (left <= 2) UI.toast('فاضل ' + left + ' جلسات في الباكدج — فرصة تعرض تجديد', 'warn');
      }
    }
    a.status = status;
    a.statusAt = C.now();
    DB.put('appointments', a);
    DB.log(App.user, 'appointment.' + status, 'appointment', a.id, { patient: patientName(a.patientId) });
    UI.closeModal();
    UI.toast('اتحدثت حالة الموعد: ' + C.APPT_STATUS[status].label);
    App.render();
  });

  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'docfilter') {
      var v = e.target.value;
      var d = App.parseHash().query.d || C.todayKey();
      App.go('/appointments?d=' + d + (v ? '&doc=' + v : ''));
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
