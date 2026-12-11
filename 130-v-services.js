/* v-services.js — services & price history. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, UI = root.UI, App = root.App;

  var ViewsServices = {
    list: function (ctx) {
      var list = DB.all('services').slice();
      var prices = DB.all('prices');
      var canPrice = App.can('price.manage');
      var canManage = App.can('service.manage');

      var html = '<div class="page-head"><div class="ph-text"><h1>الخدمات والأسعار</h1>' +
        '<div class="ph-sub">' + list.filter(function (s) { return s.isActive; }).length + ' خدمة شغالة · تغيير السعر مايأثرش على فواتير قديمة ولا باكدجات متباعة</div></div>' +
        '<div class="page-actions">' + (canManage ? '<button class="btn primary" data-act="service.new">' + UI.icon('plus') + ' خدمة جديدة</button>' : '') + '</div></div>';

      html += '<div class="inline-note mb2">' + UI.icon('alert') + ' ' + UI.esc(DB.meta('priceNote', 'الأسعار مبدئية وقابلة للتعديل')) + ' — الأسعار دي تجريبية ولازم تتأكد من العيادة قبل التشغيل.</div>';

      html += '<div class="card"><div class="card-body tight"><div class="table-wrap"><table class="t"><thead><tr>' +
        '<th>الخدمة</th><th>القسم</th><th>النوع</th><th class="num">مدة الجلسة</th><th class="num">السعر الساري</th><th>الحالة</th><th></th>' +
        '</tr></thead><tbody>' + list.map(function (s) {
          var pr = C.currentPrice(prices, s.id);
          return '<tr><td><div class="t-name">' + UI.esc(s.name) + '</div>' +
            '<div class="t-sub">' + C.priceHistory(prices, s.id).length + ' سعر في السجل</div></td>' +
            '<td>' + UI.esc(s.category) + '</td>' +
            '<td>' + (s.type === 'package' ? '<span class="badge blue">باكدج ' + s.packageSessions + '</span>' : '<span class="badge gray">جلسة فردية</span>') + '</td>' +
            '<td class="num">' + s.durationMin + ' د</td>' +
            '<td class="num"><b>' + (pr ? C.money(pr.price) : '—') + '</b></td>' +
            '<td>' + (s.isActive ? UI.badge('شغالة', 'green') : UI.badge('متوقفة', 'gray')) + '</td>' +
            '<td class="cell-actions">' +
              '<button class="btn sm ghost" data-act="service.history" data-id="' + s.id + '">تاريخ الأسعار</button>' +
              (canPrice ? '<button class="btn sm" data-act="service.price" data-id="' + s.id + '">تغيير السعر</button>' : '') +
              (canManage ? '<button class="btn sm ghost" data-act="service.edit" data-id="' + s.id + '">تعديل</button>' : '') +
            '</td></tr>';
        }).join('') + '</tbody></table></div></div></div>';

      if (!canPrice) html += '<div class="inline-note mt2">' + UI.icon('lock') + ' الاستقبال مابيغيّرش سعر خدمة ولا قايمة الخدمات — بيبيع بالسعر الساري في النظام.</div>';
      return { title: 'الخدمات والأسعار', sub: '', html: html };
    },

    priceModal: function (sid) {
      var s = DB.get('services', sid);
      var pr = C.currentPrice(DB.all('prices'), sid);
      UI.modal({
        title: 'تغيير سعر — ' + s.name,
        body: '<form data-form="service.price" id="price-form"><input type="hidden" name="serviceId" value="' + sid + '">' +
          '<div class="inline-note mb2">السعر الحالي: <b>' + (pr ? C.moneyC(pr.price) : '—') + '</b> من تاريخ ' + (pr ? C.fmtDateShort(pr.effectiveFrom) : '—') + '.<br>' +
          'السعر القديم بيتقفل بتاريخ ووقت التغيير، وكل فاتورة وباكدج بيحتفظ بسعره وقت البيع.</div>' +
          '<div class="field"><label>السعر الجديد (ج.م)</label><input class="input" name="price" type="number" step="0.01" min="0" value="' + (pr ? C.fromP(pr.price) : '') + '" required></div>' +
          '<div class="field"><label>يبدأ من</label><input class="input" name="from" type="date" value="' + C.todayKey() + '"></div>' +
          '</form>',
        footer: '<button class="btn primary" data-act="service.price.save">حفظ السعر</button><button class="btn ghost" data-close="1">إلغاء</button>'
      });
    }
  };

  root.ViewsServices = ViewsServices;
  App.register('/services', { perm: 'service.manage', render: ViewsServices.list });

  UI.action('service.price', function (sid) { ViewsServices.priceModal(sid); });
  UI.action('service.price.save', function () {
    var f = document.getElementById('price-form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  UI.form('service.price', function (fd) {
    var sid = fd.get('serviceId');
    var price = C.toP(fd.get('price'));
    var from = C.startOfDayKey(fd.get('from') || C.todayKey());
    var old = C.currentPrice(DB.all('prices'), sid);
    if (price <= 0) return UI.toast('اكتب سعر صحيح', 'err');
    if (old) {
      old.effectiveTo = from > old.effectiveFrom ? from : C.now();
      DB.put('prices', old);
    }
    DB.put('prices', { id: C.uid('prc'), serviceId: sid, price: price, effectiveFrom: from, effectiveTo: null, changedBy: App.user.id });
    DB.log(App.user, 'price.changed', 'service', sid, { from: old ? old.price : null, to: price });
    UI.closeModal();
    UI.toast('اتغير السعر — أي بيع جديد من ' + C.fmtDateShort(from) + ' بالسعر الجديد');
    App.render();
  });

  UI.action('service.history', function (sid) {
    var s = DB.get('services', sid);
    var hist = C.priceHistory(DB.all('prices'), sid);
    var body = '<div class="price-hist">' + hist.map(function (p, i) {
      return '<div class="price-row ' + (i === 0 && !p.effectiveTo ? 'cur' : '') + '">' +
        '<div><b class="pv">' + C.moneyC(p.price) + '</b>' + (i === 0 && !p.effectiveTo ? ' <span class="badge green" style="font-size:10px">الساري</span>' : '') + '</div>' +
        '<div class="small muted">من ' + C.fmtDateShort(p.effectiveFrom) + (p.effectiveTo ? ' لحد ' + C.fmtDateShort(p.effectiveTo) : ' — لحد دلوقتي') +
        ' · ' + UI.esc((DB.get('users', p.changedBy) || {}).name || '') + '</div></div>';
    }).join('') + '</div>';
    UI.modal({ title: 'تاريخ أسعار — ' + s.name, body: body, footer: '<button class="btn ghost" data-close="1">إغلاق</button>' });
  });

  UI.action('service.new', function () { ViewsServices.form(); });
  UI.action('service.edit', function (sid) { ViewsServices.form(sid); });

  ViewsServices.form = function (sid) {
    var s = sid ? DB.get('services', sid) : null;
    UI.modal({
      title: s ? 'تعديل خدمة' : 'خدمة جديدة',
      body: '<form data-form="service.save" id="svc-form"><input type="hidden" name="id" value="' + (s ? s.id : '') + '">' +
        '<div class="form-grid">' +
        '<div class="field full"><label>اسم الخدمة</label><input class="input" name="name" value="' + UI.esc(s ? s.name : '') + '" required></div>' +
        '<div class="field"><label>القسم</label><select class="select" name="category">' +
          ['كشف', 'تخسيس', 'علاج طبيعي', 'تغذية', 'جلسات'].map(function (c) { return '<option ' + (s && s.category === c ? 'selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>النوع</label><select class="select" name="type" id="svc-type">' +
          '<option value="single" ' + (s && s.type === 'single' ? 'selected' : '') + '>جلسة فردية</option>' +
          '<option value="package" ' + (s && s.type === 'package' ? 'selected' : '') + '>بتباع باكدج</option></select></div>' +
        '<div class="field"><label>عدد الجلسات في الباكدج</label><input class="input" name="packageSessions" type="number" min="1" value="' + (s && s.packageSessions ? s.packageSessions : 10) + '"></div>' +
        '<div class="field"><label>مدة الجلسة (دقيقة)</label><input class="input" name="durationMin" type="number" min="5" step="5" value="' + (s ? s.durationMin : 30) + '"></div>' +
        (s ? '' : '<div class="field"><label>السعر المبدئي (ج.م)</label><input class="input" name="price" type="number" step="0.01" min="0" value="0"></div>') +
        '</div></form>',
      footer: '<button class="btn primary" data-act="service.save.btn">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>'
    });
  };
  UI.action('service.save.btn', function () {
    var f = document.getElementById('svc-form');
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  UI.form('service.save', function (fd) {
    var id = fd.get('id');
    var existing = id ? DB.get('services', id) : null;
    var name = String(fd.get('name') || '').trim();
    if (!name) return UI.toast('اكتب اسم الخدمة', 'err');
    var obj = {
      id: id || C.uid('srv'), name: name, category: fd.get('category'), type: fd.get('type'),
      packageSessions: +fd.get('packageSessions') || 10, durationMin: +fd.get('durationMin') || 30,
      isActive: existing ? existing.isActive : true
    };
    DB.put('services', obj);
    if (!existing && App.can('price.manage')) {
      var price = C.toP(fd.get('price'));
      if (price > 0) DB.put('prices', { id: C.uid('prc'), serviceId: obj.id, price: price, effectiveFrom: C.startOfDayKey(C.todayKey()), effectiveTo: null, changedBy: App.user.id });
    }
    DB.log(App.user, existing ? 'service.updated' : 'service.created', 'service', obj.id, { name: name });
    UI.closeModal(); UI.toast('اتحفظت الخدمة'); App.render();
  });
})(typeof window !== 'undefined' ? window : globalThis);
