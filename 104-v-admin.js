/* v-admin.js — users & permissions, settings, audit log, reminders queue. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;

  function pName(id) { var p = DB.get('patients', id); return p ? p.fullName : '—'; }
  function uName(id) { var u = DB.get('users', id); return u ? u.name : '—'; }
  function svcName(id) { var s = DB.get('services', id); return s ? s.name : '—'; }
  function tpl(key) { var t = DB.first('templates', function (x) { return x.key === key; }); return t ? t.body : ''; }

  function fill(text, vars) {
    var out = text;
    Object.keys(vars).forEach(function (k) { out = out.split('{' + k + '}').join(vars[k]); });
    return out;
  }

  var ViewsAdmin = {
    users: function () {
      var users = DB.all('users');
      var html = '<div class="page-head"><div class="ph-text"><h1>المستخدمين والصلاحيات</h1>' +
        '<div class="ph-sub">الصلاحيات flags مش أدوار مقفولة — الأدمن يقدر يفتح صلاحية لمستخدم بعينه</div></div>' +
        '<div class="page-actions"><button class="btn primary" data-act="user.new">' + UI.icon('plus') + ' مستخدم جديد</button></div></div>';

      html += '<div class="card"><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr>' +
        '<th>المستخدم</th><th>الدور</th><th>الموبايل</th><th class="num">الصلاحيات</th><th>الحالة</th><th></th></tr></thead><tbody>' +
        users.map(function (u) {
          var count = C.PERMS.filter(function (p) { return C.can(u, p.key); }).length;
          return '<tr><td><div class="t-name">' + UI.esc(u.name) + '</div><div class="t-sub">' + UI.esc(u.title || '') + '</div></td>' +
            '<td>' + UI.badge(C.ROLE_LABEL[u.role], u.role === 'admin' ? 'navy' : u.role === 'doctor' ? 'blue' : 'gray') + '</td>' +
            '<td dir="ltr" style="text-align:end" class="mono">' + UI.esc(UI.fmtPhone(u.phone)) + '</td>' +
            '<td class="num">' + count + ' / ' + C.PERMS.length + '</td>' +
            '<td>' + (u.isActive ? UI.badge('نشط', 'green') : UI.badge('متوقف', 'red')) + '</td>' +
            '<td class="cell-actions"><button class="btn sm" data-act="user.perms" data-id="' + u.id + '">الصلاحيات</button>' +
            '<button class="btn sm ghost" data-act="user.toggle" data-id="' + u.id + '">' + (u.isActive ? 'إيقاف' : 'تنشيط') + '</button></td></tr>';
        }).join('') + '</tbody></table></div></div></div>';

      html += '<div class="card mt2"><div class="card-head"><h3>مصفوفة الصلاحيات الافتراضية</h3></div><div class="card-body tight"><div class="table-wrap">' +
        '<table class="t compact"><thead><tr><th>الصلاحية</th><th class="center">الأدمن</th><th class="center">الدكتور</th><th class="center">الاستقبال</th></tr></thead><tbody>' +
        C.PERMS.map(function (p) {
          return '<tr><td>' + UI.esc(p.label) + '</td>' + ['admin', 'doctor', 'reception'].map(function (r) {
            var has = C.ROLE_BUNDLES[r].indexOf(p.key) > -1;
            return '<td class="center">' + (has ? '<span style="color:var(--green);font-weight:700">✔</span>' : '<span class="muted">✖</span>') + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div></div></div>';
      return { title: 'المستخدمين', sub: '', html: html };
    },

    settings: function () {
      var g = function (k) { return DB.meta(k, ''); };
      var html = '<div class="page-head"><div class="ph-text"><h1>إعدادات المركز</h1><div class="ph-sub">الاسم والبيانات دي اللي بتطلع على الفاتورة والرسايل</div></div></div>';
      html += '<form data-form="settings.save"><div class="grid g-2">' +
        '<div class="card"><div class="card-head"><h3>بيانات المركز</h3></div><div class="card-body">' +
          '<div class="field"><label>اسم المركز</label><input class="input" name="clinicName" value="' + UI.esc(g('clinicName')) + '"></div>' +
          '<div class="field"><label>الاسم المختصر (في الرسايل)</label><input class="input" name="clinicNameShort" value="' + UI.esc(g('clinicNameShort')) + '"></div>' +
          '<div class="field"><label>العنوان</label><input class="input" name="address" value="' + UI.esc(g('address')) + '"></div>' +
          '<div class="field"><label>التليفون</label><input class="input" name="phone" value="' + UI.esc(g('phone')) + '"></div>' +
          '<div class="field"><label>رقم واتساب العيادة (دولي)</label><input class="input" name="whatsapp" dir="ltr" value="' + UI.esc(g('whatsapp')) + '"></div>' +
          '<div class="field"><label>الرقم الضريبي</label><input class="input" name="taxId" value="' + UI.esc(g('taxId')) + '"></div>' +
          '<div class="field"><label>السجل التجاري</label><input class="input" name="commercialReg" value="' + UI.esc(g('commercialReg')) + '"></div>' +
        '</div></div>' +
        '<div class="card"><div class="card-head"><h3>الفواتير والتذكيرات</h3></div><div class="card-body">' +
          '<div class="field"><label>بادئة رقم الفاتورة</label><input class="input" name="invoicePrefix" value="' + UI.esc(g('invoicePrefix')) + '"></div>' +
          '<div class="field"><label>تذييل الفاتورة</label><input class="input" name="invoiceFooter" value="' + UI.esc(g('invoiceFooter')) + '"></div>' +
          '<div class="field"><label>حد الخصم المسموح للاستقبال (%)</label><input class="input" name="receptionMaxDiscountPct" type="number" min="0" max="100" value="' + UI.esc(g('receptionMaxDiscountPct')) + '"><span class="hint">أي خصم فوقه بيستنى موافقة الأدمن.</span></div>' +
          '<div class="field"><label>مدة الموعد الافتراضية (دقيقة)</label><input class="input" name="appointmentDefaultMin" type="number" value="' + UI.esc(g('appointmentDefaultMin')) + '"></div>' +
          '<div class="field"><label>تذكير الموعد قبل (ساعة)</label><input class="input" name="reminderApptHours" type="number" value="' + UI.esc(g('reminderApptHours')) + '"></div>' +
          '<div class="field"><label>تذكير القسط قبل (يوم)</label><input class="input" name="reminderInstallmentDays" type="number" value="' + UI.esc(g('reminderInstallmentDays')) + '"></div>' +
          '<div class="field"><label>صلاحية الباكدج (شهور)</label><input class="input" name="packageValidityMonths" type="number" value="' + UI.esc(g('packageValidityMonths')) + '"></div>' +
          '<div class="field"><label>مريض منقطع بعد (يوم)</label><input class="input" name="lapsedDays" type="number" value="' + UI.esc(g('lapsedDays')) + '"></div>' +
        '</div></div></div>' +
        '<div class="mt2 row"><button class="btn primary" type="submit">' + UI.icon('check') + ' حفظ الإعدادات</button>' +
        '<button class="btn danger" type="button" data-act="demo.reset">' + UI.icon('refresh') + ' إعادة تعيين بيانات الديمو</button></div></form>';
      return { title: 'الإعدادات', sub: '', html: html };
    },

    audit: function (ctx) {
      var list = DB.all('audit').slice().sort(function (a, b) { return b.at - a.at; });
      var f = ctx.query.f || '';
      if (f) list = list.filter(function (a) { return (a.action + ' ' + a.actorName).indexOf(f) > -1; });
      var html = '<div class="page-head"><div class="ph-text"><h1>سجل التغييرات</h1><div class="ph-sub">كل تغيير حساس: أسعار، خصومات، دفعات، أرصدة، مستخدمين</div></div></div>';
      html += '<div class="card mb2"><div class="card-body" style="padding:10px 12px"><form data-form="audit.filter" class="row"><div class="grow"><input class="input" name="f" value="' + UI.esc(f) + '" placeholder="ابحث في السجل"></div><button class="btn" type="submit">بحث</button></form></div></div>';
      html += '<div class="card"><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr><th>الوقت</th><th>اللي عمله</th><th>الإجراء</th><th>التفاصيل</th></tr></thead><tbody>' +
        (list.length ? list.slice(0, 200).map(function (a) {
          var meta = a.meta ? Object.keys(a.meta).map(function (k) { return k + ': ' + a.meta[k]; }).join(' · ') : '';
          return '<tr><td class="nowrap">' + C.fmtDT(a.at) + '</td><td>' + UI.esc(a.actorName || uName(a.actorId)) + '</td>' +
            '<td><span class="chip">' + UI.esc(a.action) + '</span></td><td class="small muted">' + UI.esc(meta || a.entity + ' ' + (a.entityId || '')) + '</td></tr>';
        }).join('') : '<tr><td colspan="4">' + UI.empty('list', 'السجل فاضي') + '</td></tr>') +
        '</tbody></table></div></div></div>';
      return { title: 'سجل التغييرات', sub: C.num(list.length) + ' حركة', html: html };
    },

    reminders: function (ctx) {
      var tab = ctx.query.tab || 'appts';
      var list = DB.all('reminders');
      var today = C.todayKey();

      function consentOk(pid) {
        return !!DB.first('consents', function (c) { return c.patientId === pid && c.type === 'whatsapp' && c.status === 'granted'; });
      }

      var pending = list.filter(function (r) { return r.status === 'pending'; });
      var sent = list.filter(function (r) { return r.status === 'sent'; });

      var rows = pending.filter(function (r) {
        if (tab === 'appts') return r.type.indexOf('appointment') === 0;
        if (tab === 'inst') return r.type.indexOf('installment') === 0 && r.type !== 'installment_overdue';
        return r.type === 'installment_overdue';
      }).sort(function (a, b) { return a.dueAt - b.dueAt; });

      var html = '<div class="page-head"><div class="ph-text"><h1>طابور التذكيرات</h1>' +
        '<div class="ph-sub">' + pending.length + ' مستني · ' + sent.length + ' اتبعت — النظام بيجهّز النص، والاستقبال بيدوس إرسال</div></div>' +
        '<div class="page-actions"><button class="btn" data-act="reminders.gen">' + UI.icon('refresh') + ' توليد تذكيرات النهاردة</button></div></div>';

      html += '<div class="inline-note mb2">' + UI.icon('wa') + ' الرسالة بتفتح على واتساب برقم المريض والنص جاهز. بعد ما تبعت، دوس «تم» عشان يتسجل مين بعت وامتى. النظام مابيعرفش لو الرسالة اتقرت — التسجيل بشري.</div>';

      html += '<div class="tabs mb2">' +
        '<button data-act="rem.tab" data-id="appts" class="' + (tab === 'appts' ? 'on' : '') + '">مواعيد (' + pending.filter(function (r) { return r.type.indexOf('appointment') === 0; }).length + ')</button>' +
        '<button data-act="rem.tab" data-id="inst" class="' + (tab === 'inst' ? 'on' : '') + '">أقساط جاية (' + pending.filter(function (r) { return r.type.indexOf('installment') === 0 && r.type !== 'installment_overdue'; }).length + ')</button>' +
        '<button data-act="rem.tab" data-id="over" class="' + (tab === 'over' ? 'on' : '') + '">متأخر (' + pending.filter(function (r) { return r.type === 'installment_overdue'; }).length + ')</button>' +
        '</div>';

      if (!rows.length) {
        html += '<div class="card"><div class="card-body">' + UI.empty('wa', 'الطابور فاضي', 'دوس «توليد تذكيرات النهاردة» عشان النظام يجهّز اللي مستحق.', '<button class="btn primary" data-act="reminders.gen">توليد</button>') + '</div></div>';
        return { title: 'التذكيرات', html: html };
      }

      html += '<div class="card"><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr>' +
        '<th>المريض</th><th>النوع</th><th>النص الجاهز</th><th>الاستحقاق</th><th></th></tr></thead><tbody>' +
        rows.map(function (r) {
          var p = DB.get('patients', r.patientId);
          var text = buildMessage(r);
          var late = r.dueAt < C.now();
          return '<tr><td><div class="t-name">' + UI.esc(p ? p.fullName : '—') + '</div><div class="t-sub" dir="ltr" style="text-align:end">' + UI.esc(p ? UI.fmtPhone(p.phone) : '') + '</div></td>' +
            '<td>' + UI.badge(r.type.indexOf('appointment') === 0 ? 'موعد' : r.type === 'installment_overdue' ? 'قسط متأخر' : 'قسط', r.type === 'installment_overdue' ? 'red' : 'blue') + '</td>' +
            '<td style="max-width:380px"><div class="small" style="white-space:pre-line;line-height:1.6">' + UI.esc(text) + '</div></td>' +
            '<td class="nowrap">' + (late ? '<span class="badge amber">متأخر</span><br>' : '') + C.fmtDateShort(r.dueAt) + '</td>' +
            '<td class="cell-actions">' +
              (consentOk(r.patientId) ? '<button class="btn sm green" data-act="rem.send" data-id="' + r.id + '">' + UI.icon('wa') + ' فتح واتساب</button>' : '<span class="badge red">مفيش موافقة</span>') +
              '<button class="btn sm" data-act="rem.done" data-id="' + r.id + '">تم</button></td></tr>';
        }).join('') + '</tbody></table></div></div></div>';

      html += '<div class="card mt2"><div class="card-head"><h3>سجل الرسايل</h3></div><div class="card-body tight">' +
        (sent.length ? '<table class="mini-table"><thead><tr><th>التاريخ</th><th>المريض</th><th>النوع</th><th>بعتها</th></tr></thead><tbody>' +
          sent.sort(function (a, b) { return b.sentAt - a.sentAt; }).slice(0, 15).map(function (r) {
            return '<tr><td>' + C.fmtDateShort(r.sentAt) + '</td><td>' + UI.esc(pName(r.patientId)) + '</td><td>' + UI.esc(r.type) + '</td><td>' + UI.esc(uName(r.sentBy)) + '</td></tr>';
          }).join('') + '</tbody></table>' : '<div class="card-body muted small">لسه مفيش رسايل اتبعتت.</div>') +
        '</div></div>';

      return { title: 'التذكيرات', sub: '', html: html };
    }
  };

  function buildMessage(r) {
    var p = DB.get('patients', r.patientId);
    var clinic = DB.meta('clinicNameShort', 'المركز');
    if (r.type.indexOf('appointment') === 0) {
      var a = DB.get('appointments', r.refId);
      if (!a) return '—';
      return fill(tpl('appointment_reminder_24h'), {
        'اسم المريض': p ? p.fullName : '', 'وقت الموعد': C.fmtTime(a.startsAt), 'اسم العيادة': clinic,
        'اسم الخدمة': svcName(a.serviceId), 'اسم الدكتور': uName(a.doctorId)
      });
    }
    var inst = DB.get('installments', r.refId);
    if (!inst) return '—';
    var inv = DB.get('invoices', inst.invoiceId);
    var s = C.installmentStatus(inst, DB.all('payments'));
    var lines = DB.all('lines').filter(function (l) { return inv && l.invoiceId === inv.id && !l.deletedAt; });
    var svc = lines.length ? lines[0].description : 'الفاتورة';
    if (r.type === 'installment_overdue') {
      return fill(tpl('installment_overdue'), {
        'اسم المريض': p ? p.fullName : '', 'المبلغ': C.money(s.due), 'اسم الخدمة': svc,
        'تاريخ البداية': inv ? C.fmtDateShort(inv.issuedAt) : ''
      });
    }
    return fill(tpl('installment_due_soon'), {
      'اسم المريض': p ? p.fullName : '', 'اسم الخدمة': svc, 'المبلغ': C.money(s.due),
      'تاريخ الاستحقاق': C.fmtDateShort(inst.dueDate), 'المتبقي': C.money(Math.max(0, inv ? inv.total - C.invoicePaid(DB.all('payments'), inv.id) : 0))
    });
  }
  root.buildReminderMessage = buildMessage;

  root.ViewsAdmin = ViewsAdmin;

  App.register('/users', { perm: 'users.manage', render: ViewsAdmin.users });
  App.register('/settings', { perm: 'settings.manage', render: ViewsAdmin.settings });
  App.register('/audit', { perm: 'audit.view', render: ViewsAdmin.audit });
  App.register('/reminders', { perm: 'messages.send', render: ViewsAdmin.reminders });

  UI.form('settings.save', function (fd) {
    var keys = ['clinicName', 'clinicNameShort', 'address', 'phone', 'whatsapp', 'taxId', 'commercialReg',
      'invoicePrefix', 'invoiceFooter', 'receptionMaxDiscountPct', 'appointmentDefaultMin', 'reminderApptHours',
      'reminderInstallmentDays', 'packageValidityMonths', 'lapsedDays'];
    keys.forEach(function (k) {
      var v = fd.get(k);
      if (v === null) return;
      if (['receptionMaxDiscountPct', 'appointmentDefaultMin', 'reminderApptHours', 'reminderInstallmentDays', 'packageValidityMonths', 'lapsedDays'].indexOf(k) > -1) v = +v || 0;
      DB.setMeta(k, v);
    });
    DB.log(App.user, 'settings.updated', 'settings', null, {});
    UI.toast('اتحفظت الإعدادات');
    App.render();
  });

  UI.action('demo.reset', function () {
    UI.confirm('هيمسح كل التعديلات اللي اتعملت ويرجّع بيانات الديمو الأصلية. تكمل؟', { ok: 'إعادة التعيين' }).then(function (yes) {
      if (!yes) return;
      DB.wipe().then(function () {
        root.seedDemoData();
        DB.setMeta('seeded', true);
        UI.toast('اترجعت بيانات الديمو');
        App.render();
      });
    });
  });

  UI.form('audit.filter', function (fd) {
    App.go('/audit?f=' + encodeURIComponent(fd.get('f') || ''), true);
    App.render();
  });

  UI.action('user.new', function () {
    UI.modal({
      title: 'مستخدم جديد',
      body: '<form data-form="user.save" id="user-form"><div class="form-grid">' +
        '<div class="field"><label>الاسم</label><input class="input" name="name" required></div>' +
        '<div class="field"><label>الموبايل</label><input class="input" name="phone" dir="ltr" style="text-align:right" placeholder="010xxxxxxxx" required></div>' +
        '<div class="field"><label>الدور</label><select class="select" name="role"><option value="reception">استقبال</option><option value="doctor">دكتور</option><option value="admin">أدمن</option></select></div>' +
        '<div class="field"><label>الرقم السري</label><input class="input" name="pin" maxlength="6" placeholder="4 أرقام" required></div>' +
        '<div class="field full"><label>المسمى الوظيفي</label><input class="input" name="title" placeholder="مثال: أخصائي علاج طبيعي"></div>' +
        '</div></form>',
      footer: '<button class="btn primary" data-act="user.save.btn">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
  });
  UI.action('user.save.btn', function () {
    var f = document.getElementById('user-form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  UI.form('user.save', function (fd) {
    var phone = String(fd.get('phone') || '').replace(/\D/g, '');
    if (phone.length < 10) return UI.toast('رقم الموبايل ناقص', 'err');
    if (DB.all('users').some(function (u) { return String(u.phone).replace(/\D/g, '') === phone; })) return UI.toast('الرقم ده مستخدم بالفعل', 'err');
    var u = {
      id: C.uid('usr'), name: String(fd.get('name') || '').trim(), phone: phone,
      role: fd.get('role'), pin: String(fd.get('pin') || '1234'), title: String(fd.get('title') || ''),
      isActive: true, permissions: { grant: [], revoke: [] }
    };
    DB.put('users', u);
    DB.log(App.user, 'user.created', 'user', u.id, { name: u.name, role: u.role });
    UI.closeModal(); UI.toast('اتضاف المستخدم'); App.render();
  });

  UI.action('user.toggle', function (id) {
    var u = DB.get('users', id);
    if (!u) return;
    if (u.id === App.user.id) return UI.toast('مش هتقدر توقف حسابك', 'err');
    u.isActive = !u.isActive;
    DB.put('users', u);
    DB.log(App.user, u.isActive ? 'user.enabled' : 'user.disabled', 'user', u.id, {});
    UI.toast(u.isActive ? 'اتنشط الحساب' : 'اتوقف الحساب');
    App.render();
  });

  UI.action('user.perms', function (id) {
    var u = DB.get('users', id);
    if (!u) return;
    var ov = u.permissions || { grant: [], revoke: [] };
    var body = '<div class="inline-note mb2">الدور بيدي حزمة افتراضية. من هنا تقدر تفتح صلاحية زيادة لمستخدم بعينه أو تقفلها.</div>' +
      C.PERMS.map(function (p) {
        var base = C.ROLE_BUNDLES[u.role].indexOf(p.key) > -1;
        var granted = (ov.grant || []).indexOf(p.key) > -1;
        var revoked = (ov.revoke || []).indexOf(p.key) > -1;
        var state = revoked ? 'off' : granted ? 'on' : base ? 'base' : 'none';
        return '<div class="flex-between" style="padding:6px 0;border-bottom:1px solid #F1F4F8">' +
          '<div class="small">' + UI.esc(p.label) + (base ? ' <span class="badge gray" style="font-size:9px">افتراضي للدور</span>' : '') + '</div>' +
          '<div class="seg"><button data-act="user.perm.set" data-id="' + u.id + ':' + p.key + ':on" class="' + (state === 'on' || state === 'base' ? 'on' : '') + '">مفتوح</button>' +
          '<button data-act="user.perm.set" data-id="' + u.id + ':' + p.key + ':off" class="' + (state === 'off' || state === 'none' ? 'on' : '') + '">مقفول</button></div></div>';
      }).join('');
    UI.modal({ title: 'صلاحيات — ' + u.name, size: 'wide', body: body, footer: '<button class="btn ghost" data-close="1">إغلاق</button>' });
  });

  UI.action('user.perm.set', function (id) {
    var parts = String(id).split(':');
    var u = DB.get('users', parts[0]);
    var key = parts[1], val = parts[2];
    if (!u) return;
    u.permissions = u.permissions || { grant: [], revoke: [] };
    var base = C.ROLE_BUNDLES[u.role].indexOf(key) > -1;
    u.permissions.grant = (u.permissions.grant || []).filter(function (k) { return k !== key; });
    u.permissions.revoke = (u.permissions.revoke || []).filter(function (k) { return k !== key; });
    if (val === 'on' && !base) u.permissions.grant.push(key);
    if (val === 'off' && base) u.permissions.revoke.push(key);
    DB.put('users', u);
    DB.log(App.user, 'user.permission', 'user', u.id, { key: key, value: val });
    UI.acts['user.perms'](u.id);
  });

  /* reminders */
  UI.action('rem.tab', function (t) { App.go('/reminders?tab=' + t); });

  UI.action('reminders.gen', function () {
    var made = 0, skipped = 0;
    var tomorrowStart = C.startOfDayKey(C.dayKey(C.addDays(C.now(), 1)));
    var tomorrowEnd = tomorrowStart + 86400000;
    DB.all('appointments').filter(function (a) {
      return a.startsAt >= tomorrowStart && a.startsAt < tomorrowEnd && a.status !== 'cancelled';
    }).forEach(function (a) {
      var has = DB.first('consents', function (c) { return c.patientId === a.patientId && c.type === 'whatsapp' && c.status === 'granted'; });
      if (!has) { skipped++; return; }
      var exists = DB.first('reminders', function (r) { return r.refId === a.id && r.type === 'appointment_reminder_24h'; });
      if (exists) return;
      DB.put('reminders', {
        id: C.uid('rem'), type: 'appointment_reminder_24h', patientId: a.patientId, refId: a.id,
        dueAt: C.now(), messageText: '', status: 'pending', sentBy: null, sentAt: null
      });
      made++;
    });
    var days = +DB.meta('reminderInstallmentDays', 3) || 3;
    DB.all('installments').forEach(function (i) {
      var st = C.installmentStatus(i, DB.all('payments'));
      if (st.due <= 0) return;
      var inv = DB.get('invoices', i.invoiceId);
      if (!inv || inv.status === 'cancelled') return;
      var has = DB.first('consents', function (c) { return c.patientId === inv.patientId && c.type === 'whatsapp' && c.status === 'granted'; });
      if (!has) return;
      var type = i.dueDate < C.now() ? 'installment_overdue' : (i.dueDate - C.now() < days * 86400000 ? 'installment_due_soon' : null);
      if (!type) return;
      var exists = DB.first('reminders', function (r) { return r.refId === i.id && r.type === type; });
      if (exists) return;
      DB.put('reminders', {
        id: C.uid('rem'), type: type, patientId: inv.patientId, refId: i.id,
        dueAt: C.now(), messageText: '', status: 'pending', sentBy: null, sentAt: null
      });
      made++;
    });
    UI.toast('اتولدت ' + made + ' تذكير' + (skipped ? ' — ' + skipped + ' مريض بدون موافقة رسايل' : ''), made ? '' : 'warn');
    App.render();
  });

  UI.action('rem.send', function (id) {
    var r = DB.get('reminders', id);
    if (!r) return;
    var p = DB.get('patients', r.patientId);
    var text = buildMessage(r);
    window.open(UI.waLink(p.phone, text), '_blank');
    DB.log(App.user, 'message.whatsapp', 'reminder', r.id, { to: p.phone, type: r.type });
  });

  UI.action('rem.done', function (id) {
    var r = DB.get('reminders', id);
    if (!r) return;
    r.status = 'sent'; r.sentBy = App.user.id; r.sentAt = C.now();
    r.messageText = buildMessage(r);
    DB.put('reminders', r);
    DB.log(App.user, 'reminder.sent', 'reminder', r.id, {});
    UI.toast('اتسجل إن التذكير اتبعت');
    App.render();
  });
})(typeof window !== 'undefined' ? window : globalThis);
