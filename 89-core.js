/* core.js — pure domain logic. No DOM, no storage. Testable in node. */
(function (root) {
  'use strict';

  var TZ = 'Africa/Cairo';
  var CUR = 'ج.م';

  /* ---------------- ids ---------------- */
  var seq = 0;
  function uid(prefix) {
    seq = (seq + 1) % 1296;
    var t = Date.now().toString(36);
    var r = Math.floor(Math.random() * 46656).toString(36);
    return (prefix || 'id') + '_' + t + r + seq.toString(36);
  }

  /* ---------------- money (integer piasters) ---------------- */
  function toP(v) {
    if (v === null || v === undefined || v === '') return 0;
    if (typeof v === 'number') return Math.round(v);
    var s = String(v).replace(/[٫,،\s]/g, '').replace(/[٠-٩]/g, function (c) {
      return String(c.charCodeAt(0) - 0x0660);
    });
    var n = parseFloat(s);
    return isNaN(n) ? 0 : Math.round(n * 100);
  }
  function fromP(p) { return Math.round(p) / 100; }
  var nf = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  function money(p) { return nf.format(fromP(p || 0)); }
  function moneyC(p) { return money(p) + ' ' + CUR; }
  function num(n) { return nf0.format(n || 0); }
  function pct(v) { return nf0.format(v || 0) + '%'; }

  /* ---------------- dates ---------------- */
  function now() { return Date.now(); }
  function D(ts) { return ts instanceof Date ? ts : new Date(ts); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  // Cairo wall-clock parts for a timestamp
  var dtf = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
  });
  function parts(ts) {
    var o = {};
    dtf.formatToParts(D(ts)).forEach(function (p) { o[p.type] = p.value; });
    return o;
  }
  function dayKey(ts) {
    var p = parts(ts);
    return p.year + '-' + p.month + '-' + p.day;
  }
  function monthKey(ts) {
    var p = parts(ts);
    return p.year + '-' + p.month;
  }
  function todayKey() { return dayKey(now()); }
  function monthKeyOf(key) { return String(key).slice(0, 7); }

  var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  function fmtDate(ts) {
    if (!ts) return '—';
    var p = parts(ts);
    return (+p.day) + ' ' + AR_MONTHS[(+p.month) - 1] + ' ' + p.year;
  }
  function fmtDateShort(ts) {
    if (!ts) return '—';
    var p = parts(ts);
    return p.day + '/' + p.month + '/' + p.year;
  }
  function fmtTime(ts) {
    if (!ts) return '—';
    var p = parts(ts);
    var h = +p.hour;
    var suffix = h < 12 ? 'ص' : 'م';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return pad(h12) + ':' + p.minute + ' ' + suffix;
  }
  function fmtDT(ts) { return fmtDateShort(ts) + ' — ' + fmtTime(ts); }
  function fmtTimeHtml(ts) {
    if (!ts) return '—';
    var p = parts(ts);
    var h = +p.hour;
    var suffix = h < 12 ? 'ص' : 'م';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return pad(h12) + ':' + p.minute + '\u00a0<span class="ap">' + suffix + '</span>';
  }
  var wdf = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' });
  var WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  function weekdayIndex(ts) { return WD[wdf.format(D(ts))]; }
  function weekday(ts) { return AR_DAYS[weekdayIndex(ts)]; }
  function addDays(ts, n) { return ts + n * 86400000; }
  function cairoOffset(ts) {
    try {
      var p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' }).formatToParts(D(ts));
      var tz = '';
      p.forEach(function (x) { if (x.type === 'timeZoneName') tz = x.value; });
      var m = /GMT([+-])(\d{2}):(\d{2})/.exec(tz);
      if (!m) return 2 * 3600000;
      var sign = m[1] === '-' ? -1 : 1;
      return sign * ((+m[2]) * 3600000 + (+m[3]) * 60000);
    } catch (e) { return 2 * 3600000; }
  }
  function tsFromCairo(y, m, d, h, mi) {
    var guess = Date.UTC(y, m - 1, d, h || 0, mi || 0, 0);
    var off = cairoOffset(guess);
    var ts = guess - off;
    off = cairoOffset(ts);
    return guess - off;
  }
  function startOfDayKey(key) {
    var p = key.split('-');
    return tsFromCairo(+p[0], +p[1], +p[2], 0, 0);
  }
  function hoursBetween(a, b) { return Math.abs(b - a) / 3600000; }
  function daysBetween(a, b) { return Math.floor((b - a) / 86400000); }
  function monthLabel(key) {
    var p = key.split('-');
    return AR_MONTHS[(+p[1]) - 1] + ' ' + p[0];
  }
  function monthRange(key) {
    var p = key.split('-');
    var y = +p[0], m = +p[1];
    var start = tsFromCairo(y, m, 1, 0, 0);
    var end = m === 12 ? tsFromCairo(y + 1, 1, 1, 0, 0) : tsFromCairo(y, m + 1, 1, 0, 0);
    return [start, end];
  }
  function prevMonthKey(key) {
    var p = key.split('-'); var y = +p[0], m = +p[1];
    if (m === 1) return (y - 1) + '-12';
    return y + '-' + pad(m - 1);
  }
  function timeToTs(dayKeyStr, hhmm) {
    var p = dayKeyStr.split('-');
    var t = hhmm.split(':');
    return tsFromCairo(+p[0], +p[1], +p[2], +t[0], +t[1]);
  }
  function tsToTimeInput(ts) {
    var p = parts(ts);
    return p.hour + ':' + p.minute;
  }

  /* ---------------- permissions ---------------- */
  var PERMS = [
    { key: 'patients.view', label: 'عرض المرضى وملفاتهم' },
    { key: 'patients.edit', label: 'إضافة مريض جديد أو تعديل بياناته' },
    { key: 'appointments.manage', label: 'حجز موعد أو تعديله أو إلغاؤه' },
    { key: 'session.record', label: 'تسجيل إن الجلسة اتعملت (خصم من الرصيد)' },
    { key: 'medical.write', label: 'كتابة الملف الطبي والتشخيص وخطة العلاج' },
    { key: 'medical.view', label: 'عرض الملف الطبي كامل' },
    { key: 'consents.collect', label: 'تحصيل توقيع الموافقات' },
    { key: 'invoice.create', label: 'إصدار فاتورة' },
    { key: 'invoice.discount', label: 'خصم على بند أو خصم عام' },
    { key: 'payment.record', label: 'تسجيل دفعة' },
    { key: 'package.sell', label: 'بيع باكدج' },
    { key: 'service.manage', label: 'إضافة خدمة أو تعطيلها' },
    { key: 'price.manage', label: 'تعديل أسعار الخدمات' },
    { key: 'day.close', label: 'تقفيل اليوم والوردية' },
    { key: 'expenses.manage', label: 'تسجيل المصاريف' },
    { key: 'reports.view', label: 'داشبورد الدكتور والتقارير' },
    { key: 'messages.send', label: 'إرسال رسايل للمرضى من الداشبورد' },
    { key: 'templates.manage', label: 'تعديل قوالب الرسايل' },
    { key: 'users.manage', label: 'إضافة مستخدمين وتعديل صلاحياتهم' },
    { key: 'settings.manage', label: 'إعدادات العيادة والتذكيرات' },
    { key: 'audit.view', label: 'سجل التغييرات (Audit log)' }
  ];
  var PERM_LABEL = {};
  PERMS.forEach(function (p) { PERM_LABEL[p.key] = p.label; });

  var ROLE_BUNDLES = {
    admin: PERMS.map(function (p) { return p.key; }),
    doctor: ['patients.view', 'patients.edit', 'appointments.manage', 'session.record', 'medical.write', 'medical.view',
      'consents.collect', 'invoice.create', 'invoice.discount', 'payment.record', 'package.sell', 'service.manage',
      'price.manage', 'reports.view', 'messages.send'],
    reception: ['patients.view', 'patients.edit', 'appointments.manage', 'session.record', 'consents.collect',
      'invoice.create', 'invoice.discount', 'payment.record', 'package.sell', 'day.close', 'expenses.manage', 'messages.send']
  };
  var ROLE_LABEL = { admin: 'أدمن', doctor: 'دكتور', reception: 'استقبال' };

  function can(user, perm) {
    if (!user) return false;
    var base = ROLE_BUNDLES[user.role] || [];
    var ov = user.permissions || {};
    var granted = (ov.grant || []).indexOf(perm) > -1;
    var revoked = (ov.revoke || []).indexOf(perm) > -1;
    if (revoked) return false;
    return granted || base.indexOf(perm) > -1;
  }

  /* ---------------- prices ---------------- */
  function priceAt(prices, serviceId, at) {
    var list = prices.filter(function (p) { return p.serviceId === serviceId; });
    if (!list.length) return null;
    var hit = null;
    list.forEach(function (p) {
      if (p.effectiveFrom <= at && (!p.effectiveTo || p.effectiveTo > at)) {
        if (!hit || p.effectiveFrom > hit.effectiveFrom) hit = p;
      }
    });
    if (hit) return hit;
    // fall back to latest known
    return list.slice().sort(function (a, b) { return b.effectiveFrom - a.effectiveFrom; })[0];
  }
  function currentPrice(prices, serviceId) { return priceAt(prices, serviceId, now()); }
  function priceHistory(prices, serviceId) {
    return prices.filter(function (p) { return p.serviceId === serviceId; })
      .sort(function (a, b) { return b.effectiveFrom - a.effectiveFrom; });
  }

  /* ---------------- invoice math ---------------- */
  function discountAmount(base, type, value) {
    if (!type || !value) return 0;
    var v = Math.round(value);
    if (type === 'percent') {
      if (v <= 0) return 0;
      if (v > 100) v = 100;
      return Math.round(base * v / 100);
    }
    if (v < 0) return 0;
    return Math.min(v, base);
  }
  function computeLine(l) {
    var unit = Math.round(l.unitPrice || 0);
    var qty = Math.max(1, Math.round(l.qty || 1));
    var dAmount = discountAmount(unit, l.dType, l.dValue);
    var netUnit = unit - dAmount;
    return {
      dAmount: dAmount,
      netUnit: netUnit,
      lineTotal: netUnit * qty,
      grossTotal: unit * qty
    };
  }
  function computeInvoice(lines, gdType, gdValue) {
    var subtotal = 0, gross = 0, lineDisc = 0;
    lines.forEach(function (l) {
      var c = computeLine(l);
      subtotal += c.lineTotal;
      gross += c.grossTotal;
      lineDisc += c.dAmount * Math.max(1, Math.round(l.qty || 1));
    });
    var gdAmount = discountAmount(subtotal, gdType, gdValue);
    return {
      subtotal: subtotal,
      grossTotal: gross,
      lineDiscount: lineDisc,
      gdAmount: gdAmount,
      total: subtotal - gdAmount
    };
  }
  function invoiceStatus(total, paid, cancelled) {
    if (cancelled) return 'cancelled';
    if (paid >= total && total > 0) return 'paid';
    if (paid > 0) return 'partial';
    return 'open';
  }
  var INV_STATUS = {
    draft: { label: 'مسودة', cls: 'gray' },
    open: { label: 'مفتوحة', cls: 'navy' },
    partial: { label: 'مدفوعة جزئيًا', cls: 'amber' },
    paid: { label: 'مدفوعة', cls: 'green' },
    cancelled: { label: 'ملغاة', cls: 'red' }
  };

  /* ---------------- packages ---------------- */
  function pkgUsed(usage, packageId) {
    return usage.filter(function (u) { return u.packageId === packageId; }).length;
  }
  function pkgAdjusted(adj, packageId) {
    return adj.filter(function (a) { return a.packageId === packageId; })
      .reduce(function (s, a) { return s + (a.delta || 0); }, 0);
  }
  function pkgBalance(pkg, usage, adj, freezes) {
    var used = pkgUsed(usage, pkg.id);
    var adjSum = pkgAdjusted(adj || [], pkg.id);
    return pkg.sessionsTotal - used + adjSum;
  }
  function pkgExpiry(pkg, freezes) {
    var extra = (freezes || []).filter(function (f) { return f.packageId === pkg.id; })
      .reduce(function (s, f) { return s + (f.days || 0) * 86400000; }, 0);
    return pkg.expiresAt + extra;
  }
  function pkgStatus(pkg, usage, adj, freezes) {
    if (pkg.status === 'frozen') return 'frozen';
    var bal = pkgBalance(pkg, usage, adj, freezes);
    if (bal <= 0) return 'done';
    if (pkgExpiry(pkg, freezes) < now()) return 'expired';
    return 'active';
  }
  var PKG_STATUS = {
    active: { label: 'شغال', cls: 'green' },
    done: { label: 'خلص', cls: 'gray' },
    expired: { label: 'منتهي', cls: 'red' },
    frozen: { label: 'متوقف', cls: 'amber' }
  };

  /* ---------------- patient money ---------------- */
  function invoicePaid(payments, invoiceId) {
    return payments.filter(function (p) { return p.invoiceId === invoiceId; })
      .reduce(function (s, p) { return s + (p.direction === 'out' ? -p.amount : p.amount); }, 0);
  }
  function invoiceDue(inv, payments) {
    return Math.max(0, inv.total - invoicePaid(payments, inv.id));
  }
  function patientTotals(invoices, payments, patientId) {
    var mine = invoices.filter(function (i) { return i.patientId === patientId && i.status !== 'draft' && i.status !== 'cancelled'; });
    var total = mine.reduce(function (s, i) { return s + i.total; }, 0);
    var paid = 0;
    mine.forEach(function (i) { paid += invoicePaid(payments, i.id); });
    var last = null;
    payments.filter(function (p) { return p.direction !== 'out'; }).forEach(function (p) {
      var inv = mine.filter(function (i) { return i.id === p.invoiceId; })[0];
      if (inv && (!last || p.paidAt > last.paidAt)) last = p;
    });
    return { total: total, paid: paid, due: Math.max(0, total - paid), lastPayment: last };
  }

  /* ---------------- installments ---------------- */
  function installmentStatus(inst, payments) {
    var paid = payments.filter(function (p) { return p.installmentId === inst.id && p.direction !== 'out'; })
      .reduce(function (s, p) { return s + p.amount; }, 0);
    var net = paid - payments.filter(function (p) { return p.installmentId === inst.id && p.direction === 'out'; })
      .reduce(function (s, p) { return s + p.amount; }, 0);
    if (net >= inst.amount) return { status: 'paid', paid: net, due: 0, label: 'مسدد', cls: 'green' };
    if (net > 0) return { status: 'partial', paid: net, due: inst.amount - net, label: 'مسدد جزئيًا', cls: 'amber' };
    if (inst.dueDate < now()) return { status: 'overdue', paid: 0, due: inst.amount, label: 'متأخر', cls: 'red' };
    return { status: 'due', paid: 0, due: inst.amount, label: 'مستحق', cls: 'navy' };
  }
  function agingBuckets(invoices, payments) {
    var b = { b0: 0, b30: 0, b60: 0, b60p: 0 };
    invoices.forEach(function (inv) {
      if (inv.status === 'draft' || inv.status === 'cancelled') return;
      var due = invoiceDue(inv, payments);
      if (due <= 0) return;
      var days = Math.floor((now() - inv.issuedAt) / 86400000);
      if (days <= 30) b.b0 += due;
      else if (days <= 60) b.b30 += due;
      else if (days <= 90) b.b60 += due;
      else b.b60p += due;
    });
    return b;
  }

  /* ---------------- appointment helpers ---------------- */
  var APPT_STATUS = {
    scheduled: { label: 'محجوز', cls: 'navy' },
    confirmed: { label: 'مؤكد', cls: 'blue' },
    arrived: { label: 'وصل', cls: 'amber' },
    completed: { label: 'تمت', cls: 'green' },
    no_show: { label: 'غياب', cls: 'red' },
    cancelled: { label: 'ملغي', cls: 'gray' }
  };

  function overlaps(aStart, aDur, bStart, bDur) {
    return aStart < bStart + bDur * 60000 && bStart < aStart + aDur * 60000;
  }

  /* ---------------- consent types ---------------- */
  var CONSENT_TYPES = [
    { key: 'treatment', label: 'موافقة على العلاج أو الإجراء' },
    { key: 'data', label: 'موافقة على معالجة البيانات الصحية' },
    { key: 'whatsapp', label: 'موافقة على رسايل واتساب' },
    { key: 'photo', label: 'موافقة تصوير (منفصلة)' }
  ];

  /* ---------------- monthly report ---------------- */
  function buildMonthlyReport(d, period) {
    var range = monthRange(period);
    var s = range[0], e = range[1];
    var inRange = function (ts) { return ts >= s && ts < e; };

    var invs = d.invoices.filter(function (i) { return i.status !== 'draft' && inRange(i.issuedAt); });
    var pays = d.payments.filter(function (p) { return inRange(p.paidAt); });
    var collected = pays.filter(function (p) { return p.direction !== 'out'; }).reduce(function (a, p) { return a + p.amount; }, 0);
    var refunds = pays.filter(function (p) { return p.direction === 'out'; }).reduce(function (a, p) { return a + p.amount; }, 0);

    var lines = [];
    invs.forEach(function (inv) {
      d.lines.filter(function (l) { return l.invoiceId === inv.id && !l.deletedAt; }).forEach(function (l) { lines.push(l); });
    });

    var byMethod = {};
    pays.filter(function (p) { return p.direction !== 'out'; }).forEach(function (p) {
      byMethod[p.method] = (byMethod[p.method] || 0) + p.amount;
    });

    var svc = {};
    lines.forEach(function (l) {
      var k = l.serviceId || 'other';
      if (!svc[k]) svc[k] = { name: l.description, count: 0, units: 0, gross: 0, net: 0, disc: 0 };
      var c = computeLine(l);
      svc[k].count += 1;
      svc[k].units += Math.max(1, l.qty || 1);
      svc[k].gross += c.grossTotal;
      svc[k].net += c.lineTotal;
      svc[k].disc += c.dAmount * Math.max(1, l.qty || 1);
    });

    var totalDisc = 0, gdDisc = 0;
    invs.forEach(function (inv) {
      var c = computeInvoice(d.lines.filter(function (l) { return l.invoiceId === inv.id && !l.deletedAt; }), inv.gdType, inv.gdValue);
      totalDisc += c.lineDiscount + c.gdAmount;
      gdDisc += c.gdAmount;
    });

    var newPatients = d.patients.filter(function (p) { return inRange(p.createdAt); }).length;
    var pkgsSold = d.packages.filter(function (p) { return inRange(p.soldAt); });
    var sessionsSold = pkgsSold.reduce(function (a, p) { return a + p.sessionsTotal; }, 0);
    var usageIn = d.usage.filter(function (u) { return inRange(u.usedAt); }).length;
    var pkgsDone = d.packages.filter(function (p) {
      return pkgStatus(p, d.usage, d.adj, d.freezes) === 'done' && inRange(p.soldAt);
    }).length;

    var openPkgs = d.packages.filter(function (p) { return pkgStatus(p, d.usage, d.adj, d.freezes) === 'active'; });
    var remainingSessions = 0, liability = 0;
    openPkgs.forEach(function (p) {
      var bal = pkgBalance(p, d.usage, d.adj, d.freezes);
      remainingSessions += bal;
      liability += bal * Math.round(p.priceTotal / p.sessionsTotal);
    });

    var appts = d.appointments.filter(function (a) { return inRange(a.startsAt); });
    var noShow = appts.filter(function (a) { return a.status === 'no_show'; }).length;
    var completed = appts.filter(function (a) { return a.status === 'completed'; }).length;
    var rems = d.reminders.filter(function (r) { return inRange(r.dueAt); });
    var sentR = rems.filter(function (r) { return r.status === 'sent'; }).length;
    var lateR = rems.filter(function (r) { return r.status === 'pending' && r.dueAt < now(); }).length;

    var exp = d.expenses.filter(function (x) { return inRange(x.date); });
    var expTotal = exp.reduce(function (a, x) { return a + x.amount; }, 0);
    var expByCat = {};
    exp.forEach(function (x) { expByCat[x.category] = (expByCat[x.category] || 0) + x.amount; });

    var byDoctor = {};
    invs.forEach(function (inv) {
      var k = inv.doctorId || 'none';
      if (!byDoctor[k]) byDoctor[k] = { sessions: 0, revenue: 0, discounts: 0 };
      var ls = d.lines.filter(function (l) { return l.invoiceId === inv.id && !l.deletedAt; });
      byDoctor[k].sessions += ls.length;
      byDoctor[k].revenue += inv.total;
      byDoctor[k].discounts += computeInvoice(ls, inv.gdType, inv.gdValue).gdAmount;
    });

    var dueTotal = 0;
    d.invoices.forEach(function (inv) {
      if (inv.status === 'draft' || inv.status === 'cancelled') return;
      dueTotal += invoiceDue(inv, d.payments);
    });

    return {
      period: period,
      generatedAt: now(),
      summary: {
        collected: collected,
        refunds: refunds,
        invoices: invs.length,
        discounts: totalDisc,
        generalDiscounts: gdDisc,
        newPatients: newPatients,
        newArrears: 0,
        expenses: expTotal,
        netProfit: collected - refunds - expTotal
      },
      services: Object.keys(svc).map(function (k) { return svc[k]; }).sort(function (a, b) { return b.net - a.net; }),
      collections: byMethod,
      arrears: { total: dueTotal, buckets: agingBuckets(d.invoices, d.payments) },
      sessions: {
        sold: sessionsSold, used: usageIn, remaining: remainingSessions,
        consumption: sessionsSold ? Math.round(usageIn / Math.max(1, sessionsSold) * 100) : 0,
        packagesDone: pkgsDone, liability: liability
      },
      patients: { new: newPatients, active: 0, lapsed: 0 },
      doctors: byDoctor,
      reminders: { sent: sentR, late: lateR, noShow: noShow, completed: completed },
      expenses: { total: expTotal, byCategory: expByCat }
    };
  }

  root.Core = {
    TZ: TZ, CUR: CUR,
    uid: uid,
    toP: toP, fromP: fromP, money: money, moneyC: moneyC, num: num, pct: pct,
    now: now, dayKey: dayKey, monthKey: monthKey, todayKey: todayKey, monthKeyOf: monthKeyOf,
    fmtDate: fmtDate, fmtDateShort: fmtDateShort, fmtTime: fmtTime, fmtTimeHtml: fmtTimeHtml, fmtDT: fmtDT, weekday: weekday,
    addDays: addDays, startOfDayKey: startOfDayKey, daysBetween: daysBetween, hoursBetween: hoursBetween,
    monthLabel: monthLabel, monthRange: monthRange, prevMonthKey: prevMonthKey,
    timeToTs: timeToTs, tsToTimeInput: tsToTimeInput, tsFromCairo: tsFromCairo, cairoOffset: cairoOffset,
    weekdayIndex: weekdayIndex, AR_MONTHS: AR_MONTHS, AR_DAYS: AR_DAYS,
    PERMS: PERMS, PERM_LABEL: PERM_LABEL, ROLE_BUNDLES: ROLE_BUNDLES, ROLE_LABEL: ROLE_LABEL, can: can,
    priceAt: priceAt, currentPrice: currentPrice, priceHistory: priceHistory,
    discountAmount: discountAmount, computeLine: computeLine, computeInvoice: computeInvoice,
    invoiceStatus: invoiceStatus, INV_STATUS: INV_STATUS,
    pkgUsed: pkgUsed, pkgAdjusted: pkgAdjusted, pkgBalance: pkgBalance, pkgExpiry: pkgExpiry,
    pkgStatus: pkgStatus, PKG_STATUS: PKG_STATUS,
    invoicePaid: invoicePaid, invoiceDue: invoiceDue, patientTotals: patientTotals,
    installmentStatus: installmentStatus, agingBuckets: agingBuckets,
    APPT_STATUS: APPT_STATUS, overlaps: overlaps, CONSENT_TYPES: CONSENT_TYPES,
    buildMonthlyReport: buildMonthlyReport
  };
})(typeof window !== 'undefined' ? window : globalThis);
