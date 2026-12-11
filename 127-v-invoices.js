/* v-invoices.js — invoice list, invoice document, payments on invoice. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;
  var METHODS = { cash: 'كاش', visa: 'فيزا', instapay: 'إنستاباي', vodafone: 'فودافون كاش', transfer: 'تحويل' };

  function pName(id) { var p = DB.get('patients', id); return p ? p.fullName : '—'; }
  function uName(id) { var u = DB.get('users', id); return u ? u.name : '—'; }
  function settings(k) { return DB.meta(k, ''); }

  var ViewsInvoices = {
    list: function (ctx) {
      var q = (ctx.query.q || '').trim();
      var st = ctx.query.st || 'all';
      var list = DB.all('invoices').slice();
      if (q) list = list.filter(function (i) { return (i.number || '').indexOf(q) > -1 || pName(i.patientId).indexOf(q) > -1; });
      if (st !== 'all') list = list.filter(function (i) { return i.status === st; });
      list.sort(function (a, b) { return (b.issuedAt || b.createdAt) - (a.issuedAt || a.createdAt); });
      var pays = DB.all('payments');

      var totalDue = DB.all('invoices').reduce(function (s, i) {
        if (i.status === 'draft' || i.status === 'cancelled') return s;
        return s + C.invoiceDue(i, pays);
      }, 0);

      var html = '<div class="page-head"><div class="ph-text"><h1>الفواتير</h1>' +
        '<div class="ph-sub">' + C.num(list.length) + ' فاتورة · إجمالي المتبقي على المرضى ' + C.moneyC(totalDue) + '</div></div>' +
        '<div class="page-actions">' + (App.can('invoice.create') ? '<button class="btn primary" data-act="invoice.new">' + UI.icon('plus') + ' فاتورة جديدة</button>' : '') + '</div></div>';

      html += '<div class="card mb2"><div class="card-body" style="padding:10px 12px"><form data-form="invoices.filter" class="row" style="gap:8px">' +
        '<div class="grow" style="min-width:170px"><input class="input" name="q" value="' + UI.esc(q) + '" placeholder="رقم الفاتورة أو اسم المريض"></div>' +
        '<select class="select" name="st" style="width:auto;min-width:150px">' +
        [['all', 'كل الحالات'], ['open', 'مفتوحة'], ['partial', 'مدفوعة جزئيًا'], ['paid', 'مدفوعة'], ['draft', 'مسودة'], ['cancelled', 'ملغاة']].map(function (o) {
          return '<option value="' + o[0] + '" ' + (st === o[0] ? 'selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select>' +
        '<button class="btn" type="submit">' + UI.icon('search') + ' بحث</button></form></div></div>';

      if (!list.length) {
        html += '<div class="card"><div class="card-body">' + UI.empty('receipt', 'مفيش فواتير', '') + '</div></div>';
      } else {
        html += '<div class="card"><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr>' +
          '<th>الفاتورة</th><th>المريض</th><th>التاريخ</th><th class="num">الإجمالي</th><th class="num">المدفوع</th><th class="num">المتبقي</th><th>الحالة</th><th></th>' +
          '</tr></thead><tbody>' + list.map(function (i) {
            var paid = C.invoicePaid(pays, i.id);
            var stt = C.INV_STATUS[i.status] || C.INV_STATUS.open;
            return '<tr class="clickable" data-act="invoice.open" data-id="' + i.id + '">' +
              '<td class="t-name">' + UI.esc(i.number || 'مسودة') + '</td>' +
              '<td>' + UI.esc(pName(i.patientId)) + '</td>' +
              '<td>' + C.fmtDateShort(i.issuedAt || i.createdAt) + '</td>' +
              '<td class="num">' + C.money(i.total) + '</td><td class="num">' + C.money(paid) + '</td>' +
              '<td class="num">' + (i.total - paid > 0 ? '<b style="color:var(--red)">' + C.money(i.total - paid) + '</b>' : '0.00') + '</td>' +
              '<td>' + UI.badge(stt.label, stt.cls) + '</td><td class="cell-actions">' + UI.icon('chevron') + '</td></tr>';
          }).join('') + '</tbody></table></div></div></div>';
      }
      if (ctx.query.new === '1' && App.can('invoice.create')) setTimeout(function () { App.go('/invoices/new'); }, 30);
      return { title: 'الفواتير', sub: '', html: html };
    },

    view: function (ctx) {
      var inv = DB.get('invoices', ctx.params.id);
      if (!inv) return { title: 'فاتورة', html: '<div class="card"><div class="card-body">' + UI.empty('alert', 'الفاتورة مش موجودة', '', '<a class="btn" href="#/invoices">رجوع</a>') + '</div></div>' };
      var lines = DB.all('lines').filter(function (l) { return l.invoiceId === inv.id; });
      var active = lines.filter(function (l) { return !l.deletedAt; });
      var deleted = lines.filter(function (l) { return l.deletedAt; });
      var pays = DB.all('payments').filter(function (p) { return p.invoiceId === inv.id; });
      var insts = DB.all('installments').filter(function (i) { return i.invoiceId === inv.id; }).sort(function (a, b) { return a.seq - b.seq; });
      var paid = C.invoicePaid(DB.all('payments'), inv.id);
      var due = Math.max(0, inv.total - paid);
      var st = C.INV_STATUS[inv.status] || C.INV_STATUS.open;

      var actions = '<div class="page-head"><div class="ph-text"><div class="row tight"><a class="btn sm ghost" href="#/invoices">' + UI.icon('arrowLeft') + ' الفواتير</a></div>' +
        '<h1 class="mt1">' + UI.esc(inv.number || 'مسودة — لسه ماتصدرتش') + '</h1>' +
        '<div class="ph-sub">' + UI.esc(pName(inv.patientId)) + ' · ' + (inv.issuedAt ? C.fmtDT(inv.issuedAt) : 'مسودة') + ' · ' + UI.esc(uName(inv.doctorId)) + '</div></div>' +
        '<div class="page-actions">' + UI.badge(st.label, st.cls) +
        '<button class="btn" data-act="invoice.print">' + UI.icon('print') + ' طباعة</button>' +
        '<button class="btn" data-act="invoice.export">' + UI.icon('download') + ' CSV</button>' +
        (inv.status === 'draft' ? '<a class="btn primary" href="#/invoices/' + inv.id + '/edit">تعديل المسودة</a>' : '') +
        (inv.status !== 'cancelled' && inv.status !== 'draft' && due > 0 && App.can('payment.record') ? '<button class="btn primary" data-act="payment.new" data-id="' + inv.id + '">' + UI.icon('card') + ' تسجيل دفعة</button>' : '') +
        (inv.status !== 'cancelled' && inv.status !== 'draft' && App.can('invoice.create') ? '<button class="btn" data-act="invoice.wa" data-id="' + inv.id + '">' + UI.icon('wa') + ' واتساب</button>' : '') +
        (inv.status !== 'cancelled' && inv.status !== 'draft' && App.can('users.manage') ? '<button class="btn danger" data-act="invoice.void" data-id="' + inv.id + '">إلغاء</button>' : '') +
        '</div></div>';

      var doc = '<div class="inv-doc">' +
        '<div class="inv-doc-head"><div class="idh-brand">' +
        '<div><div class="idh-name">' + UI.esc(settings('clinicName')) + '</div>' +
        '<div class="idh-sub">' + UI.esc(settings('address')) + '<br>ت: ' + UI.esc(settings('phone')) + '</div></div></div>' +
        '<div class="idh-meta"><b>' + UI.esc(inv.number || 'مسودة') + '</b><br>' +
        (inv.issuedAt ? C.fmtDate(inv.issuedAt) + ' — ' + C.fmtTime(inv.issuedAt) : '') + '<br>' +
        'المريض: ' + UI.esc(pName(inv.patientId)) + '<br>' + UI.esc(uName(inv.doctorId)) + '</div>' +
        '<div class="idh-logo"><img src="emblem.png" alt=""></div></div>' +
        '<table><thead><tr><th>الخدمة</th><th class="num">الكمية</th><th class="num">سعر الوحدة</th><th class="num">قبل الخصم</th><th class="num">الخصم</th><th class="num">الصافي</th></tr></thead><tbody>' +
        active.map(function (l) {
          var qty = Math.max(1, Math.round(l.qty || 1));
          var before = l.unitPrice * qty;
          var discTotal = l.dAmount * qty;
          var disc = l.dAmount ? (l.dType === 'percent' ? l.dValue + '% (' + C.money(discTotal) + ')' : C.money(discTotal)) : '—';
          return '<tr><td>' + UI.esc(l.description) + (l.coveredByPackageId ? ' <span class="badge green" style="font-size:10px">مغطاة بالباكدج</span>' : '') + '</td>' +
            '<td class="num">' + qty + '</td><td class="num">' + C.money(l.unitPrice) + '</td>' +
            '<td class="num">' + C.money(before) + '</td><td class="num">' + disc + '</td>' +
            '<td class="num" style="font-weight:600">' + C.money(l.lineTotal) + '</td></tr>';
        }).join('') + '</tbody></table>' +
        '<div style="display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap">' +
        '<div style="flex:1;min-width:200px">' + (insts.length ? '<div class="xs muted mb1">جدول الأقساط</div><table><thead><tr><th>#</th><th>الاستحقاق</th><th class="num">المبلغ</th><th>الحالة</th></tr></thead><tbody>' +
          insts.map(function (i) {
            var s = C.installmentStatus(i, DB.all('payments'));
            return '<tr><td>' + i.seq + '</td><td>' + C.fmtDateShort(i.dueDate) + '</td><td class="num">' + C.money(i.amount) + '</td><td>' + s.label + '</td></tr>';
          }).join('') + '</tbody></table>' : '') + '</div>' +
        '<div style="min-width:230px;flex:0 0 260px">' +
          '<div class="totals-box"><div class="totals-line"><span class="tl">المجموع الفرعي</span><span class="tv">' + C.money(inv.subtotal) + '</span></div>' +
          (inv.gdAmount ? '<div class="totals-line"><span class="tl">خصم عام ' + (inv.gdType === 'percent' ? '(' + inv.gdValue + '%)' : '') + '</span><span class="tv">− ' + C.money(inv.gdAmount) + '</span></div>' : '') +
          '<div class="totals-line grand"><span class="tl">الإجمالي</span><span class="tv">' + C.money(inv.total) + '</span></div>' +
          '<div class="totals-line"><span class="tl">المدفوع</span><span class="tv">' + C.money(paid) + '</span></div>' +
          '<div class="totals-line ' + (due ? 'due' : '') + '"><span class="tl">المتبقي</span><span class="tv">' + C.money(due) + '</span></div></div>' +
        '</div></div>' +
        '<div class="inv-doc-foot"><div>' + UI.esc(settings('invoiceFooter')) + '<br>أصدرها: ' + UI.esc(uName(inv.issuedBy)) + '</div>' +
        '<div class="sign-line">توقيع المستلم</div></div>' +
        '</div>';

      var below = '<div class="grid g-2 mt2 no-print">';
      below += '<div class="card"><div class="card-head"><h3>الدفعات</h3><div class="grow"></div><span class="small muted">' + pays.length + '</span></div><div class="card-body tight">' +
        (pays.length ? '<table class="mini-table"><thead><tr><th>التاريخ</th><th>الطريقة</th><th>سجلها</th><th class="num">المبلغ</th></tr></thead><tbody>' +
          pays.sort(function (a, b) { return b.paidAt - a.paidAt; }).map(function (p) {
            return '<tr><td>' + C.fmtDateShort(p.paidAt) + '</td><td>' + (METHODS[p.method] || p.method) + (p.ref ? ' · ' + UI.esc(p.ref) : '') + '</td>' +
              '<td>' + UI.esc(uName(p.recordedBy)) + '</td><td class="num">' + (p.direction === 'out' ? '− ' : '') + C.money(p.amount) + '</td></tr>';
          }).join('') + '</tbody></table>' : '<div class="card-body muted small">مفيش دفعات مسجلة.</div>') +
        '</div></div>';
      if (deleted.length) {
        below += '<div class="card"><div class="card-head"><h3>بنود محذوفة (في السجل بس)</h3></div><div class="card-body tight">' +
          '<table class="mini-table"><thead><tr><th>البند</th><th class="num">المبلغ</th><th>حذفه</th><th>السبب</th></tr></thead><tbody>' +
          deleted.map(function (l) {
            return '<tr><td>' + UI.esc(l.description) + '</td><td class="num">' + C.money(l.lineTotal) + '</td>' +
              '<td>' + UI.esc(uName(l.deletedBy)) + ' · ' + C.fmtDateShort(l.deletedAt) + '</td><td class="muted">' + UI.esc(l.deletedReason || '—') + '</td></tr>';
          }).join('') + '</tbody></table></div></div>';
      }
      below += '</div>';

      return { title: inv.number || 'مسودة', sub: pName(inv.patientId), html: actions + doc + below };
    }
  };

  root.ViewsInvoices = ViewsInvoices;
  root.PAY_METHODS = METHODS;

  App.register('/invoices', { perm: 'invoice.create', render: ViewsInvoices.list });
  App.register('/invoices/:id', { perm: 'invoice.create', render: ViewsInvoices.view });

  UI.action('invoice.open', function (id) { UI.closeModal(); App.go('/invoices/' + id); });
  UI.action('invoice.print', function () { window.print(); });
  UI.action('invoice.export', function (id) {
    var inv = DB.get('invoices', id) || DB.get('invoices', App.parseHash().path.split('/')[2]);
    if (!inv) return;
    var rows = [['الفاتورة', inv.number || 'مسودة'], ['المريض', pName(inv.patientId)], ['التاريخ', inv.issuedAt ? C.fmtDateShort(inv.issuedAt) : ''], []];
    rows.push(['الخدمة', 'الكمية', 'سعر الوحدة', 'قبل الخصم', 'الخصم', 'الصافي']);
    DB.all('lines').filter(function (l) { return l.invoiceId === inv.id && !l.deletedAt; }).forEach(function (l) {
      rows.push([l.description, l.qty, C.money(l.unitPrice), C.money(l.unitPrice * Math.max(1, Math.round(l.qty || 1))), C.money(l.dAmount * Math.max(1, Math.round(l.qty || 1))), C.money(l.lineTotal)]);
    });
    rows.push([], ['المجموع الفرعي', C.money(inv.subtotal)], ['خصم عام', C.money(inv.gdAmount)], ['الإجمالي', C.money(inv.total)]);
    UI.csv('invoice-' + (inv.number || 'draft') + '.csv', rows);
  });
  UI.action('invoice.wa', function (id) {
    var inv = DB.get('invoices', id);
    if (!inv) return;
    var p = DB.get('patients', inv.patientId);
    var cons = DB.first('consents', function (c) { return c.patientId === p.id && c.type === 'whatsapp' && c.status === 'granted'; });
    if (!cons) return UI.toast('مفيش موافقة رسايل مسجلة للمريض — النظام بيمنع الإرسال', 'err');
    var lines = DB.all('lines').filter(function (l) { return l.invoiceId === inv.id && !l.deletedAt; });
    var txt = 'أهلًا ' + p.fullName + '، فاتورة ' + inv.number + ' من ' + settings('clinicNameShort') + ':\n' +
      lines.map(function (l) { return '• ' + l.description + ' × ' + l.qty + ' = ' + C.money(l.lineTotal); }).join('\n') +
      '\nالإجمالي: ' + C.money(inv.total) + ' ج.م\nالمتبقي: ' + C.money(Math.max(0, inv.total - C.invoicePaid(DB.all('payments'), inv.id))) + ' ج.م';
    window.open(UI.waLink(p.phone, txt), '_blank');
    DB.log(App.user, 'message.whatsapp', 'invoice', inv.id, { to: p.phone, kind: 'invoice' });
  });
  UI.action('invoice.void', function (id) {
    var inv = DB.get('invoices', id);
    if (!inv) return;
    UI.confirm('إلغاء الفاتورة ' + inv.number + '؟ الفاتورة مش بتتمسح — بتفضل برقمها ومعلّم عليها ملغاة.', { ok: 'إلغاء الفاتورة' }).then(function (yes) {
      if (!yes) return;
      inv.status = 'cancelled';
      DB.put('invoices', inv);
      DB.log(App.user, 'invoice.voided', 'invoice', inv.id, { number: inv.number });
      UI.toast('اتلغت الفاتورة');
      App.render();
    });
  });

  UI.form('invoices.filter', function (fd) {
    App.go('/invoices?q=' + encodeURIComponent(fd.get('q') || '') + '&st=' + (fd.get('st') || 'all'), true);
    App.render();
  });

  /* ---------------- payments ---------------- */
  UI.action('payment.new', function (invId) {
    var invs = DB.all('invoices').filter(function (i) { return i.status !== 'cancelled' && i.status !== 'draft'; });
    var inv = invId ? DB.get('invoices', invId) : null;
    var insts = inv ? DB.all('installments').filter(function (i) { return i.invoiceId === inv.id; }) : [];
    var due = inv ? Math.max(0, inv.total - C.invoicePaid(DB.all('payments'), inv.id)) : 0;
    UI.modal({
      title: 'تسجيل دفعة',
      body: '<form data-form="payment.save" id="pay-form">' +
        '<div class="form-grid">' +
        '<div class="field full"><label>الفاتورة</label><select class="select" name="invoiceId" id="py-inv">' +
          invs.map(function (i) {
            var d = Math.max(0, i.total - C.invoicePaid(DB.all('payments'), i.id));
            return '<option value="' + i.id + '" ' + (inv && inv.id === i.id ? 'selected' : '') + '>' + UI.esc(i.number) + ' — ' + UI.esc(pName(i.patientId)) + ' — متبقي ' + C.money(d) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="field"><label>المبلغ (ج.م)</label><input class="input" name="amount" id="py-amt" type="number" step="0.01" min="0" value="' + (due ? C.fromP(due) : '') + '"></div>' +
        '<div class="field"><label>طريقة الدفع</label><select class="select" name="method">' +
          Object.keys(METHODS).map(function (k) { return '<option value="' + k + '">' + METHODS[k] + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>رقم مرجعي (اختياري)</label><input class="input" name="ref" placeholder="مثال: AUTH-2291"></div>' +
        '<div class="field"><label>على قسط</label><select class="select" name="installmentId"><option value="">حساب الفاتورة</option>' +
          insts.map(function (i) {
            var s = C.installmentStatus(i, DB.all('payments'));
            return '<option value="' + i.id + '">قسط ' + i.seq + ' — ' + C.money(i.amount) + ' — ' + s.label + '</option>';
          }).join('') + '</select></div>' +
        '<div class="field full"><label>ملاحظة</label><input class="input" name="note"></div>' +
        '</div><div class="inline-note" id="py-info">المتبقي على الفاتورة: ' + C.moneyC(due) + '</div></form>',
      footer: '<button class="btn primary" data-act="payment.save">' + UI.icon('check') + ' حفظ الدفعة</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
    var sel = document.getElementById('py-inv');
    if (sel) sel.onchange = function () {
      var i = DB.get('invoices', sel.value);
      var d = Math.max(0, i.total - C.invoicePaid(DB.all('payments'), i.id));
      var amt = document.getElementById('py-amt'); if (amt) amt.value = C.fromP(d);
      var info = document.getElementById('py-info'); if (info) info.textContent = 'المتبقي على الفاتورة: ' + C.moneyC(d);
    };
  });

  UI.action('payment.save', function () {
    var f = document.getElementById('pay-form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  UI.form('payment.save', function (fd) {
    var invId = fd.get('invoiceId');
    var inv = DB.get('invoices', invId);
    if (!inv) return UI.toast('اختار فاتورة', 'err');
    var amount = C.toP(fd.get('amount'));
    if (amount <= 0) return UI.toast('اكتب مبلغ صحيح', 'err');
    var due = Math.max(0, inv.total - C.invoicePaid(DB.all('payments'), inv.id));
    if (amount > due) return UI.toast('المبلغ أكبر من المتبقي (' + C.moneyC(due) + ')', 'err');
    DB.put('payments', {
      id: C.uid('pay'), invoiceId: invId, installmentId: fd.get('installmentId') || null,
      amount: amount, method: fd.get('method'), paidAt: C.now(), recordedBy: App.user.id,
      direction: 'in', ref: String(fd.get('ref') || ''), note: String(fd.get('note') || '')
    });
    var paidNow = C.invoicePaid(DB.all('payments'), invId);
    inv.status = C.invoiceStatus(inv.total, paidNow, false);
    DB.put('invoices', inv);
    DB.log(App.user, 'payment.recorded', 'invoice', invId, { amount: amount, method: fd.get('method') });
    UI.closeModal();
    UI.toast('اتسجلت الدفعة — ' + C.moneyC(amount));
    App.render();
  });
})(typeof window !== 'undefined' ? window : globalThis);
