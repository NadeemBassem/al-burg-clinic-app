/* v-invoice-edit.js — invoice editor (draft → issue). */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;
  var S = null;

  function services() { return DB.all('services').filter(function (s) { return s.isActive; }); }
  function priceOf(sid) { var p = C.currentPrice(DB.all('prices'), sid); return p ? p.price : 0; }
  function pName(id) { var p = DB.get('patients', id); return p ? p.fullName : ''; }
  function doctors() { return DB.all('users').filter(function (u) { return u.role === 'doctor' && u.isActive; }); }
  function maxDiscPct() { return +DB.meta('receptionMaxDiscountPct', 10) || 0; }

  function blank(patientId) {
    return {
      id: null, patientId: patientId || '', doctorId: App.user.role === 'doctor' ? App.user.id : (doctors()[0] || {}).id,
      lines: [], gdType: 'percent', gdValue: 0, gdReason: '', instCount: 1, instStart: C.dayKey(C.addDays(C.now(), 7)), notes: ''
    };
  }

  function addLine(sid) {
    var s = DB.get('services', sid);
    var price = priceOf(sid);
    S.lines.push({
      key: C.uid('ln'), serviceId: sid, description: s.type === 'package'
        ? 'باكدج ' + s.packageSessions + ' جلسات — ' + s.name : s.name,
      qty: 1, unitPrice: price, dType: null, dValue: 0, covered: false
    });
  }

  function pkgFor(patientId, serviceId) {
    return DB.all('packages').filter(function (k) {
      return k.patientId === patientId && k.serviceId === serviceId &&
        C.pkgStatus(k, DB.all('usage'), DB.all('adj'), DB.all('freezes')) === 'active' &&
        C.pkgBalance(k, DB.all('usage'), DB.all('adj'), DB.all('freezes')) > 0;
    })[0];
  }

  function totals() {
    var ls = S.lines.map(function (l) {
      var unit = l.covered ? 0 : l.unitPrice;
      var c = C.computeLine({ qty: l.qty, unitPrice: unit, dType: l.covered ? null : l.dType, dValue: l.covered ? 0 : l.dValue });
      return c;
    });
    var subtotal = ls.reduce(function (a, c) { return a + c.lineTotal; }, 0);
    var gdAmount = C.discountAmount(subtotal, S.gdType, S.gdValue);
    return { subtotal: subtotal, gdAmount: gdAmount, total: subtotal - gdAmount, lines: ls };
  }

  function totalsHtml() {
    var t = totals();
    return '<div class="totals-box"><div class="totals-line"><span class="tl">المجموع الفرعي</span><span class="tv">' + C.money(t.subtotal) + '</span></div>' +
      '<div class="totals-line"><span class="tl">الخصم العام</span><span class="tv">− ' + C.money(t.gdAmount) + '</span></div>' +
      '<div class="totals-line grand"><span class="tl">الإجمالي</span><span class="tv">' + C.money(t.total) + '</span></div>' +
      (S.instCount > 1 ? '<div class="totals-line"><span class="tl">' + S.instCount + ' أقساط × </span><span class="tv">' + C.money(Math.floor(t.total / S.instCount)) + '</span></div>' : '') +
      '</div>';
  }

  function linesHtml() {
    if (!S.lines.length) {
      return '<div class="empty" style="padding:22px">' + UI.icon('receipt') + '<div class="et">مفيش بنود لسه</div><div class="ed">اختار خدمة من تحت وابدأ.</div></div>';
    }
    var t = totals();
    return '<div class="scroll-x"><table class="inv-lines"><thead><tr>' +
      '<th style="min-width:190px">الخدمة</th><th style="width:64px">الكمية</th><th style="width:100px">سعر الوحدة</th>' +
      '<th style="width:150px">الخصم</th><th style="width:100px">قبل الخصم</th><th style="width:100px">الصافي</th><th style="width:36px"></th>' +
      '</tr></thead><tbody>' + S.lines.map(function (l, i) {
        var c = t.lines[i];
        var pkg = pkgFor(S.patientId, l.serviceId);
        return '<tr data-row="' + l.key + '">' +
          '<td><div style="font-weight:600">' + UI.esc(l.description) + '</div>' +
            (l.covered ? '<span class="badge green" style="font-size:10px">مغطاة بالباكدج</span>' :
              (pkg ? '<button class="btn sm ghost" style="padding:0 6px;height:22px;font-size:11px" data-act="ie.cover" data-id="' + l.key + '">تغطية من الباكدج (' + C.pkgBalance(pkg, DB.all('usage'), DB.all('adj'), DB.all('freezes')) + ')</button>' : '')) + '</td>' +
          '<td><input class="input" type="number" min="1" value="' + l.qty + '" data-ie="qty" data-key="' + l.key + '" aria-label="الكمية"></td>' +
          '<td class="num">' + (l.covered ? '<span class="muted">0.00</span>' : '<input class="input" type="number" step="0.01" value="' + C.fromP(l.unitPrice) + '" data-ie="unit" data-key="' + l.key + '" aria-label="سعر الوحدة">') + '</td>' +
          '<td><div class="row tight" style="flex-wrap:nowrap">' +
            '<select class="select" data-ie="dtype" data-key="' + l.key + '" style="width:66px" ' + (l.covered ? 'disabled' : '') + '>' +
              '<option value="" ' + (!l.dType ? 'selected' : '') + '>بدون</option>' +
              '<option value="percent" ' + (l.dType === 'percent' ? 'selected' : '') + '>%</option>' +
              '<option value="amount" ' + (l.dType === 'amount' ? 'selected' : '') + '>مبلغ</option></select>' +
            '<input class="input" type="number" step="0.01" min="0" value="' + (l.dType === 'percent' ? l.dValue : (l.dType === 'amount' ? C.fromP(l.dValue) : '')) + '" data-ie="dval" data-key="' + l.key + '" style="width:64px" ' + (l.covered ? 'disabled' : '') + ' aria-label="قيمة الخصم">' +
          '</div>' + (c.dAmount ? '<div class="tiny muted" style="margin-top:2px">إجمالي الخصم − ' + C.money(c.dAmount * Math.max(1, Math.round(l.qty || 1))) + '</div>' : '') + '</td>' +
          '<td class="num">' + C.money(l.unitPrice * Math.max(1, Math.round(l.qty || 1))) + '</td>' +
          '<td class="num" style="font-weight:700">' + C.money(c.lineTotal) + '</td>' +
          '<td><button class="btn sm ghost" data-act="ie.delline" data-id="' + l.key + '" title="حذف البند" aria-label="حذف البند">' + UI.icon('trash') + '</button></td>' +
          '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  var ViewsInvoiceEdit = {
    render: function (ctx) {
      var existing = ctx.params.id ? DB.get('invoices', ctx.params.id) : null;
      if (existing && existing.status !== 'draft') {
        App.go('/invoices/' + existing.id, true);
        return { title: '', html: '' };
      }
      if (!S || (existing && S.id !== existing.id) || (!existing && S.id)) {
        if (existing) {
          S = {
            id: existing.id, patientId: existing.patientId, doctorId: existing.doctorId,
            lines: DB.all('lines').filter(function (l) { return l.invoiceId === existing.id && !l.deletedAt; }).map(function (l) {
              return { key: l.id, serviceId: l.serviceId, description: l.description, qty: l.qty, unitPrice: l.unitPrice, dType: l.dType, dValue: l.dValue, covered: !!l.coveredByPackageId, enteredBy: l.enteredBy, enteredRole: l.enteredRole };
            }),
            gdType: existing.gdType || 'percent', gdValue: existing.gdValue || 0, gdReason: existing.gdReason || '',
            instCount: 1, instStart: C.dayKey(C.addDays(C.now(), 7)), notes: existing.notes || ''
          };
        } else {
          S = blank(ctx.query.patient);
        }
      }
      if (!existing && ctx.query.patient) S.patientId = ctx.query.patient;
      if (!existing && !S.lines.length) { /* keep empty */ }

      var patients = DB.all('patients').sort(function (a, b) { return a.fullName.localeCompare(b.fullName, 'ar'); });
      var isRec = App.user.role === 'reception';
      var t = totals();

      var html = '<div class="page-head"><div class="ph-text"><div class="row tight"><a class="btn sm ghost" href="#/invoices">' + UI.icon('arrowLeft') + ' الفواتير</a></div>' +
        '<h1 class="mt1">فاتورة جديدة</h1><div class="ph-sub">السعر بيتاخد من تاريخ الأسعار وقت الإصدار — والفاتورة بتحفظه بعد كده.</div></div>' +
        '<div class="page-actions"><button class="btn" data-act="ie.draft">حفظ كمسودة</button>' +
        '<button class="btn primary" data-act="ie.issue">' + UI.icon('check') + ' إصدار الفاتورة</button></div></div>';

      html += '<div class="grid split-2-1"><div class="stack">';
      html += '<div class="card"><div class="card-head"><h3>بيانات الفاتورة</h3></div><div class="card-body"><div class="form-grid">' +
        '<div class="field"><label>المريض *</label><select class="select" id="ie-patient">' +
          '<option value="">— اختار المريض —</option>' + patients.map(function (p) {
            return '<option value="' + p.id + '" ' + (S.patientId === p.id ? 'selected' : '') + '>' + UI.esc(p.fullName) + ' — ' + UI.esc(UI.fmtPhone(p.phone)) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="field"><label>الدكتور المعالج</label><select class="select" id="ie-doctor">' + doctors().map(function (d) {
          return '<option value="' + d.id + '" ' + (S.doctorId === d.id ? 'selected' : '') + '>' + UI.esc(d.name) + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field full"><label>ملاحظة على الفاتورة</label><input class="input" id="ie-notes" value="' + UI.esc(S.notes) + '" placeholder="اختياري"></div>' +
        '</div></div></div>';

      html += '<div class="card"><div class="card-head"><h3>البنود</h3><div class="grow"></div>' +
        '<select class="select" id="ie-addsvc" style="width:auto;min-width:200px"><option value="">+ ضيف خدمة…</option>' +
        services().map(function (s) {
          return '<option value="' + s.id + '">' + UI.esc(s.name) + ' — ' + C.money(priceOf(s.id)) + '</option>';
        }).join('') + '</select></div>' +
        '<div class="card-body tight" id="ie-lines">' + linesHtml() + '</div></div>';

      html += '</div><div class="stack">';
      html += '<div class="card"><div class="card-head"><h3>الإجماليات</h3></div><div class="card-body"><div id="ie-totals">' + totalsHtml() + '</div>' +
        '<div class="divider"></div>' +
        '<div class="field"><label>الخصم العام</label><div class="row tight" style="flex-wrap:nowrap">' +
          '<select class="select" id="ie-gdtype" style="width:80px"><option value="percent" ' + (S.gdType === 'percent' ? 'selected' : '') + '>%</option><option value="amount" ' + (S.gdType === 'amount' ? 'selected' : '') + '>مبلغ</option></select>' +
          '<input class="input" type="number" step="0.01" min="0" id="ie-gdval" value="' + (S.gdType === 'percent' ? S.gdValue : C.fromP(S.gdValue)) + '">' +
        '</div><span class="hint">' + (isRec ? 'حد الاستقبال ' + maxDiscPct() + '% — اللي فوقه محتاج موافقة الأدمن.' : 'بيتسجل باسم اللي عمله.') + '</span></div>' +
        '<div class="field"><label>سبب الخصم</label><input class="input" id="ie-gdreason" value="' + UI.esc(S.gdReason) + '" placeholder="مثال: عرض رمضان / عميل دائم"></div>' +
        '<div class="divider"></div>' +
        '<div class="form-grid"><div class="field"><label>عدد الأقساط</label><input class="input" type="number" min="1" max="12" id="ie-instcount" value="' + S.instCount + '"></div>' +
        '<div class="field"><label>أول استحقاق</label><input class="input" type="date" id="ie-inststart" value="' + S.instStart + '"></div></div>' +
        '</div></div>';
      html += '</div></div>';
      return { title: 'فاتورة جديدة', sub: S.patientId ? pName(S.patientId) : '', html: html };
    },

    after: function () {
      var pat = document.getElementById('ie-patient');
      if (pat) pat.onchange = function () { S.patientId = pat.value; App.render(); };
      var doc = document.getElementById('ie-doctor');
      if (doc) doc.onchange = function () { S.doctorId = doc.value; };
      var add = document.getElementById('ie-addsvc');
      if (add) add.onchange = function () {
        if (!add.value) return;
        addLine(add.value); add.value = '';
        App.render();
      };
      var notes = document.getElementById('ie-notes');
      if (notes) notes.oninput = function () { S.notes = notes.value; };
      var gdt = document.getElementById('ie-gdtype');
      if (gdt) gdt.onchange = function () { S.gdType = gdt.value; refreshTotals(); };
      var gdv = document.getElementById('ie-gdval');
      if (gdv) gdv.oninput = function () { S.gdValue = gdt.value === 'percent' ? (+gdv.value || 0) : C.toP(gdv.value); refreshTotals(); };
      var gdr = document.getElementById('ie-gdreason');
      if (gdr) gdr.oninput = function () { S.gdReason = gdr.value; };
      var ic = document.getElementById('ie-instcount');
      if (ic) ic.onchange = function () { S.instCount = Math.max(1, Math.min(12, +ic.value || 1)); refreshTotals(); };
      var ist = document.getElementById('ie-inststart');
      if (ist) ist.onchange = function () { S.instStart = ist.value; };

      Array.prototype.forEach.call(document.querySelectorAll('[data-ie]'), function (inp) {
        inp.onchange = function () {
          var key = inp.getAttribute('data-key');
          var field = inp.getAttribute('data-ie');
          var l = S.lines.filter(function (x) { return x.key === key; })[0];
          if (!l) return;
          if (field === 'qty') l.qty = Math.max(1, +inp.value || 1);
          if (field === 'unit') l.unitPrice = C.toP(inp.value);
          if (field === 'dtype') l.dType = inp.value || null;
          if (field === 'dval') l.dValue = l.dType === 'percent' ? (+inp.value || 0) : C.toP(inp.value);
          if (l.dType && l.dValue > 0 && App.user.role === 'reception') {
            var pct = l.dType === 'percent' ? l.dValue : (l.unitPrice ? (l.dValue / l.unitPrice * 100) : 0);
            if (pct > maxDiscPct() + 0.001) {
              UI.toast('الخصم ' + Math.round(pct) + '% فوق حد الاستقبال (' + maxDiscPct() + '%) — محتاج موافقة الأدمن', 'warn');
            }
          }
          App.render();
        };
      });
    }
  };

  function refreshTotals() {
    var el = document.getElementById('ie-totals');
    if (el) el.innerHTML = totalsHtml();
  }

  root.ViewsInvoiceEdit = ViewsInvoiceEdit;

  App.register('/invoices/new', { perm: 'invoice.create', render: function (ctx) { return ViewsInvoiceEdit.render(ctx); }, after: function () { ViewsInvoiceEdit.after(); } });
  App.register('/invoices/:id/edit', { perm: 'invoice.create', render: function (ctx) { return ViewsInvoiceEdit.render(ctx); }, after: function () { ViewsInvoiceEdit.after(); } });

  UI.action('invoice.new', function (pid) {
    UI.closeModal();
    S = null;
    var valid = pid && DB.get('patients', pid) ? pid : '';
    App.go('/invoices/new' + (valid ? '?patient=' + valid : ''));
  });
  UI.action('ie.delline', function (key) {
    var l = S.lines.filter(function (x) { return x.key === key; })[0];
    if (!l) return;
    var hasPay = S.id && DB.all('payments').some(function (p) { return p.invoiceId === S.id; });
    var byDoctor = l.enteredRole === 'doctor' || (l.enteredBy && (DB.get('users', l.enteredBy) || {}).role === 'doctor');
    UI.modal({
      title: 'حذف بند من الفاتورة',
      size: 'slim',
      body: '<p class="small">هيتشال «' + UI.esc(l.description) + '» من الفاتورة والحساب، ويفضل في سجل التغييرات.</p>' +
        (byDoctor || hasPay ? '<div class="inline-note mt2">' + UI.icon('alert') + ' البند ده دخل من دكتور' + (hasPay ? ' والفاتورة عليها دفعات' : '') + ' — الدكتور هيوصله إشعار بالحذف.</div>' : '') +
        '<div class="field mt2"><label>سبب الحذف (اختياري)</label><input class="input" id="dl-reason" placeholder="مثال: الجلسة محسوبة مرتين"></div>',
      footer: '<button class="btn danger" data-act="ie.delline.confirm" data-id="' + key + '">حذف البند</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
  });
  UI.action('ie.delline.confirm', function (key) {
    var l = S.lines.filter(function (x) { return x.key === key; })[0];
    var reasonEl = document.getElementById('dl-reason');
    var reason = reasonEl ? reasonEl.value : '';
    S.lines = S.lines.filter(function (x) { return x.key !== key; });
    if (l) {
      DB.log(App.user, 'line.deleted', 'invoice', S.id || 'draft', { service: l.description, amount: l.unitPrice * l.qty, reason: reason });
      var docId = l.enteredBy && (DB.get('users', l.enteredBy) || {}).role === 'doctor' ? l.enteredBy : S.doctorId;
      if (docId) {
        DB.notifyUser(docId, 'line_deleted', 'الاستقبال شال بند من فاتورة',
          'فاتورة ' + (S.id ? (DB.get('invoices', S.id) || {}).number || 'مسودة' : 'مسودة') + ' — ' + pName(S.patientId) +
          ': اتشال بند «' + l.description + '» بقيمة ' + C.moneyC(l.unitPrice * l.qty) + '.' + (reason ? ' السبب: ' + reason : ''),
          'invoice', S.id || null);
      }
    }
    UI.closeModal();
    UI.toast('اتشال البند' + (l && l.enteredRole === 'doctor' ? ' — الدكتور وصله إشعار' : ''));
    App.render();
  });
  UI.action('ie.cover', function (key) {
    var l = S.lines.filter(function (x) { return x.key === key; })[0];
    if (!l) return;
    var pkg = pkgFor(S.patientId, l.serviceId);
    if (!pkg) return UI.toast('مفيش رصيد في باكدج للخدمة دي', 'err');
    l.covered = !l.covered;
    l.pkgId = l.covered ? pkg.id : null;
    App.render();
  });
  UI.action('ie.draft', function () { save(false); });
  UI.action('ie.issue', function () { save(true); });

  function save(issue) {
    if (!S.patientId) return UI.toast('اختار المريض الأول', 'err');
    if (!S.lines.length) return UI.toast('ضيف بند واحد على الأقل', 'err');
    var t = totals();
    if (S.gdValue > 0 && !S.gdReason.trim()) return UI.toast('سبب الخصم العام مطلوب', 'err');
    if (S.gdType === 'percent' && S.gdValue > 100) return UI.toast('نسبة الخصم أكبر من 100%', 'err');
    if (S.gdType === 'amount' && S.gdValue > t.subtotal) return UI.toast('الخصم العام أكبر من المجموع الفرعي', 'err');
    if (App.user.role === 'reception') {
      var subPct = t.subtotal ? (t.gdAmount / t.subtotal * 100) : 0;
      if (subPct > maxDiscPct() + 0.001) {
        DB.notifyUser('u_admin', 'discount_over_limit', 'خصم فوق حد الاستقبال',
          App.user.name + ' حاول يعمل خصم عام ' + Math.round(subPct) + '% على فاتورة ' + pName(S.patientId) + ' — الحد المسموح ' + maxDiscPct() + '%.',
          'invoice', S.id);
        return UI.toast('الخصم ده فوق حدك (' + maxDiscPct() + '%) — طلب موافقة اتبعت للأدمن', 'err');
      }
    }

    var inv = S.id ? DB.get('invoices', S.id) : null;
    var isNew = !inv;
    if (isNew) inv = { id: C.uid('inv'), createdAt: C.now(), createdBy: App.user.id, status: 'draft', number: null, issuedBy: null, issuedAt: null };

    // remove old lines then rewrite
    DB.all('lines').filter(function (l) { return l.invoiceId === inv.id; }).forEach(function (l) { DB.del('lines', l.id, { silent: true }); });

    inv.patientId = S.patientId;
    inv.doctorId = S.doctorId;
    inv.notes = S.notes;
    inv.subtotal = t.subtotal;
    inv.gdType = S.gdValue > 0 ? S.gdType : null;
    inv.gdValue = S.gdValue > 0 ? S.gdValue : 0;
    inv.gdAmount = t.gdAmount;
    inv.gdReason = S.gdReason;
    inv.total = t.total;

    S.lines.forEach(function (l, i) {
      var c = t.lines[i];
      DB.put('lines', {
        id: C.uid('ln'), invoiceId: inv.id, serviceId: l.serviceId, description: l.description,
        qty: l.qty, unitPrice: l.covered ? 0 : l.unitPrice, dType: l.covered ? null : l.dType,
        dValue: l.covered ? 0 : l.dValue, dAmount: c.dAmount, netUnit: c.netUnit, lineTotal: c.lineTotal,
        coveredByPackageId: l.covered ? (l.pkgId || null) : null,
        enteredBy: App.user.id, enteredRole: App.user.role, deletedAt: null
      }, { silent: true });
    });

    if (issue) {
      inv.number = nextNumber();
      inv.issuedAt = C.now();
      inv.issuedBy = App.user.id;
      var paid = C.invoicePaid(DB.all('payments'), inv.id);
      inv.status = C.invoiceStatus(inv.total, paid, false);

      if (S.instCount > 1 && inv.total > 0) {
        DB.all('installments').filter(function (x) { return x.invoiceId === inv.id; }).forEach(function (x) { DB.del('installments', x.id, { silent: true }); });
        var base = Math.floor(inv.total / S.instCount);
        for (var i = 0; i < S.instCount; i++) {
          var amt = i === S.instCount - 1 ? inv.total - base * (S.instCount - 1) : base;
          DB.put('installments', {
            id: C.uid('ins'), invoiceId: inv.id, seq: i + 1,
            dueDate: C.startOfDayKey(S.instStart) + i * 30 * 86400000, amount: amt, status: 'due'
          }, { silent: true });
        }
      }

      // packages bought on this invoice
      S.lines.forEach(function (l) {
        var s = DB.get('services', l.serviceId);
        if (!s || s.type !== 'package' || l.covered) return;
        var exists = DB.all('packages').filter(function (p) { return p.invoiceId === inv.id && p.serviceId === s.id; })[0];
        if (exists) return;
        var months = +DB.meta('packageValidityMonths', 6) || 6;
        DB.put('packages', {
          id: C.uid('pkg'), patientId: S.patientId, serviceId: s.id,
          sessionsTotal: (s.packageSessions || 10) * l.qty,
          priceTotal: C.computeLine({ qty: l.qty, unitPrice: l.unitPrice, dType: l.dType, dValue: l.dValue }).lineTotal,
          soldBy: App.user.id, soldAt: C.now(), expiresAt: C.addDays(C.now(), months * 30),
          status: 'active', invoiceId: inv.id
        }, { silent: true });
      });
    }

    DB.put('invoices', inv);
    DB.log(App.user, issue ? 'invoice.issued' : 'invoice.draft', 'invoice', inv.id, { number: inv.number, total: inv.total });
    S = null;
    UI.toast(issue ? 'اتصدرت الفاتورة ' + inv.number : 'اتحفظت مسودة');
    App.go('/invoices/' + inv.id);
  }

  function nextNumber() {
    var prefix = DB.meta('invoicePrefix', 'INV');
    var year = C.dayKey(C.now()).slice(0, 4);
    var max = 0;
    DB.all('invoices').forEach(function (i) {
      if (!i.number) return;
      var m = /-(\d+)$/.exec(i.number);
      if (m) max = Math.max(max, +m[1]);
    });
    return prefix + '-' + year + '-' + ('00000' + (max + 1)).slice(-5);
  }

  root.nextInvoiceNumber = nextNumber;
})(typeof window !== 'undefined' ? window : globalThis);
