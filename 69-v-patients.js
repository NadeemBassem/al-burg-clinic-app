/* v-patients.js — patients list + create/edit. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;

  function nextCode() {
    var n = DB.all('patients').length + 1;
    return 'PT-' + ('0000' + n).slice(-4);
  }

  function patientRow(p) {
    var t = C.patientTotals(DB.all('invoices'), DB.all('payments'), p.id);
    var pk = DB.all('packages').filter(function (x) { return x.patientId === p.id; });
    var bal = 0;
    pk.forEach(function (x) { bal += Math.max(0, C.pkgBalance(x, DB.all('usage'), DB.all('adj'), DB.all('freezes'))); });
    return { p: p, totals: t, packages: pk.length, balance: bal };
  }

  var ViewsPatients = {
    list: function (ctx) {
      var q = (ctx.query.q || '').trim();
      var filter = ctx.query.filter || 'all';
      var rows = DB.all('patients').map(patientRow);

      if (q) {
        var qq = q.replace(/\D/g, '');
        rows = rows.filter(function (r) {
          return r.p.fullName.indexOf(q) > -1 || (qq && r.p.phone.indexOf(qq) > -1);
        });
      }
      if (filter === 'due') rows = rows.filter(function (r) { return r.totals.due > 0; });
      if (filter === 'active-pkg') rows = rows.filter(function (r) { return r.balance > 0; });

      rows.sort(function (a, b) { return b.p.createdAt - a.p.createdAt; });

      var html = '<div class="page-head"><div class="ph-text"><h1>المرضى</h1>' +
        '<div class="ph-sub">' + C.num(DB.all('patients').length) + ' مريض مسجل — البحث بالاسم أو الموبايل</div></div>' +
        '<div class="page-actions">' +
        (App.can('patients.edit') ? '<button class="btn primary" data-act="patient.new">' + UI.icon('plus') + ' مريض جديد</button>' : '') +
        '</div></div>';

      html += '<div class="card mb2"><div class="card-body" style="padding:10px 12px"><form data-form="patients.search" class="row" style="gap:8px">' +
        '<div class="grow" style="min-width:180px"><input class="input" name="q" value="' + UI.esc(q) + '" placeholder="ابحث بالاسم أو رقم الموبايل" aria-label="بحث"></div>' +
        '<div class="seg">' +
          '<button type="submit" class="' + (filter === 'all' ? 'on' : '') + '" name="filter" value="all">الكل</button>' +
          '<button type="submit" class="' + (filter === 'due' ? 'on' : '') + '" name="filter" value="due">عليهم متبقي</button>' +
          '<button type="submit" class="' + (filter === 'active-pkg' ? 'on' : '') + '" name="filter" value="active-pkg">عندهم رصيد</button>' +
        '</div>' +
        '<button class="btn" type="submit">' + UI.icon('search') + ' بحث</button>' +
      '</form></div></div>';

      if (!rows.length) {
        html += '<div class="card"><div class="card-body">' + UI.empty('users', 'مفيش نتايج', 'جرّب اسم تاني أو رقم موبايل.', App.can('patients.edit') ? '<button class="btn primary" data-act="patient.new">مريض جديد</button>' : '') + '</div></div>';
        return { title: 'المرضى', sub: '', html: html };
      }

      var mcards = '<div class="mcards">' + rows.map(function (r) {
        return '<div class="mcard" data-act="patient.open" data-id="' + r.p.id + '">' +
          '<div class="mc-top"><div><div class="mc-name">' + UI.esc(r.p.fullName) + '</div>' +
          '<div class="mc-meta">' + UI.esc(UI.fmtPhone(r.p.phone)) + ' · ' + UI.esc(r.p.code) + '</div></div>' +
          (r.p.medicalAlert ? '<span class="alert-flag">' + UI.icon('alert') + 'تنبيه</span>' : '') + '</div>' +
          '<div class="mc-foot"><span class="small muted">' + (r.balance ? 'رصيد ' + r.balance + ' جلسة' : 'مفيش رصيد') + '</span>' +
          '<span class="' + (r.totals.due ? 'chip bad' : 'chip ok') + '">' + (r.totals.due ? C.moneyC(r.totals.due) : 'مسدد') + '</span></div></div>';
      }).join('') + '</div>';

      html += '<div class="card"><div class="card-body tight">' + mcards + '<div class="table-wrap"><table class="t"><thead><tr>' +
        '<th>المريض</th><th>الموبايل</th><th class="num">الباكدجات</th><th class="num">رصيد الجلسات</th><th class="num">المتبقي</th><th></th>' +
        '</tr></thead><tbody>' + rows.map(function (r) {
          return '<tr class="clickable" data-act="patient.open" data-id="' + r.p.id + '">' +
            '<td><div class="t-name">' + UI.esc(r.p.fullName) + ' ' + (r.p.medicalAlert ? '<span class="badge amber" style="font-size:10px">تنبيه طبي</span>' : '') + '</div>' +
            '<div class="t-sub">' + UI.esc(r.p.code) + ' · ' + (r.p.gender === 'female' ? 'أنثى' : 'ذكر') + '</div></td>' +
            '<td dir="ltr" style="text-align:end" class="mono">' + UI.esc(UI.fmtPhone(r.p.phone)) + '</td>' +
            '<td class="num">' + r.packages + '</td>' +
            '<td class="num">' + (r.balance ? '<span class="badge green">' + r.balance + '</span>' : '<span class="muted">—</span>') + '</td>' +
            '<td class="num">' + (r.totals.due ? '<span style="color:var(--red);font-weight:700">' + C.money(r.totals.due) + '</span>' : '<span class="muted">0.00</span>') + '</td>' +
            '<td class="cell-actions">' + UI.icon('chevron') + '</td></tr>';
        }).join('') + '</tbody></table></div></div></div>';

      if (ctx.query.new === '1' && App.can('patients.edit')) setTimeout(function () { ViewsPatients.openForm(); }, 30);
      return { title: 'المرضى', sub: C.num(rows.length) + ' نتيجة', html: html };
    },

    openForm: function (id) {
      var p = id ? DB.get('patients', id) : null;
      var isNew = !p;
      p = p || { gender: 'female', source: '' };
      UI.modal({
        title: isNew ? 'مريض جديد' : 'تعديل بيانات المريض',
        size: 'wide',
        body: '<form data-form="patient.save" id="patient-form">' +
          '<input type="hidden" name="id" value="' + UI.esc(p.id || '') + '">' +
          '<div class="form-grid">' +
            '<div class="field"><label for="pf-name">الاسم الكامل *</label><input class="input" id="pf-name" name="fullName" value="' + UI.esc(p.fullName || '') + '" required></div>' +
            '<div class="field"><label for="pf-phone">رقم الموبايل *</label><input class="input" id="pf-phone" name="phone" dir="ltr" style="text-align:right" value="' + UI.esc(p.phone || '') + '" placeholder="2010xxxxxxx" required><span class="hint">بصيغة دولية للواتساب: 20 + الرقم بدون 0</span></div>' +
            '<div class="field"><label for="pf-alt">رقم تاني (اختياري)</label><input class="input" id="pf-alt" name="altPhone" dir="ltr" style="text-align:right" value="' + UI.esc(p.altPhone || '') + '"></div>' +
            '<div class="field"><label for="pf-gender">النوع</label><select class="select" id="pf-gender" name="gender"><option value="female" ' + (p.gender === 'female' ? 'selected' : '') + '>أنثى</option><option value="male" ' + (p.gender === 'male' ? 'selected' : '') + '>ذكر</option></select></div>' +
            '<div class="field"><label for="pf-bd">تاريخ الميلاد</label><input class="input" id="pf-bd" name="birthdate" type="date" value="' + UI.esc(p.birthdate || '') + '"></div>' +
            '<div class="field"><label for="pf-src">عرف العيادة منين</label><select class="select" id="pf-src" name="source"><option value="">—</option>' +
              ['توصية', 'سوشيال ميديا', 'يافطة', 'زيارة سابقة'].map(function (s) { return '<option ' + (p.source === s ? 'selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
            '<div class="field full"><label for="pf-addr">العنوان</label><input class="input" id="pf-addr" name="address" value="' + UI.esc(p.address || '') + '"></div>' +
            '<div class="field full"><label for="pf-alert">تنبيه طبي مختصر (بيظهر للاستقبال)</label><input class="input" id="pf-alert" name="medicalAlert" value="' + UI.esc(p.medicalAlert || '') + '" placeholder="مثال: حساسية من البنسلين / حامل / ضغط"><span class="hint">ده اللي الاستقبال بيشوفه — التفاصيل الطبية في الملف الطبي للدكتور.</span></div>' +
            '<div class="field full"><label for="pf-notes">ملاحظات عامة</label><textarea class="textarea" id="pf-notes" name="notes">' + UI.esc(p.notes || '') + '</textarea></div>' +
          '</div></form>',
        footer: '<button class="btn primary" data-act="patient.save">' + UI.icon('check') + ' حفظ</button>' +
          '<button class="btn ghost" data-close="1">إلغاء</button>'
      });
    }
  };

  root.ViewsPatients = ViewsPatients;

  App.register('/patients', {
    perm: 'patients.view',
    render: ViewsPatients.list
  });

  UI.action('patient.new', function () { ViewsPatients.openForm(); });
  UI.action('patient.edit', function (id) { ViewsPatients.openForm(id); });
  UI.action('patient.open', function (id) { UI.closeModal(); App.go('/patients/' + id); });
  UI.action('patient.save', function () {
    var f = document.getElementById('patient-form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  UI.form('patient.save', function (fd) {
    var id = fd.get('id');
    var name = String(fd.get('fullName') || '').trim();
    var phone = String(fd.get('phone') || '').replace(/\D/g, '');
    if (!name) return UI.toast('اكتب اسم المريض', 'err');
    if (phone.length < 10) return UI.toast('رقم الموبايل ناقص', 'err');
    var dup = DB.all('patients').filter(function (p) { return p.phone === phone && p.id !== id; })[0];
    if (dup) return UI.toast('الرقم ده متسجل قبل كده للمريض: ' + dup.fullName, 'err');

    var existing = id ? DB.get('patients', id) : null;
    var obj = {
      id: id || C.uid('pat'),
      code: existing ? existing.code : nextCode(),
      fullName: name,
      phone: phone,
      altPhone: String(fd.get('altPhone') || '').replace(/\D/g, ''),
      gender: fd.get('gender') || 'female',
      birthdate: fd.get('birthdate') || '',
      address: String(fd.get('address') || '').trim(),
      source: fd.get('source') || '',
      notes: String(fd.get('notes') || '').trim(),
      medicalAlert: String(fd.get('medicalAlert') || '').trim(),
      createdAt: existing ? existing.createdAt : C.now(),
      createdBy: existing ? existing.createdBy : App.user.id
    };
    DB.put('patients', obj);
    DB.log(App.user, existing ? 'patient.updated' : 'patient.created', 'patient', obj.id, { name: obj.fullName });
    UI.closeModal();
    UI.toast(existing ? 'اتعدلت بيانات المريض' : 'اتسجل المريض — ' + obj.code);
    if (existing) App.render(); else App.go('/patients/' + obj.id);
  });

  UI.form('patients.search', function (fd) {
    var q = String(fd.get('q') || '').trim();
    var filter = String(fd.get('filter') || 'all');
    App.go('/patients?q=' + encodeURIComponent(q) + '&filter=' + filter, true);
    App.render();
  });
})(typeof window !== 'undefined' ? window : globalThis);
