/* seed2.js — appointments, packages, invoices, payments, cash. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB, H = root.seedHelpers;
  var P = H.P, ts = H.ts, T = C.now();

  root.SeedPart2 = function (ctx) {
    /* ---------- appointments ---------- */
    var appts = [
      { id: 'a1', patientId: 'p1', doctorId: 'u_doc1', serviceId: 's_pt', startsAt: ts(0, 9, 0), durationMin: 45, status: 'completed', notes: '', walkIn: false, packageId: 'pk2', queueNo: null },
      { id: 'a2', patientId: 'p3', doctorId: 'u_doc1', serviceId: 's_pt', startsAt: ts(0, 9, 45), durationMin: 45, status: 'completed', notes: '', walkIn: false, packageId: 'pk3', queueNo: null },
      { id: 'a3', patientId: 'p4', doctorId: 'u_doc1', serviceId: 's_pt', startsAt: ts(0, 10, 30), durationMin: 45, status: 'arrived', notes: 'حامل — جلسة لطيفة', walkIn: false, packageId: 'pk4', queueNo: null },
      { id: 'a4', patientId: 'p9', doctorId: 'u_doc1', serviceId: 's_pt', startsAt: ts(0, 11, 15), durationMin: 45, status: 'scheduled', notes: '', walkIn: false, packageId: null, queueNo: null },
      { id: 'a5', patientId: 'p2', doctorId: 'u_doc2', serviceId: 's_cav', startsAt: ts(0, 12, 0), durationMin: 45, status: 'confirmed', notes: '', walkIn: false, packageId: 'pk1', queueNo: null },
      { id: 'a6', patientId: 'p8', doctorId: 'u_doc2', serviceId: 's_slim', startsAt: ts(0, 12, 45), durationMin: 45, status: 'scheduled', notes: '', walkIn: false, packageId: null, queueNo: null },
      { id: 'a7', patientId: 'p11', doctorId: 'u_doc2', serviceId: 's_nut', startsAt: ts(0, 13, 30), durationMin: 30, status: 'scheduled', notes: '', walkIn: false, packageId: null, queueNo: null },
      { id: 'a8', patientId: 'p6', doctorId: 'u_doc1', serviceId: 's_pt', startsAt: ts(0, 16, 0), durationMin: 45, status: 'scheduled', notes: '', walkIn: false, packageId: null, queueNo: null },
      { id: 'a9', patientId: 'p5', doctorId: 'u_doc2', serviceId: 's_meso', startsAt: ts(0, 17, 0), durationMin: 40, status: 'no_show', notes: '', walkIn: false, packageId: null, queueNo: null },
      { id: 'a10', patientId: 'p12', doctorId: 'u_doc1', serviceId: 's_check', startsAt: ts(0, 14, 10), durationMin: 30, status: 'arrived', notes: 'كشف بدون ميعاد', walkIn: true, packageId: null, queueNo: 1 },
      { id: 'a11', patientId: 'p7', doctorId: 'u_doc2', serviceId: 's_check', startsAt: ts(0, 14, 25), durationMin: 30, status: 'arrived', notes: 'كشف بدون ميعاد', walkIn: true, packageId: null, queueNo: 2 },
      { id: 'a12', patientId: 'p2', doctorId: 'u_doc2', serviceId: 's_cav', startsAt: ts(1, 12, 0), durationMin: 45, status: 'scheduled', notes: '', walkIn: false, packageId: 'pk1', queueNo: null },
      { id: 'a13', patientId: 'p10', doctorId: 'u_doc2', serviceId: 's_nut', startsAt: ts(1, 13, 0), durationMin: 30, status: 'scheduled', notes: '', walkIn: false, packageId: null, queueNo: null },
      { id: 'a14', patientId: 'p1', doctorId: 'u_doc1', serviceId: 's_pt', startsAt: ts(1, 10, 0), durationMin: 45, status: 'scheduled', notes: '', walkIn: false, packageId: 'pk2', queueNo: null },
      { id: 'a15', patientId: 'p3', doctorId: 'u_doc1', serviceId: 's_pt', startsAt: ts(2, 9, 30), durationMin: 45, status: 'scheduled', notes: '', walkIn: false, packageId: 'pk3', queueNo: null },
      { id: 'a16', patientId: 'p7', doctorId: 'u_doc2', serviceId: 's_nut_fu', startsAt: ts(-2, 11, 0), durationMin: 20, status: 'completed', notes: '', walkIn: false, packageId: null, queueNo: null },
      { id: 'a17', patientId: 'p6', doctorId: 'u_doc1', serviceId: 's_pt', startsAt: ts(-3, 16, 0), durationMin: 45, status: 'completed', notes: '', walkIn: false, packageId: null, queueNo: null }
    ];
    DB.putMany('appointments', appts, { silent: true });

    /* ---------- packages ---------- */
    var packages = [
      { id: 'pk1', patientId: 'p2', serviceId: 's_cav', sessionsTotal: 10, priceTotal: P(5000), soldBy: 'u_rec1', soldAt: C.addDays(T, -80), expiresAt: C.addDays(T, 100), status: 'active', invoiceId: 'inv4' },
      { id: 'pk2', patientId: 'p1', serviceId: 's_pt', sessionsTotal: 10, priceTotal: P(4000), soldBy: 'u_rec1', soldAt: C.addDays(T, -90), expiresAt: C.addDays(T, 90), status: 'active', invoiceId: 'inv2' },
      { id: 'pk3', patientId: 'p3', serviceId: 's_pt', sessionsTotal: 10, priceTotal: P(4000), soldBy: 'u_rec2', soldAt: C.addDays(T, -65), expiresAt: C.addDays(T, 115), status: 'active', invoiceId: 'inv3' },
      { id: 'pk4', patientId: 'p4', serviceId: 's_pt', sessionsTotal: 6, priceTotal: P(2400), soldBy: 'u_rec1', soldAt: C.addDays(T, -55), expiresAt: C.addDays(T, 125), status: 'active', invoiceId: 'inv5' }
    ];
    DB.putMany('packages', packages, { silent: true });

    var usage = [];
    function use(pkg, apptId, dayOff) {
      usage.push({ id: 'us_' + pkg + '_' + usage.length, packageId: pkg, appointmentId: apptId, usedAt: C.addDays(T, dayOff), usedBy: 'u_doc1', note: '' });
    }
    for (var i = 0; i < 4; i++) use('pk1', null, -78 + i * 14);
    for (var j = 0; j < 3; j++) use('pk2', j === 2 ? 'a1' : null, -88 + j * 30);
    for (var k = 0; k < 8; k++) use('pk3', k === 7 ? 'a2' : null, -63 + k * 7);
    for (var m = 0; m < 2; m++) use('pk4', null, -50 + m * 20);
    DB.putMany('usage', usage, { silent: true });
    DB.putMany('freezes', [], { silent: true });
    DB.putMany('adj', [], { silent: true });

    /* ---------- invoices ---------- */
    var invs = [
      {
        id: 'inv1', number: 'INV-2026-00041', patientId: 'p2', doctorId: 'u_doc2',
        subtotal: P(1950), gdType: 'percent', gdValue: 10, gdAmount: P(195), total: P(1755),
        status: 'partial', issuedBy: 'u_rec1', issuedAt: C.addDays(T, -3), createdBy: 'u_rec1', notes: '', packageId: null
      },
      { id: 'inv2', number: 'INV-2026-00032', patientId: 'p1', doctorId: 'u_doc1', subtotal: P(4000), gdType: null, gdValue: 0, gdAmount: 0, total: P(4000), status: 'paid', issuedBy: 'u_rec1', issuedAt: C.addDays(T, -90), createdBy: 'u_rec1', notes: 'باكدج علاج طبيعي', packageId: 'pk2' },
      { id: 'inv3', number: 'INV-2026-00033', patientId: 'p3', doctorId: 'u_doc1', subtotal: P(4000), gdType: null, gdValue: 0, gdAmount: 0, total: P(4000), status: 'paid', issuedBy: 'u_rec2', issuedAt: C.addDays(T, -65), createdBy: 'u_rec2', notes: 'باكدج علاج طبيعي', packageId: 'pk3' },
      { id: 'inv4', number: 'INV-2026-00034', patientId: 'p2', doctorId: 'u_doc2', subtotal: P(5000), gdType: 'amount', gdValue: P(0), gdAmount: 0, total: P(5000), status: 'partial', issuedBy: 'u_rec1', issuedAt: C.addDays(T, -80), createdBy: 'u_rec1', notes: 'باكدج كافيتيشن ١٠ جلسات', packageId: 'pk1' },
      { id: 'inv5', number: 'INV-2026-00035', patientId: 'p4', doctorId: 'u_doc1', subtotal: P(2400), gdType: null, gdValue: 0, gdAmount: 0, total: P(2400), status: 'paid', issuedBy: 'u_rec1', issuedAt: C.addDays(T, -55), createdBy: 'u_rec1', notes: 'باكدج علاج طبيعي ٦ جلسات', packageId: 'pk4' },
      { id: 'inv6', number: 'INV-2026-00038', patientId: 'p8', doctorId: 'u_doc2', subtotal: P(550), gdType: null, gdValue: 0, gdAmount: 0, total: P(550), status: 'open', issuedBy: 'u_rec2', issuedAt: C.addDays(T, -2), createdBy: 'u_rec2', notes: '', packageId: null },
      { id: 'inv7', number: 'INV-2026-00036', patientId: 'p6', doctorId: 'u_doc1', subtotal: P(700), gdType: null, gdValue: 0, gdAmount: 0, total: P(700), status: 'paid', issuedBy: 'u_rec1', issuedAt: C.addDays(T, -8), createdBy: 'u_rec1', notes: '', packageId: null },
      { id: 'inv8', number: 'INV-2026-00039', patientId: 'p11', doctorId: 'u_doc2', subtotal: P(650), gdType: null, gdValue: 0, gdAmount: 0, total: P(650), status: 'partial', issuedBy: 'u_rec1', issuedAt: C.addDays(T, -6), createdBy: 'u_rec1', notes: '', packageId: null },
      { id: 'inv9', number: null, patientId: 'p12', doctorId: 'u_doc1', subtotal: P(300), gdType: null, gdValue: 0, gdAmount: 0, total: P(300), status: 'draft', issuedBy: null, issuedAt: null, createdBy: 'u_rec1', notes: '', packageId: null }
    ];
    DB.putMany('invoices', invs, { silent: true });

    var lines = [
      { id: 'l1', invoiceId: 'inv1', serviceId: 's_check', description: 'كشف عادي', qty: 1, unitPrice: P(300), dType: null, dValue: 0, dAmount: 0, netUnit: P(300), lineTotal: P(300), coveredByPackageId: null, enteredBy: 'u_rec1', enteredRole: 'reception', deletedAt: null },
      { id: 'l2', invoiceId: 'inv1', serviceId: 's_cav', description: 'جلسة كافيتيشن', qty: 2, unitPrice: P(500), dType: 'percent', dValue: 10, dAmount: P(50), netUnit: P(450), lineTotal: P(900), coveredByPackageId: null, enteredBy: 'u_rec1', enteredRole: 'reception', deletedAt: null },
      { id: 'l3', invoiceId: 'inv1', serviceId: 's_meso', description: 'حقن ميزوثيرابي', qty: 1, unitPrice: P(800), dType: 'amount', dValue: P(50), dAmount: P(50), netUnit: P(750), lineTotal: P(750), coveredByPackageId: null, enteredBy: 'u_doc2', enteredRole: 'doctor', deletedAt: null },
      { id: 'l4', invoiceId: 'inv1', serviceId: 's_cav', description: 'جلسة كافيتيشن إضافية', qty: 1, unitPrice: P(500), dType: null, dValue: 0, dAmount: 0, netUnit: P(500), lineTotal: P(500), coveredByPackageId: null, enteredBy: 'u_doc2', enteredRole: 'doctor', deletedAt: C.addDays(T, -3) + 3600000, deletedBy: 'u_rec1', deletedReason: 'الجلسة محسوبة مرتين' },
      { id: 'l5', invoiceId: 'inv2', serviceId: 's_pt', description: 'باكدج ١٠ جلسات — علاج طبيعي', qty: 1, unitPrice: P(4000), dType: null, dValue: 0, dAmount: 0, netUnit: P(4000), lineTotal: P(4000), coveredByPackageId: null, enteredBy: 'u_rec1', enteredRole: 'reception', deletedAt: null },
      { id: 'l6', invoiceId: 'inv3', serviceId: 's_pt', description: 'باكدج ١٠ جلسات — علاج طبيعي', qty: 1, unitPrice: P(4000), dType: null, dValue: 0, dAmount: 0, netUnit: P(4000), lineTotal: P(4000), coveredByPackageId: null, enteredBy: 'u_rec2', enteredRole: 'reception', deletedAt: null },
      { id: 'l7', invoiceId: 'inv4', serviceId: 's_cav', description: 'باكدج ١٠ جلسات — كافيتيشن', qty: 1, unitPrice: P(5000), dType: null, dValue: 0, dAmount: 0, netUnit: P(5000), lineTotal: P(5000), coveredByPackageId: null, enteredBy: 'u_rec1', enteredRole: 'reception', deletedAt: null },
      { id: 'l8', invoiceId: 'inv5', serviceId: 's_pt', description: 'باكدج ٦ جلسات — علاج طبيعي', qty: 1, unitPrice: P(2400), dType: null, dValue: 0, dAmount: 0, netUnit: P(2400), lineTotal: P(2400), coveredByPackageId: null, enteredBy: 'u_rec1', enteredRole: 'reception', deletedAt: null },
      { id: 'l9', invoiceId: 'inv6', serviceId: 's_nut', description: 'استشارة تغذية', qty: 1, unitPrice: P(350), dType: null, dValue: 0, dAmount: 0, netUnit: P(350), lineTotal: P(350), coveredByPackageId: null, enteredBy: 'u_rec2', enteredRole: 'reception', deletedAt: null },
      { id: 'l10', invoiceId: 'inv6', serviceId: 's_nut_fu', description: 'متابعة تغذية', qty: 1, unitPrice: P(200), dType: null, dValue: 0, dAmount: 0, netUnit: P(200), lineTotal: P(200), coveredByPackageId: null, enteredBy: 'u_rec2', enteredRole: 'reception', deletedAt: null },
      { id: 'l11', invoiceId: 'inv7', serviceId: 's_check', description: 'كشف عادي', qty: 1, unitPrice: P(300), dType: null, dValue: 0, dAmount: 0, netUnit: P(300), lineTotal: P(300), coveredByPackageId: null, enteredBy: 'u_rec1', enteredRole: 'reception', deletedAt: null },
      { id: 'l12', invoiceId: 'inv7', serviceId: 's_pt', description: 'جلسة علاج طبيعي', qty: 1, unitPrice: P(400), dType: null, dValue: 0, dAmount: 0, netUnit: P(400), lineTotal: P(400), coveredByPackageId: null, enteredBy: 'u_rec1', enteredRole: 'reception', deletedAt: null },
      { id: 'l13', invoiceId: 'inv8', serviceId: 's_check', description: 'كشف عادي', qty: 1, unitPrice: P(300), dType: null, dValue: 0, dAmount: 0, netUnit: P(300), lineTotal: P(300), coveredByPackageId: null, enteredBy: 'u_rec1', enteredRole: 'reception', deletedAt: null },
      { id: 'l14', invoiceId: 'inv8', serviceId: 's_nut', description: 'استشارة تغذية', qty: 1, unitPrice: P(350), dType: null, dValue: 0, dAmount: 0, netUnit: P(350), lineTotal: P(350), coveredByPackageId: null, enteredBy: 'u_rec1', enteredRole: 'reception', deletedAt: null },
      { id: 'l15', invoiceId: 'inv9', serviceId: 's_check', description: 'كشف عادي', qty: 1, unitPrice: P(300), dType: null, dValue: 0, dAmount: 0, netUnit: P(300), lineTotal: P(300), coveredByPackageId: null, enteredBy: 'u_rec1', enteredRole: 'reception', deletedAt: null }
    ];
    DB.putMany('lines', lines, { silent: true });

    var insts = [
      { id: 'i1', invoiceId: 'inv1', seq: 1, dueDate: C.addDays(T, 7), amount: P(877.5), status: 'due' },
      { id: 'i2', invoiceId: 'inv1', seq: 2, dueDate: C.addDays(T, 37), amount: P(877.5), status: 'due' },
      { id: 'i3', invoiceId: 'inv4', seq: 1, dueDate: C.addDays(T, -10), amount: P(1000), status: 'due' },
      { id: 'i4', invoiceId: 'inv4', seq: 2, dueDate: C.addDays(T, 20), amount: P(1000), status: 'due' },
      { id: 'i5', invoiceId: 'inv4', seq: 3, dueDate: C.addDays(T, 50), amount: P(1000), status: 'due' }
    ];
    DB.putMany('installments', insts, { silent: true });

    var pays = [
      { id: 'pay1', invoiceId: 'inv1', installmentId: null, amount: P(1000), method: 'cash', paidAt: C.addDays(T, -3), recordedBy: 'u_rec1', direction: 'in', ref: '', note: 'مقدم' },
      { id: 'pay2', invoiceId: 'inv2', installmentId: null, amount: P(4000), method: 'cash', paidAt: C.addDays(T, -90), recordedBy: 'u_rec1', direction: 'in', ref: '', note: '' },
      { id: 'pay3', invoiceId: 'inv3', installmentId: null, amount: P(4000), method: 'instapay', paidAt: C.addDays(T, -65), recordedBy: 'u_rec2', direction: 'in', ref: 'IP-8891', note: '' },
      { id: 'pay4', invoiceId: 'inv4', installmentId: 'i3', amount: P(2000), method: 'cash', paidAt: C.addDays(T, -80), recordedBy: 'u_rec1', direction: 'in', ref: '', note: 'دفعة مقدمة' },
      { id: 'pay5', invoiceId: 'inv5', installmentId: null, amount: P(2400), method: 'visa', paidAt: C.addDays(T, -55), recordedBy: 'u_rec1', direction: 'in', ref: 'AUTH-2291', note: '' },
      { id: 'pay6', invoiceId: 'inv7', installmentId: null, amount: P(700), method: 'cash', paidAt: C.addDays(T, -8), recordedBy: 'u_rec1', direction: 'in', ref: '', note: '' },
      { id: 'pay7', invoiceId: 'inv8', installmentId: null, amount: P(300), method: 'vodafone', paidAt: C.addDays(T, -6), recordedBy: 'u_rec1', direction: 'in', ref: 'VF-5512', note: '' },
      { id: 'pay8', invoiceId: 'inv1', installmentId: null, amount: P(200), method: 'cash', paidAt: C.addDays(T, 0), recordedBy: 'u_rec2', direction: 'in', ref: '', note: '' }
    ];
    DB.putMany('payments', pays, { silent: true });

    /* ---------- expenses ---------- */
    DB.putMany('expenses', [
      { id: 'e1', date: C.addDays(T, -20), category: 'إيجار', amount: P(6000), method: 'cash', note: 'إيجار الشهر', receiptRef: null, createdBy: 'u_admin' },
      { id: 'e2', date: C.addDays(T, -9), category: 'مواد ومستلزمات', amount: P(1250), method: 'cash', note: 'سرنجات ومستلزمات ميزو', receiptRef: null, createdBy: 'u_rec1' },
      { id: 'e3', date: C.addDays(T, -5), category: 'كهربا ومياه', amount: P(480), method: 'instapay', note: '', receiptRef: null, createdBy: 'u_rec1' }
    ], { silent: true });

    /* ---------- cash closures ---------- */
    DB.putMany('closures', [
      { id: 'cl1', date: C.dayKey(C.addDays(T, -1)), shift: 'morning', expectedCash: P(3150), countedCash: P(3100), difference: P(-50), reason: 'فرق بسيط في الفكة', closedBy: 'u_rec2', closedAt: C.addDays(T, -1), approvedBy: null, collected: { cash: P(3150) } },
      { id: 'cl2', date: C.dayKey(C.addDays(T, -2)), shift: 'morning', expectedCash: P(2000), countedCash: P(2000), difference: 0, reason: '', closedBy: 'u_rec1', closedAt: C.addDays(T, -2), approvedBy: 'u_admin', collected: { cash: P(2000) } }
    ], { silent: true });

    /* ---------- reminders ---------- */
    DB.putMany('reminders', [
      { id: 'r1', type: 'appointment_reminder_24h', patientId: 'p2', refId: 'a12', dueAt: C.addDays(T, -2), messageText: '', status: 'sent', sentBy: 'u_rec1', sentAt: C.addDays(T, -2) + 7200000 },
      { id: 'r2', type: 'appointment_reminder_24h', patientId: 'p1', refId: 'a14', dueAt: T - 3600000, messageText: '', status: 'pending', sentBy: null, sentAt: null },
      { id: 'r3', type: 'appointment_reminder_24h', patientId: 'p10', refId: 'a13', dueAt: T - 1800000, messageText: '', status: 'pending', sentBy: null, sentAt: null },
      { id: 'r4', type: 'installment_due_soon', patientId: 'p2', refId: 'i1', dueAt: T - 900000, messageText: '', status: 'pending', sentBy: null, sentAt: null },
      { id: 'r5', type: 'installment_overdue', patientId: 'p2', refId: 'i3', dueAt: C.addDays(T, -3), messageText: '', status: 'pending', sentBy: null, sentAt: null }
    ], { silent: true });

    /* ---------- notifications ---------- */
    DB.putMany('notifications', [
      { id: 'n1', userId: 'u_doc2', type: 'line_deleted', title: 'الاستقبال شال بند من فاتورة', body: 'فاتورة INV-2026-00041 — المريضة منال حسن عبد العال: اتشال بند «جلسة كافيتيشن إضافية» بقيمة 500.00 ج.م. السبب: الجلسة محسوبة مرتين.', entity: 'invoice', entityId: 'inv1', createdAt: C.addDays(T, -3) + 3600000, readAt: null },
      { id: 'n2', userId: 'u_admin', type: 'discount_over_limit', title: 'خصم فوق حد الاستقبال', body: 'فاتورة INV-2026-00041 فيها خصم عام 10% — على حد الاستقبال بالظبط، مش محتاج موافقة.', entity: 'invoice', entityId: 'inv1', createdAt: C.addDays(T, -3), readAt: C.addDays(T, -2) }
    ], { silent: true });

    /* ---------- audit ---------- */
    DB.putMany('audit', [
      { id: 'au1', actorId: 'u_rec1', actorName: 'منى سعيد', action: 'line.deleted', entity: 'invoice', entityId: 'inv1', at: C.addDays(T, -3) + 3600000, meta: { service: 'جلسة كافيتيشن إضافية', amount: P(500), reason: 'الجلسة محسوبة مرتين' } },
      { id: 'au2', actorId: 'u_doc2', actorName: 'د. محمود الشرقاوي', action: 'price.changed', entity: 'service', entityId: 's_cav', at: C.addDays(T, -40), meta: { from: P(450), to: P(500) } },
      { id: 'au3', actorId: 'u_rec2', actorName: 'هدى فتحي', action: 'cash.closed', entity: 'closure', entityId: 'cl1', at: C.addDays(T, -1), meta: { difference: P(-50) } }
    ], { silent: true });

    DB.setMeta('seeded', true);
    DB.setMeta('seedVersion', 1);
  };
})(typeof window !== 'undefined' ? window : globalThis);
