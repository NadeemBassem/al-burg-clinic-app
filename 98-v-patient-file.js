/* v-patient-file.js — patient file with tabs. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;

  function pkgCard(pkg) {
    var svc = DB.get('services', pkg.serviceId);
    var bal = C.pkgBalance(pkg, DB.all('usage'), DB.all('adj'), DB.all('freezes'));
    var st = C.pkgStatus(pkg, DB.all('usage'), DB.all('adj'), DB.all('freezes'));
    var exp = C.pkgExpiry(pkg, DB.all('freezes'));
    var meta = C.PKG_STATUS[st] || { label: st, cls: 'gray' };
    var pct = Math.round((pkg.sessionsTotal - bal) / pkg.sessionsTotal * 100);
    return '<div class="card"><div class="card-body">' +
      '<div class="flex-between"><div><div class="t-name">' + UI.esc(svc ? svc.name : 'خدمة') + '</div>' +
      '<div class="t-sub">اتشترى ' + C.fmtDateShort(pkg.soldAt) + ' · صلاحية لحد ' + C.fmtDateShort(exp) + '</div></div>' +
      UI.badge(meta.label, meta.cls) + '</div>' +
      '<div class="row mt2" style="gap:14px"><div><div class="xs muted">الرصيد</div><div style="font-size:20px;font-weight:700;color:' + (bal <= 2 ? 'var(--red)' : 'var(--green)') + '">' + bal + ' <span class="small muted">من ' + pkg.sessionsTotal + '</span></div></div>' +
      '<div class="grow"><div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div><div class="xs muted mt1">' + (pkg.sessionsTotal - bal) + ' جلسة استُخدمت</div></div></div>' +
      '<div class="row tight mt2">' + (bal > 0 && st === 'active' ? '<button class="btn sm" data-act="session.record" data-id="' + pkg.id + '">' + UI.icon('check') + ' تسجيل جلسة</button>' : '') +
      (App.can('price.manage') ? '<button class="btn sm ghost" data-act="pkg.freeze" data-id="' + pkg.id + '">تجميد</button><button class="btn sm ghost" data-act="pkg.adjust" data-id="' + pkg.id + '">تسوية</button>' : '') +
      '<span class="small muted" style="margin-inline-start:auto">' + C.moneyC(pkg.priceTotal) + '</span></div>' +
      '</div></div>';
  }

  var ViewsPatientFile = {
    render: function (ctx) {
      var p = DB.get('patients', ctx.params.id);
      if (!p) return { title: 'مريض', html: '<div class="card"><div class="card-body">' + UI.empty('alert', 'المريض مش موجود', '', '<a class="btn" href="#/patients">رجوع للمرضى</a>') + '</div></div>' };
      var tab = ctx.query.tab || 'overview';
      var t = C.patientTotals(DB.all('invoices'), DB.all('payments'), p.id);
      var pkgs = DB.all('packages').filter(function (x) { return x.patientId === p.id; });
      var balance = 0;
      pkgs.forEach(function (x) { balance += Math.max(0, C.pkgBalance(x, DB.all('usage'), DB.all('adj'), DB.all('freezes'))); });
      var age = p.birthdate ? Math.floor((C.now() - new Date(p.birthdate).getTime()) / 31557600000) : null;

      var head = '<div class="page-head"><div class="ph-text">' +
        '<div class="row tight"><a class="btn sm ghost" href="#/patients">' + UI.icon('arrowLeft') + ' المرضى</a></div>' +
        '<div class="patient-head mt1"><div class="ph-av">' + UI.esc(UI.initials(p.fullName)) + '</div><div>' +
        '<div class="ph-name">' + UI.esc(p.fullName) + '</div>' +
        '<div class="ph-meta"><span>' + UI.icon('phone') + '<span dir="ltr">' + UI.esc(UI.fmtPhone(p.phone)) + '</span></span>' +
        '<span>' + UI.esc(p.code) + '</span>' +
        '<span>' + (p.gender === 'female' ? 'أنثى' : 'ذكر') + (age ? ' · ' + age + ' سنة' : '') + '</span>' +
        (p.address ? '<span>' + UI.esc(p.address) + '</span>' : '') + '</div></div></div>' +
        (p.medicalAlert ? '<div class="mt2"><span class="alert-flag">' + UI.icon('alert') + ' ' + UI.esc(p.medicalAlert) + '</span></div>' : '') +
        '</div><div class="page-actions">' +
        (App.can('appointments.manage') ? '<button class="btn" data-act="appt.new" data-id="' + p.id + '">' + UI.icon('calendar') + ' حجز موعد</button>' : '') +
        (App.can('invoice.create') ? '<button class="btn primary" data-act="invoice.new" data-id="' + p.id + '">' + UI.icon('receipt') + ' فاتورة جديدة</button>' : '') +
        (App.can('patients.edit') ? '<button class="btn ghost" data-act="patient.edit" data-id="' + p.id + '">' + UI.icon('edit') + ' تعديل</button>' : '') +
        '</div></div>';

      var fin = '<div class="fin-strip">' +
        '<div class="fin-box"><div class="fl">إجمالي الفواتير</div><div class="fv">' + C.money(t.total) + '</div></div>' +
        '<div class="fin-box ok"><div class="fl">المدفوع</div><div class="fv">' + C.money(t.paid) + '</div></div>' +
        '<div class="fin-box ' + (t.due ? 'due' : '') + '"><div class="fl">المتبقي</div><div class="fv">' + C.money(t.due) + '</div></div>' +
        '<div class="fin-box"><div class="fl">رصيد الجلسات</div><div class="fv">' + balance + '</div></div>' +
        '<div class="fin-box"><div class="fl">آخر دفعة</div><div class="fv" style="font-size:12px">' + (t.lastPayment ? C.fmtDateShort(t.lastPayment.paidAt) : '—') + '</div></div>' +
        '</div>';

      var tabs = [['overview', 'نظرة عامة'], ['packages', 'الباكدجات (' + pkgs.length + ')'], ['appointments', 'المواعيد'], ['invoices', 'الفواتير'],
        ['medical', 'الملف الطبي'], ['consents', 'الموافقات']];
      var tabsHtml = '<div class="tabs mt2">' + tabs.map(function (x) {
        return '<button data-act="pf.tab" data-id="' + p.id + ':' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
      }).join('') + '</div>';

      var body = ViewsPatientFile['tab_' + tab] ? ViewsPatientFile['tab_' + tab](p) : ViewsPatientFile.tab_overview(p);
      return { title: p.fullName, sub: p.code, html: head + fin + tabsHtml + '<div class="mt2">' + body + '</div>' };
    },

    tab_overview: function (p) {
      var appts = DB.all('appointments').filter(function (a) { return a.patientId === p.id; }).sort(function (a, b) { return b.startsAt - a.startsAt; });
      var invs = DB.all('invoices').filter(function (i) { return i.patientId === p.id && i.status !== 'draft'; }).sort(function (a, b) { return b.issuedAt - a.issuedAt; });
      var pays = DB.all('payments').filter(function (x) { return invs.some(function (i) { return i.id === x.invoiceId; }); }).sort(function (a, b) { return b.paidAt - a.paidAt; });
      var next = appts.filter(function (a) { return a.startsAt > C.now() && a.status !== 'cancelled'; }).sort(function (a, b) { return a.startsAt - b.startsAt; })[0];
      var lastAppt = appts.filter(function (a) { return a.status === 'completed'; })[0];

      var html = '<div class="grid split-2-1">';
      html += '<div class="stack">';
      html += '<div class="card"><div class="card-head"><h3>آخر الحركة</h3></div><div class="card-body"><div class="list">';
      var feed = [];
      appts.slice(0, 4).forEach(function (a) { feed.push({ at: a.startsAt, t: 'موعد — ' + (DB.get('services', a.serviceId) || {}).name, s: C.APPT_STATUS[a.status].label + ' · ' + C.fmtDT(a.startsAt), c: a.status === 'completed' ? 'green' : 'gray' }); });
      invs.slice(0, 3).forEach(function (i) { feed.push({ at: i.issuedAt, t: 'فاتورة ' + i.number, s: C.moneyC(i.total) + ' — ' + C.INV_STATUS[i.status].label, c: 'gray' }); });
      pays.slice(0, 3).forEach(function (x) { feed.push({ at: x.paidAt, t: 'دفعة ' + (x.direction === 'out' ? '(استرداد) ' : '') + C.moneyC(x.amount), s: x.method + ' · ' + C.fmtDateShort(x.paidAt), c: x.direction === 'out' ? 'gray' : 'green' }); });
      feed.sort(function (a, b) { return b.at - a.at; });
      html += feed.slice(0, 8).map(function (f) {
        return '<div class="list-item"><span class="tl-dot ' + f.c + '"></span><div class="li-main"><div class="li-t">' + UI.esc(f.t) + '</div><div class="li-s">' + UI.esc(f.s) + '</div></div></div>';
      }).join('') || UI.empty('inbox', 'مفيش حركة لسه');
      html += '</div></div></div>';
      html += '</div><div class="stack">';
      html += '<div class="card"><div class="card-head"><h3>الموعد الجاي</h3></div><div class="card-body">' +
        (next ? '<div class="t-name">' + C.fmtDate(next.startsAt) + ' — ' + C.fmtTime(next.startsAt) + '</div><div class="small muted">' + UI.esc((DB.get('services', next.serviceId) || {}).name || '') + ' مع ' + UI.esc((DB.get('users', next.doctorId) || {}).name || '') + '</div>'
          : '<div class="muted small">مفيش موعد محجوز.</div>') +
        (lastAppt ? '<div class="divider"></div><div class="xs muted">آخر جلسة تمت: ' + C.fmtDateShort(lastAppt.startsAt) + '</div>' : '') +
        '</div></div>';
      html += '<div class="card"><div class="card-head"><h3>الموافقات</h3><div class="grow"></div><span class="small muted">' +
        DB.all('consents').filter(function (c) { return c.patientId === p.id && c.status === 'granted'; }).length + '/4</span></div><div class="card-body">' +
        C.CONSENT_TYPES.map(function (ct) {
          var c = DB.first('consents', function (x) { return x.patientId === p.id && x.type === ct.key; });
          var ok = c && c.status === 'granted';
          return '<div class="list-item" style="padding:6px 0"><span class="tl-dot ' + (ok ? 'green' : 'gray') + '"></span><div class="li-main"><div class="li-t" style="font-size:12px">' + UI.esc(ct.label) + '</div>' +
            '<div class="li-s">' + (c ? (ok ? 'موقّع ' + C.fmtDateShort(c.signedAt) : 'مرفوض ' + C.fmtDateShort(c.signedAt)) : 'مش موقّع') + '</div></div></div>';
        }).join('') +
        '</div></div>';
      html += '</div></div>';
      return html;
    },

    tab_packages: function (p) {
      var pkgs = DB.all('packages').filter(function (x) { return x.patientId === p.id; });
      if (!pkgs.length) return '<div class="card"><div class="card-body">' + UI.empty('box', 'مفيش باكدجات', 'المريض ده لسه ماشتراش باكدج.', App.can('invoice.create') ? '<button class="btn primary" data-act="invoice.new" data-id="' + p.id + '">بيع باكدج</button>' : '') + '</div></div>';
      var usage = DB.all('usage');
      return '<div class="grid g-2">' + pkgs.map(pkgCard).join('') + '</div>' +
        '<div class="card mt2"><div class="card-head"><h3>سجل استخدام الجلسات</h3></div><div class="card-body tight"><div class="table-wrap"><table class="t compact"><thead><tr><th>التاريخ</th><th>الباكدج</th><th>سجلها</th><th>ملاحظة</th></tr></thead><tbody>' +
        usage.filter(function (u) { return pkgs.some(function (k) { return k.id === u.packageId; }); })
          .sort(function (a, b) { return b.usedAt - a.usedAt; }).slice(0, 20).map(function (u) {
            var k = DB.get('packages', u.packageId);
            return '<tr><td>' + C.fmtDateShort(u.usedAt) + '</td><td>' + UI.esc((DB.get('services', k.serviceId) || {}).name || '') + '</td><td>' + UI.esc((DB.get('users', u.usedBy) || {}).name || '') + '</td><td class="muted">' + UI.esc(u.note || '—') + '</td></tr>';
          }).join('') + '</tbody></table></div></div></div>';
    },

    tab_appointments: function (p) {
      var list = DB.all('appointments').filter(function (a) { return a.patientId === p.id; }).sort(function (a, b) { return b.startsAt - a.startsAt; });
      if (!list.length) return '<div class="card"><div class="card-body">' + UI.empty('calendar', 'مفيش مواعيد', '') + '</div></div>';
      return '<div class="card"><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr><th>التاريخ</th><th>الخدمة</th><th>الدكتور</th><th>الحالة</th><th></th></tr></thead><tbody>' +
        list.map(function (a) {
          var st = C.APPT_STATUS[a.status];
          return '<tr><td>' + C.fmtDT(a.startsAt) + '</td><td>' + UI.esc((DB.get('services', a.serviceId) || {}).name || '') + '</td>' +
            '<td>' + UI.esc((DB.get('users', a.doctorId) || {}).name || '') + '</td><td>' + UI.badge(st.label, st.cls) + '</td>' +
            '<td class="cell-actions">' + (a.status === 'arrived' || a.status === 'confirmed' || a.status === 'scheduled' ?
              '<button class="btn sm" data-act="appt.open" data-id="' + a.id + '">إدارة</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div></div></div>';
    },

    tab_invoices: function (p) {
      var invs = DB.all('invoices').filter(function (i) { return i.patientId === p.id; }).sort(function (a, b) { return (b.issuedAt || b.createdAt) - (a.issuedAt || a.createdAt); });
      if (!invs.length) return '<div class="card"><div class="card-body">' + UI.empty('receipt', 'مفيش فواتير', '') + '</div></div>';
      var pays = DB.all('payments');
      return '<div class="card"><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr><th>الفاتورة</th><th>التاريخ</th><th class="num">الإجمالي</th><th class="num">المدفوع</th><th class="num">المتبقي</th><th>الحالة</th><th></th></tr></thead><tbody>' +
        invs.map(function (i) {
          var paid = C.invoicePaid(pays, i.id);
          var st = C.INV_STATUS[i.status] || C.INV_STATUS.open;
          return '<tr class="clickable" data-act="invoice.open" data-id="' + i.id + '"><td class="t-name">' + UI.esc(i.number || 'مسودة') + '</td>' +
            '<td>' + (i.issuedAt ? C.fmtDateShort(i.issuedAt) : C.fmtDateShort(i.createdAt)) + '</td>' +
            '<td class="num">' + C.money(i.total) + '</td><td class="num">' + C.money(paid) + '</td>' +
            '<td class="num">' + (i.total - paid > 0 ? '<b style="color:var(--red)">' + C.money(i.total - paid) + '</b>' : '0.00') + '</td>' +
            '<td>' + UI.badge(st.label, st.cls) + '</td><td class="cell-actions">' + UI.icon('chevron') + '</td></tr>';
        }).join('') + '</tbody></table></div></div></div>';
    },

    tab_medical: function (p) {
      if (!App.can('medical.view')) {
        return '<div class="card"><div class="card-body">' + UI.empty('lock', 'الملف الطبي للدكتور', 'الاستقبال مابيشوفش التفاصيل الطبية — بيشوف بس التنبيه الطبي: ' + (p.medicalAlert || 'مفيش تنبيه'), '') + '</div></div>';
      }
      var rec = DB.first('medical', function (m) { return m.patientId === p.id; });
      var canWrite = App.can('medical.write');
      var prog = DB.all('progress').filter(function (x) { return x.patientId === p.id; }).sort(function (a, b) { return b.at - a.at; });
      var dis = canWrite ? '' : 'disabled';
      var h = rec ? rec.history : { chronic: '', meds: '', allergies: '', pregnancy: '', surgeries: '' };

      var html = '<div class="card"><div class="card-head"><h3>الملف الطبي</h3><div class="grow"></div>' +
        (rec ? '<span class="small muted">آخر تحديث ' + C.fmtDateShort(rec.updatedAt) + '</span>' : '') + '</div>' +
        '<div class="card-body"><form data-form="medical.save">' +
        '<input type="hidden" name="patientId" value="' + p.id + '">' +
        '<div class="form-grid">' +
        '<div class="field"><label>التاريخ المرضي — أمراض مزمنة</label><input class="input" name="chronic" value="' + UI.esc(h.chronic) + '" ' + dis + '></div>' +
        '<div class="field"><label>أدوية بياخدها</label><input class="input" name="meds" value="' + UI.esc(h.meds) + '" ' + dis + '></div>' +
        '<div class="field"><label>حساسية</label><input class="input" name="allergies" value="' + UI.esc(h.allergies) + '" ' + dis + '></div>' +
        '<div class="field"><label>حمل أو رضاعة</label><input class="input" name="pregnancy" value="' + UI.esc(h.pregnancy) + '" ' + dis + '></div>' +
        '<div class="field"><label>عمليات سابقة</label><input class="input" name="surgeries" value="' + UI.esc(h.surgeries) + '" ' + dis + '></div>' +
        '<div class="field"><label>عدد الجلسات المتوقع</label><input class="input" name="plannedSessions" type="number" min="0" value="' + UI.esc((rec && rec.plannedSessions) || '') + '" ' + dis + '></div>' +
        '<div class="field full"><label>الشكوى الحالية</label><textarea class="textarea" name="complaint" ' + dis + '>' + UI.esc(rec ? rec.complaint : '') + '</textarea></div>' +
        '<div class="field full"><label>التشخيص</label><textarea class="textarea" name="diagnosis" ' + dis + '>' + UI.esc(rec ? rec.diagnosis : '') + '</textarea></div>' +
        '<div class="field full"><label>خطة العلاج</label><textarea class="textarea" name="planText" ' + dis + '>' + UI.esc(rec ? rec.planText : '') + '</textarea></div>' +
        '</div>' + (canWrite ? '<button class="btn primary" type="submit">' + UI.icon('check') + ' حفظ الملف الطبي</button>' : '<div class="inline-note">عرض فقط — الكتابة في الملف الطبي للدكتور.</div>') +
        '</form></div></div>';

      html += '<div class="card mt2"><div class="card-head"><h3>التطور جلسة بجلسة والقياسات</h3><div class="grow"></div>' +
        (canWrite ? '<button class="btn sm" data-act="progress.add" data-id="' + p.id + '">' + UI.icon('plus') + ' ملاحظة جلسة</button>' : '') + '</div>' +
        '<div class="card-body tight">' + (prog.length ? '<div class="table-wrap"><table class="t compact"><thead><tr><th>التاريخ</th><th>الملاحظة</th><th>الوزن</th><th>الطول</th><th>محيط الوسط</th><th>الدكتور</th></tr></thead><tbody>' +
          prog.map(function (x) {
            var m = x.measurements || {};
            return '<tr><td>' + C.fmtDateShort(x.at) + '</td><td>' + UI.esc(x.note || '—') + '</td><td class="num">' + (m.weight || '—') + '</td><td class="num">' + (m.height || '—') + '</td><td class="num">' + (m.waist || '—') + '</td><td>' + UI.esc((DB.get('users', x.by) || {}).name || '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : UI.empty('clipboard', 'مفيش ملاحظات جلسات لسه')) +
        '</div></div>';
      return html;
    },

    tab_consents: function (p) {
      var canCollect = App.can('consents.collect');
      var html = '<div class="card"><div class="card-head"><h3>الموافقات الأربعة</h3><div class="grow"></div>' +
        '<span class="small muted">الموافقة بتتحفظ بتاريخها واسم اللي خدها</span></div><div class="card-body">' +
        '<div class="consent-grid">' + C.CONSENT_TYPES.map(function (ct) {
          var c = DB.first('consents', function (x) { return x.patientId === p.id && x.type === ct.key; });
          var ok = c && c.status === 'granted';
          var no = c && c.status === 'refused';
          return '<div class="consent-card ' + (ok ? 'ok' : no ? 'no' : '') + '">' +
            '<div class="cc-t">' + UI.esc(ct.label) + '</div>' +
            '<div class="cc-s">' + (c ? (ok ? 'موقّع — ' + C.fmtDateShort(c.signedAt) + ' — ' + UI.esc((DB.get('users', c.capturedBy) || {}).name || '') : 'مرفوض — ' + C.fmtDateShort(c.signedAt)) : 'مش موقّع') + '</div>' +
            (canCollect ? '<div class="row tight mt2">' +
              (!ok ? '<button class="btn sm green" data-act="consent.set" data-id="' + p.id + ':' + ct.key + ':granted">توقيع</button>' : '') +
              (!no ? '<button class="btn sm ghost" data-act="consent.set" data-id="' + p.id + ':' + ct.key + ':refused">رفض</button>' : '') +
              (c ? '<button class="btn sm ghost" data-act="consent.set" data-id="' + p.id + ':' + ct.key + ':clear">مسح</button>' : '') +
              '</div>' : '') + '</div>';
        }).join('') + '</div>' +
        '<div class="inline-note mt2">الرسايل بتتحكم بالموافقة: مفيش رسالة واتساب بتتبعت لمريض من غير موافقة مسجلة على الرسايل، والمريض مش بيظهر في طابور التذكيرات.</div>' +
        '</div></div>';
      return html;
    }
  };

  root.ViewsPatientFile = ViewsPatientFile;

  App.register('/patients/:id', { perm: 'patients.view', render: ViewsPatientFile.render });

  UI.action('pf.tab', function (id) {
    var parts = String(id).split(':');
    App.go('/patients/' + parts[0] + '?tab=' + parts[1]);
  });

  UI.action('consent.set', function (id) {
    var parts = String(id).split(':');
    var pid = parts[0], type = parts[1], status = parts[2];
    var existing = DB.first('consents', function (x) { return x.patientId === pid && x.type === type; });
    if (status === 'clear') {
      if (existing) DB.del('consents', existing.id);
      DB.log(App.user, 'consent.cleared', 'patient', pid, { type: type });
    } else {
      var rec = existing || { id: C.uid('cons'), patientId: pid, type: type };
      rec.status = status;
      rec.signedAt = C.now();
      rec.capturedBy = App.user.id;
      DB.put('consents', rec);
      DB.log(App.user, 'consent.' + status, 'patient', pid, { type: type });
    }
    UI.toast(status === 'granted' ? 'تم تسجيل الموافقة' : status === 'refused' ? 'تم تسجيل الرفض' : 'اتمسحت الموافقة');
    App.render();
  });

  UI.form('medical.save', function (fd) {
    var pid = fd.get('patientId');
    var rec = DB.first('medical', function (m) { return m.patientId === pid; }) || { id: C.uid('med'), patientId: pid };
    rec.history = {
      chronic: String(fd.get('chronic') || ''), meds: String(fd.get('meds') || ''),
      allergies: String(fd.get('allergies') || ''), pregnancy: String(fd.get('pregnancy') || ''),
      surgeries: String(fd.get('surgeries') || '')
    };
    rec.complaint = String(fd.get('complaint') || '');
    rec.diagnosis = String(fd.get('diagnosis') || '');
    rec.planText = String(fd.get('planText') || '');
    rec.plannedSessions = +fd.get('plannedSessions') || 0;
    rec.updatedBy = App.user.id;
    rec.updatedAt = C.now();
    DB.put('medical', rec);
    DB.log(App.user, 'medical.saved', 'patient', pid, {});
    UI.toast('اتحفظ الملف الطبي');
    App.render();
  });

  UI.action('progress.add', function (pid) {
    UI.modal({
      title: 'ملاحظة جلسة',
      body: '<form data-form="progress.save"><input type="hidden" name="patientId" value="' + pid + '">' +
        '<div class="field"><label>ملاحظة الجلسة</label><textarea class="textarea" name="note" placeholder="اللي اتعمل في الجلسة والملاحظات"></textarea></div>' +
        '<div class="form-grid"><div class="field"><label>الوزن (كجم)</label><input class="input" name="weight" type="number" step="0.1"></div>' +
        '<div class="field"><label>الطول (سم)</label><input class="input" name="height" type="number" step="0.1"></div>' +
        '<div class="field"><label>محيط الوسط (سم)</label><input class="input" name="waist" type="number" step="0.1"></div></div></form>',
      footer: '<button class="btn primary" data-act="progress.save">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
  });
  UI.action('progress.save', function () {
    var f = document.querySelector('#modal-host form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  UI.form('progress.save', function (fd) {
    DB.put('progress', {
      id: C.uid('prg'), patientId: fd.get('patientId'), appointmentId: null,
      note: String(fd.get('note') || ''), measurements: {
        weight: fd.get('weight') || '', height: fd.get('height') || '', waist: fd.get('waist') || ''
      }, by: App.user.id, at: C.now()
    });
    DB.log(App.user, 'progress.added', 'patient', fd.get('patientId'), {});
    UI.closeModal(); UI.toast('اتحفظت ملاحظة الجلسة'); App.render();
  });
})(typeof window !== 'undefined' ? window : globalThis);
