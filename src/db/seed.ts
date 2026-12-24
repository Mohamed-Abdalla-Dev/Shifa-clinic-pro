import "./load-env";
import { and, eq } from "drizzle-orm";
import { db } from "./index";
import {
  account,
  appointments,
  clinicSettings,
  doctors,
  doctorTimeOff,
  patients,
  user,
} from "./schema";
import { auth } from "@/lib/auth";
import { generateBookingRef } from "@/lib/booking-ref";
import { normalizePhone } from "@/lib/phone";
import { addDaysToYMD, getClinicNow } from "@/lib/slots";

const INITIAL_DOCTORS = [
  {
    slug: "dr-sarah-al-mansouri",
    nameAr: "د. سارة المنصوري",
    nameEn: "Dr. Sarah Al-Mansouri",
    specialtyAr: "طب الأسنان",
    specialtyEn: "Dentistry",
    bioAr:
      "استشارية طب وتجميل الأسنان وزراعة الأسنان الرقمية بخبرة تتجاوز 12 عاماً في العناية الدقيقة بصحة الفم.",
    bioEn:
      "Senior Consultant in Cosmetic Dentistry and Digital Implantology with over 12 years of precision oral care.",
    consultationFee: 120,
    followUpFee: 60,
    avatarUrl: "/images/doctor_dental_female_1795703716458.jpg",
    availableDays: [0, 1, 2, 3, 4, 6],
    workStartTime: "09:00",
    workEndTime: "18:30",
    breakStartTime: "13:30",
    breakEndTime: "16:00",
    slotDurationMinutes: 45,
    isActive: true,
  },
  {
    slug: "dr-khaled-al-warfalli",
    nameAr: "د. خالد الورفلي",
    nameEn: "Dr. Khaled Al-Warfalli",
    specialtyAr: "الجلدية",
    specialtyEn: "Dermatology",
    bioAr:
      "أخصائي الأمراض الجلدية والعلاج بالليزر الطبي وتشخيص الحالات المزمنة بأحدث البروتوكولات المعتمدة.",
    bioEn:
      "Specialist in Clinical Dermatology, Medical Laser Therapy, and evidence-based skin diagnostics.",
    consultationFee: 150,
    followUpFee: 75,
    avatarUrl: "/images/doctor_dermatology_male_1795703716638.jpg",
    availableDays: [0, 1, 2, 3, 4],
    workStartTime: "09:00",
    workEndTime: "18:00",
    breakStartTime: "13:00",
    breakEndTime: "16:00",
    slotDurationMinutes: 30,
    isActive: true,
  },
  {
    slug: "dr-layla-al-fitouri",
    nameAr: "د. ليلى الفيتوري",
    nameEn: "Dr. Layla Al-Fitouri",
    specialtyAr: "الأطفال",
    specialtyEn: "Pediatrics",
    bioAr:
      "استشارية طب الأطفال وحديثي الولادة ومتابعة النمو والتطعيمات الدورية في بيئة مريحة للطفل والأسرة.",
    bioEn:
      "Consultant Pediatrician specializing in neonatal care, childhood development, and preventive immunization.",
    consultationFee: 100,
    followUpFee: 50,
    avatarUrl: "/images/doctor_pediatrics_female_1795703716770.jpg",
    availableDays: [0, 1, 2, 3, 4, 6],
    workStartTime: "09:00",
    workEndTime: "18:00",
    breakStartTime: "13:00",
    breakEndTime: "16:00",
    slotDurationMinutes: 20,
    isActive: true,
  },
  {
    slug: "dr-ahmed-al-suwayhli",
    nameAr: "د. أحمد السويحلي",
    nameEn: "Dr. Ahmed Al-Suwayhli",
    specialtyAr: "المختبر",
    specialtyEn: "Laboratory",
    bioAr:
      "استشاري التحاليل الطبية وعلم الأمراض السريري، إشراف مباشر على الفحوصات الشاملة والهرمونية السريعة.",
    bioEn:
      "Consultant in Clinical Pathology and Diagnostic Laboratory Medicine, overseeing rapid comprehensive panels.",
    consultationFee: 85,
    followUpFee: 40,
    avatarUrl: "/images/doctor_lab_male_1795703716348.jpg",
    availableDays: [0, 1, 2, 3, 4, 6],
    workStartTime: "08:30",
    workEndTime: "14:00",
    breakStartTime: null,
    breakEndTime: null,
    slotDurationMinutes: 15,
    isActive: true,
  },
  {
    slug: "dr-noura-ben-amer",
    nameAr: "د. نورة بن عامر",
    nameEn: "Dr. Noura Ben Amer",
    specialtyAr: "طب الأسنان",
    specialtyEn: "Dentistry",
    bioAr:
      "أخصائية تقويم الأسنان وعلاج الجذور المجهري للأطفال والبالغين بدقة عالية وبدون ألم.",
    bioEn:
      "Specialist in Orthodontics and Microscopic Endodontics for adults and children with gentle, pain-free protocols.",
    consultationFee: 135,
    followUpFee: 65,
    avatarUrl: "/images/doctor_dental_female_1795703716458.jpg",
    availableDays: [0, 2, 3, 4, 6],
    workStartTime: "10:00",
    workEndTime: "18:30",
    breakStartTime: "13:30",
    breakEndTime: "16:00",
    slotDurationMinutes: 30,
    isActive: true,
  },
  {
    slug: "dr-tarek-al-gharyani",
    nameAr: "د. طارق الغرياني",
    nameEn: "Dr. Tarek Al-Gharyani",
    specialtyAr: "الأطفال",
    specialtyEn: "Pediatrics",
    bioAr:
      "أخصائي طب الأطفال وحساسية الصدر والربو عند الأطفال مع خطط متابعة دورية شاملة.",
    bioEn:
      "Pediatric Pulmonology & Allergy Specialist focused on respiratory wellness and structured follow-up care.",
    consultationFee: 110,
    followUpFee: 55,
    avatarUrl: "/images/doctor_dermatology_male_1795703716638.jpg",
    availableDays: [1, 2, 3, 4, 6],
    workStartTime: "16:00",
    workEndTime: "20:00",
    breakStartTime: null,
    breakEndTime: null,
    slotDurationMinutes: 30,
    isActive: true,
  },
];

async function ensureAdminUser() {
  const adminName = process.env.ADMIN_NAME || "Clinic Director";
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@shifa.clinic")
    .trim()
    .toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "ShifaAdmin2026!";

  const existing = await db
    .select({ id: user.id, role: user.role })
    .from(user)
    .where(eq(user.email, adminEmail))
    .limit(1);

  if (existing.length === 0) {
    const created = await auth.api.signUpEmail({
      body: {
        name: adminName,
        email: adminEmail,
        password: adminPassword,
      },
    });
    await db
      .update(user)
      .set({
        role: "admin",
        nameAr: "مدير العيادة",
        nameEn: adminName,
        emailVerified: true,
      })
      .where(eq(user.id, created.user.id));
    console.log(`Created Clinic Admin: ${adminEmail}`);
    return;
  }

  // Keep admin role and password synced with .env.local
  const ctx = await auth.$context;
  const hashedPassword = await ctx.password.hash(adminPassword);
  await db
    .update(user)
    .set({ role: "admin", emailVerified: true })
    .where(eq(user.id, existing[0].id));
  await db
    .update(account)
    .set({ password: hashedPassword })
    .where(
      and(
        eq(account.userId, existing[0].id),
        eq(account.providerId, "credential"),
      ),
    );
  console.log(`Synced Clinic Admin: ${adminEmail}`);
}

async function seed() {
  await ensureAdminUser();

  // 1. Clinic Settings (singleton)
  const existingSettings = await db.select().from(clinicSettings).limit(1);
  if (existingSettings.length === 0) {
    await db.insert(clinicSettings).values({
      nameAr: "عيادة الشفاء الذكية",
      nameEn: "Shifa Smart Clinic",
      taglineAr: "رعاية طبية دقيقة بحجز فوري بدون انتظار",
      taglineEn: "Precision Clinical Care with Instant Zero-Wait Booking",
      addressAr: "شارع جمال عبدالناصر، بنغازي، ليبيا",
      addressEn: "Gamal Abdel Nasser St, Benghazi, Libya",
      phone: "+218 91-2345678",
      whatsappPhone: process.env.NEXT_PUBLIC_CLINIC_WHATSAPP || "218912345678",
      currencyCode: "LYD",
      currencySymbolAr: "د.ل",
      currencySymbolEn: "LYD",
      workingHoursAr: "السبت – الخميس: 9:00 ص – 7:00 م",
      workingHoursEn: "Sat – Thu: 9:00 AM – 7:00 PM",
      bookingWindowDays: 14,
      cancelCutoffHours: 2,
    });
    console.log("Seeded clinic settings.");
  }

  // 2. Doctors
  for (const doc of INITIAL_DOCTORS) {
    await db
      .insert(doctors)
      .values(doc)
      .onConflictDoNothing({ target: doctors.slug });
  }

  const allDoctors = await db.select().from(doctors);
  if (allDoctors.length === 0) return;

  // 3. Example Doctor Time-Off (5 days from today for Dr. Khaled)
  const today = getClinicNow().dateStr;
  const sampleLeaveDate = addDaysToYMD(today, 5);
  const drKhaled = allDoctors.find((d) => d.slug === "dr-khaled-al-warfalli");
  if (drKhaled) {
    await db
      .insert(doctorTimeOff)
      .values({
        doctorId: drKhaled.id,
        offDate: sampleLeaveDate,
        reasonAr: "مؤتمر طبي سنوي",
        reasonEn: "Annual Medical Conference",
      })
      .onConflictDoNothing();
  }

  // 4. Sample Patients + Appointments (only if appointments table is empty)
  const existingAppts = await db
    .select({ id: appointments.id })
    .from(appointments)
    .limit(1);
  if (existingAppts.length === 0) {
    const samplePatients = [
      {
        fullName: "محمد عبدالله السالم",
        phone: "+218 91-2345678",
        receptionNotes: "يفضّل المواعيد الصباحية",
      },
      {
        fullName: "فاطمة الزهراء الترهوني",
        phone: "+218 92-3456789",
        receptionNotes: "",
      },
      {
        fullName: "يوسف علي المبروك",
        phone: "+218 91-8765432",
        receptionNotes: "مراجعة دورية للأطفال",
      },
      {
        fullName: "آمنة سالم الشريف",
        phone: "+218 94-5678901",
        receptionNotes: "",
      },
      {
        fullName: "عمر مفتاح البرعصي",
        phone: "+218 91-4455667",
        receptionNotes: "حساسية من البنسلين",
      },
    ];

    const patientMap = new Map<string, number>();
    for (const p of samplePatients) {
      const norm = normalizePhone(p.phone);
      const [row] = await db
        .insert(patients)
        .values({
          fullName: p.fullName,
          phone: p.phone,
          normalizedPhone: norm,
          receptionNotes: p.receptionNotes,
        })
        .onConflictDoUpdate({
          target: patients.normalizedPhone,
          set: { fullName: p.fullName, phone: p.phone },
        })
        .returning({ id: patients.id });
      patientMap.set(norm, row.id);
    }

    const d0 = allDoctors[0];
    const d1 = allDoctors[1] ?? allDoctors[0];
    const d2 = allDoctors[2] ?? allDoctors[0];
    const d3 = allDoctors[3] ?? allDoctors[0];

    const yesterday = addDaysToYMD(today, -1);
    const twoDaysAgo = addDaysToYMD(today, -2);
    const tomorrow = addDaysToYMD(today, 1);

    const seedRows = [
      {
        doctor: d0,
        patient: samplePatients[0],
        date: twoDaysAgo,
        timeSlot: "09:45",
        status: "completed" as const,
        visitType: "new_visit" as const,
        paymentStatus: "paid" as const,
        paymentMethod: "cash" as const,
        bookingSource: "online" as const,
        notes: "فحص دوري وتنظيف أسنان",
      },
      {
        doctor: d1,
        patient: samplePatients[1],
        date: yesterday,
        timeSlot: "10:30",
        status: "completed" as const,
        visitType: "new_visit" as const,
        paymentStatus: "paid" as const,
        paymentMethod: "bank_transfer" as const,
        bookingSource: "online" as const,
        notes: "استشارة جلدية أولية",
      },
      {
        doctor: d2,
        patient: samplePatients[2],
        date: yesterday,
        timeSlot: "16:20",
        status: "no_show" as const,
        visitType: "follow_up" as const,
        paymentStatus: "unpaid" as const,
        paymentMethod: null,
        bookingSource: "phone" as const,
        notes: "متابعة تطعيمات",
      },
      {
        doctor: d0,
        patient: samplePatients[0],
        date: today,
        timeSlot: "10:30",
        status: "checked_in" as const,
        visitType: "follow_up" as const,
        paymentStatus: "paid" as const,
        paymentMethod: "cash" as const,
        bookingSource: "walk_in" as const,
        notes: "متابعة بعد التنظيف",
      },
      {
        doctor: d1,
        patient: samplePatients[4],
        date: today,
        timeSlot: "11:30",
        status: "confirmed" as const,
        visitType: "new_visit" as const,
        paymentStatus: "unpaid" as const,
        paymentMethod: null,
        bookingSource: "online" as const,
        notes: "فحص حساسية موسمية",
      },
      {
        doctor: d3,
        patient: samplePatients[3],
        date: today,
        timeSlot: "09:30",
        status: "completed" as const,
        visitType: "new_visit" as const,
        paymentStatus: "paid" as const,
        paymentMethod: "card" as const,
        bookingSource: "online" as const,
        notes: "تحليل شامل للفيتامينات",
      },
      {
        doctor: d2,
        patient: samplePatients[2],
        date: tomorrow,
        timeSlot: "10:00",
        status: "pending" as const,
        visitType: "new_visit" as const,
        paymentStatus: "unpaid" as const,
        paymentMethod: null,
        bookingSource: "online" as const,
        notes: "كشف أطفال عام",
      },
    ];

    for (const row of seedRows) {
      const norm = normalizePhone(row.patient.phone);
      const fee =
        row.visitType === "follow_up"
          ? row.doctor.followUpFee
          : row.doctor.consultationFee;

      await db.insert(appointments).values({
        bookingRef: generateBookingRef("SHF"),
        doctorId: row.doctor.id,
        patientId: patientMap.get(norm) ?? null,
        doctorNameArSnapshot: row.doctor.nameAr,
        doctorNameEnSnapshot: row.doctor.nameEn,
        specialtyArSnapshot: row.doctor.specialtyAr,
        specialtyEnSnapshot: row.doctor.specialtyEn,
        feeSnapshot: fee,
        patientName: row.patient.fullName,
        patientPhone: row.patient.phone,
        patientPhoneNormalized: norm,
        appointmentDate: row.date,
        timeSlot: row.timeSlot,
        durationMinutes: row.doctor.slotDurationMinutes,
        visitType: row.visitType,
        bookingSource: row.bookingSource,
        status: row.status,
        paymentStatus: row.paymentStatus,
        paymentMethod: row.paymentMethod,
        notes: row.notes,
        checkedInAt:
          row.status === "checked_in" || row.status === "completed"
            ? new Date()
            : null,
        completedAt: row.status === "completed" ? new Date() : null,
      });
    }
    console.log("Seeded patients & sample appointments.");
  }

  console.log("Shifa Clinic Pro seed completed successfully!");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  });
