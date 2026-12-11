/* seed.js — demo data. All names, phones and numbers are fictional. */
(function (root) {
  'use strict';
  var C = root.Core, DB = root.DB;
  var T = C.now();
  var today = C.todayKey();
  var month = C.monthKey(T);
  var day = function (off) { return C.dayKey(C.addDays(T, off)); };

  function P(n) { return Math.round((+n || 0) * 100); }
  function ts(dayOff, hh, mm) { return C.timeToTs(day(dayOff), (hh < 10 ? '0' + hh : hh) + ':' + (mm || '00')); }

  function seed() {
    /* ---------- users ---------- */
    var users = [
      { id: 'u_admin', name: 'نادر عبد الله', role: 'admin', phone: '0100000001', pin: '1234', title: 'مدير المركز', isActive: true, permissions: { grant: [], revoke: [] } },
      { id: 'u_doc1', name: 'د. سارة عبد الرحمن', role: 'doctor', phone: '0100000002', pin: '1234', title: 'أخصائي علاج طبيعي', isActive: true, permissions: { grant: [], revoke: [] } },
      { id: 'u_doc2', name: 'د. محمود الشرقاوي', role: 'doctor', phone: '0100000005', pin: '1234', title: 'تغذية علاجية وتخسيس', isActive: true, permissions: { grant: [], revoke: [] } },
      { id: 'u_rec1', name: 'منى سعيد', role: 'reception', phone: '0100000003', pin: '1234', title: 'استقبال', isActive: true, permissions: { grant: [], revoke: [] } },
      { id: 'u_rec2', name: 'هدى فتحي', role: 'reception', phone: '0100000004', pin: '1234', title: 'استقبال (وردية مسائية)', isActive: true, permissions: { grant: [], revoke: [] } }
    ];
    DB.putMany('users', users, { silent: true });

    /* ---------- services ---------- */
    var services = [
      { id: 's_check', name: 'كشف عادي', category: 'كشف', type: 'single', durationMin: 30, isActive: true },
      { id: 's_cav', name: 'جلسة كافيتيشن', category: 'تخسيس', type: 'package', packageSessions: 10, durationMin: 45, isActive: true },
      { id: 's_meso', name: 'حقن ميزوثيرابي', category: 'تخسيس', type: 'package', packageSessions: 6, durationMin: 40, isActive: true },
      { id: 's_pt', name: 'جلسة علاج طبيعي', category: 'علاج طبيعي', type: 'package', packageSessions: 10, durationMin: 45, isActive: true },
      { id: 's_pt_assess', name: 'تقييم علاج طبيعي', category: 'علاج طبيعي', type: 'single', durationMin: 30, isActive: true },
      { id: 's_nut', name: 'استشارة تغذية', category: 'تغذية', type: 'single', durationMin: 30, isActive: true },
      { id: 's_nut_fu', name: 'متابعة تغذية', category: 'تغذية', type: 'single', durationMin: 20, isActive: true },
      { id: 's_slim', name: 'جلسة تخسيس (برنامج)', category: 'تخسيس', type: 'single', durationMin: 45, isActive: true }
    ];
    DB.putMany('services', services, { silent: true });

    var start = C.startOfDayKey(C.dayKey(C.addDays(T, -180)));
    var prices = [
      { id: 'pr1', serviceId: 's_check', price: P(300), effectiveFrom: start, effectiveTo: null, changedBy: 'u_doc1' },
      { id: 'pr2', serviceId: 's_cav', price: P(450), effectiveFrom: start, effectiveTo: C.startOfDayKey(C.dayKey(C.addDays(T, -40))), changedBy: 'u_doc1' },
      { id: 'pr3', serviceId: 's_cav', price: P(500), effectiveFrom: C.startOfDayKey(C.dayKey(C.addDays(T, -40))), effectiveTo: null, changedBy: 'u_doc2' },
      { id: 'pr4', serviceId: 's_meso', price: P(800), effectiveFrom: start, effectiveTo: null, changedBy: 'u_doc2' },
      { id: 'pr5', serviceId: 's_pt', price: P(400), effectiveFrom: start, effectiveTo: null, changedBy: 'u_doc1' },
      { id: 'pr6', serviceId: 's_pt_assess', price: P(250), effectiveFrom: start, effectiveTo: null, changedBy: 'u_doc1' },
      { id: 'pr7', serviceId: 's_nut', price: P(350), effectiveFrom: start, effectiveTo: null, changedBy: 'u_doc2' },
      { id: 'pr8', serviceId: 's_nut_fu', price: P(200), effectiveFrom: start, effectiveTo: null, changedBy: 'u_doc2' },
      { id: 'pr9', serviceId: 's_slim', price: P(450), effectiveFrom: start, effectiveTo: null, changedBy: 'u_doc2' }
    ];
    DB.putMany('prices', prices, { silent: true });

    /* ---------- patients ---------- */
    var patients = [
      { id: 'p1', code: 'PT-0001', fullName: 'أحمد سمير الشافعي', phone: '201012345678', altPhone: '', gender: 'male', birthdate: '1989-04-12', address: 'أشمون — شارع الجيش', source: 'توصية', notes: '', medicalAlert: 'حساسية من البنسلين', createdAt: C.addDays(T, -95), createdBy: 'u_rec1' },
      { id: 'p2', code: 'PT-0002', fullName: 'منال حسن عبد العال', phone: '201098765432', altPhone: '', gender: 'female', birthdate: '1994-11-03', address: 'أشمون — الحي القبلي', source: 'سوشيال ميديا', notes: 'بتفضل المواعيد الصبح', medicalAlert: '', createdAt: C.addDays(T, -88), createdBy: 'u_rec1' },
      { id: 'p3', code: 'PT-0003', fullName: 'إبراهيم محمد زكي', phone: '201155667788', altPhone: '201001122334', gender: 'male', birthdate: '1978-02-20', address: 'شبين الكوم', source: 'يافطة', notes: '', medicalAlert: 'ضغط مرتفع', createdAt: C.addDays(T, -70), createdBy: 'u_rec2' },
      { id: 'p4', code: 'PT-0004', fullName: 'سلمى عمرو الديب', phone: '201222334455', altPhone: '', gender: 'female', birthdate: '2001-07-15', address: 'أشمون — شارع المستشفى', source: 'توصية', notes: '', medicalAlert: 'حامل (الأسبوع 18)', createdAt: C.addDays(T, -60), createdBy: 'u_rec1' },
      { id: 'p5', code: 'PT-0005', fullName: 'كريم أشرف النجار', phone: '201009988776', altPhone: '', gender: 'male', birthdate: '1992-09-30', address: 'الباجور', source: 'سوشيال ميديا', notes: '', medicalAlert: '', createdAt: C.addDays(T, -52), createdBy: 'u_rec2' },
      { id: 'p6', code: 'PT-0006', fullName: 'هالة مصطفى راضي', phone: '201277665544', altPhone: '', gender: 'female', birthdate: '1986-01-08', address: 'أشمون — الحي البحري', source: 'توصية', notes: '', medicalAlert: '', createdAt: C.addDays(T, -40), createdBy: 'u_rec1' },
      { id: 'p7', code: 'PT-0007', fullName: 'يوسف عادل قنديل', phone: '201144556677', altPhone: '', gender: 'male', birthdate: '1997-06-25', address: 'قويسنا', source: 'يافطة', notes: '', medicalAlert: '', createdAt: C.addDays(T, -33), createdBy: 'u_rec1' },
      { id: 'p8', code: 'PT-0008', fullName: 'نورهان سامي عبد الحميد', phone: '201033445566', altPhone: '', gender: 'female', birthdate: '1990-12-11', address: 'أشمون — شارع بورسعيد', source: 'سوشيال ميديا', notes: '', medicalAlert: 'أنيميا', createdAt: C.addDays(T, -25), createdBy: 'u_rec2' },
      { id: 'p9', code: 'PT-0009', fullName: 'عمرو جمال الدين', phone: '201288776655', altPhone: '', gender: 'male', birthdate: '1983-03-17', address: 'أشمون — وسط البلد', source: 'توصية', notes: '', medicalAlert: '', createdAt: C.addDays(T, -18), createdBy: 'u_rec1' },
      { id: 'p10', code: 'PT-0010', fullName: 'دعاء إبراهيم السيد', phone: '201011223344', altPhone: '', gender: 'female', birthdate: '1995-08-05', address: 'منوف', source: 'سوشيال ميديا', notes: '', medicalAlert: '', createdAt: C.addDays(T, -12), createdBy: 'u_rec1' },
      { id: 'p11', code: 'PT-0011', fullName: 'طارق فؤاد حجازي', phone: '201566778899', altPhone: '', gender: 'male', birthdate: '1975-10-22', address: 'أشمون — شارع الجمهورية', source: 'يافطة', notes: '', medicalAlert: 'سكر نوع 2', createdAt: C.addDays(T, -6), createdBy: 'u_rec2' },
      { id: 'p12', code: 'PT-0012', fullName: 'ريم خالد الشامي', phone: '201099887766', altPhone: '', gender: 'female', birthdate: '1999-05-14', address: 'أشمون — الحي القبلي', source: 'توصية', notes: '', medicalAlert: '', createdAt: C.addDays(T, -3), createdBy: 'u_rec1' }
    ];
    DB.putMany('patients', patients, { silent: true });

    /* ---------- medical records ---------- */
    var medical = [
      { id: 'm1', patientId: 'p1', history: { chronic: 'لا يوجد', meds: 'لا يوجد', allergies: 'بنسلين', pregnancy: 'لا ينطبق', surgeries: 'لا يوجد' }, complaint: 'ألم أسفل الظهر من ٣ أسابيع، بيزيد مع الوقوف الطويل.', diagnosis: 'شد عضلي قطني مع ضعف في عضلات الجذع.', planText: 'برنامج علاج طبيعي ١٠ جلسات + تمارين منزلية.', plannedSessions: 10, updatedBy: 'u_doc1', updatedAt: C.addDays(T, -90) },
      { id: 'm2', patientId: 'p2', history: { chronic: 'لا يوجد', meds: 'حديد', allergies: 'لا يوجد', pregnancy: 'لا ينطبق', surgeries: 'لا يوجد' }, complaint: 'زيادة وزن بعد الحمل، تعب عام.', diagnosis: 'سمنة درجة أولى (BMI 31).', planText: 'باكدج كافيتيشن ١٠ جلسات + خطة تغذية.', plannedSessions: 10, updatedBy: 'u_doc2', updatedAt: C.addDays(T, -80) },
      { id: 'm3', patientId: 'p3', history: { chronic: 'ضغط مرتفع', meds: 'كونكور ٥ مجم', allergies: 'لا يوجد', pregnancy: 'لا ينطبق', surgeries: 'استئصال زائدة ٢٠١٠' }, complaint: 'خشونة ركبة يمين وصعوبة في الطلوع.', diagnosis: 'خشونة ركبة درجة ثانية.', planText: 'علاج طبيعي ١٠ جلسات + تقوية عضلة الفخذ.', plannedSessions: 10, updatedBy: 'u_doc1', updatedAt: C.addDays(T, -65) },
      { id: 'm4', patientId: 'p4', history: { chronic: 'لا يوجد', meds: 'فوليك أسيد', allergies: 'لا يوجد', pregnancy: 'حامل ١٨ أسبوع', surgeries: 'لا يوجد' }, complaint: 'ألم في أسفل الظهر مع الحمل.', diagnosis: 'ألم قطني مرتبط بالحمل.', planText: 'جلسات علاج طبيعي لطيفة + تمارين تنفس.', plannedSessions: 6, updatedBy: 'u_doc1', updatedAt: C.addDays(T, -55) }
    ];
    DB.putMany('medical', medical, { silent: true });

    /* ---------- consents ---------- */
    var consents = [];
    patients.forEach(function (p, idx) {
      C.CONSENT_TYPES.forEach(function (t, ti) {
        var refused = (p.id === 'p5' && t.key === 'photo');
        var missing = (p.id === 'p10' && t.key === 'whatsapp') || (p.id === 'p12');
        if (missing) return;
        consents.push({
          id: 'c_' + p.id + '_' + t.key, patientId: p.id, type: t.key,
          status: refused ? 'refused' : 'granted',
          signedAt: C.addDays(p.createdAt, 1), fileRef: null, capturedBy: 'u_rec1'
        });
      });
    });
    DB.putMany('consents', consents, { silent: true });

    /* ---------- settings / templates ---------- */
    var settings = {
      clinicName: 'مركز البرج للعلاج الطبيعي والتأهيل',
      clinicNameShort: 'مركز البرج',
      address: 'أشمون — شارع الجيش، أمام مسجد النور',
      phone: '0100 000 0000',
      whatsapp: '201000000000',
      taxId: 'غير مسجل',
      commercialReg: 'غير مسجل',
      invoicePrefix: 'INV',
      invoiceFooter: 'شكرًا لثقتك في مركز البرج. الاستفسار على نفس الرقم.',
      receptionMaxDiscountPct: 10,
      appointmentDefaultMin: 30,
      reminderApptHours: 24,
      reminderInstallmentDays: 3,
      packageValidityMonths: 6,
      lapsedDays: 45,
      priceNote: 'الأسعار مبدئية وقابلة للتعديل من شاشة الخدمات'
    };
    Object.keys(settings).forEach(function (k) { DB.setMeta(k, settings[k]); });

    var templates = [
      { id: 'tpl_appt', key: 'appointment_reminder_24h', title: 'تذكير موعد (قبل ٢٤ ساعة)', body: 'أهلًا {اسم المريض}، فاكرينك بكرة الساعة {وقت الموعد} في {اسم العيادة} — {اسم الخدمة} مع {اسم الدكتور}.\nلو محتاج تغيّر الميعاد كلمنا على نفس الرقم.', isActive: true },
      { id: 'tpl_same', key: 'appointment_reminder_same_day', title: 'تذكير موعد نفس اليوم', body: 'أهلًا {اسم المريض}، ميعادك النهاردة الساعة {وقت الموعد} في {اسم العيادة}.\nمستنيينك.', isActive: true },
      { id: 'tpl_inst', key: 'installment_due_soon', title: 'تذكير قسط قبل الاستحقاق', body: 'أهلًا {اسم المريض}، فاكرينك إن قسط {اسم الخدمة} قيمته {المبلغ} جنيه مستحق يوم {تاريخ الاستحقاق}.\nالمتبقي بعد السداد: {المتبقي} جنيه. شكرًا ليك.', isActive: true },
      { id: 'tpl_over', key: 'installment_overdue', title: 'تذكير قسط متأخر', body: 'أهلًا {اسم المريض}، لسه فاضل {المبلغ} جنيه من {اسم الخدمة} اللي بدأت في {تاريخ البداية}.\nتحب نحدد ميعاد مناسب للسداد؟', isActive: true },
      { id: 'tpl_bal', key: 'package_balance_low', title: 'تذكير رصيد جلسات', body: 'أهلًا {اسم المريض}، فاضل لك {عدد الجلسات} جلسات من أصل {إجمالي الجلسات} في باكدج {اسم الخدمة}.\nلو حابب تجدد الباكدج كلمنا.', isActive: true },
      { id: 'tpl_lapse', key: 'follow_up_lapsed', title: 'متابعة مريض منقطع', body: 'أهلًا {اسم المريض}، بقالك {عدد الأيام} يوم ماجتش.\nفاضل لك {عدد الجلسات} جلسات في باكدج {اسم الخدمة}، ونقدر نحدد لك ميعاد يناسبك.\nتحب نكلمك امتى؟', isActive: true },
      { id: 'tpl_del', key: 'service_line_deleted', title: 'إشعار حذف بند (للدكتور)', body: 'د. {اسم الدكتور}، الاستقبال شال خدمة «{اسم الخدمة}» من فاتورة {اسم المريض} الساعة {الوقت} — {مين حذفها}.\nالمبلغ اللي كان على البند: {المبلغ} جنيه. لو ده مش صح راجع الفاتورة من الداشبورد.', isActive: true }
    ];
    DB.putMany('templates', templates, { silent: true });

    root.SeedPart2({ patients: patients, services: services, prices: prices, users: users });
  }

  root.seedDemoData = seed;
  root.seedHelpers = { P: P, ts: ts, today: today, month: month, day: day };
})(typeof window !== 'undefined' ? window : globalThis);
