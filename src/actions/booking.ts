"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  appointments,
  doctors,
  doctorTimeOff,
  patients,
  type AppointmentStatus,
  type VisitType,
} from "@/db/schema";
import { getClinicSettings } from "@/data/clinic";
import { generateBookingRef } from "@/lib/booking-ref";
import { normalizePhone, phonesMatchLast7 } from "@/lib/phone";
import {
  addDaysToYMD,
  canSelfModifyAppointment,
  generateDoctorSlots,
  getClinicNow,
  getDayOfWeekFromYMD,
  isSlotInPast,
} from "@/lib/slots";

function getPgConstraintInfo(error: unknown): {
  code: string;
  constraint: string;
} {
  if (typeof error !== "object" || error === null) {
    return { code: "", constraint: "" };
  }
  const errObj = error as {
    code?: unknown;
    constraint?: unknown;
    cause?: { code?: unknown; constraint?: unknown };
  };
  return {
    code: String(errObj.code ?? errObj.cause?.code ?? ""),
    constraint: String(errObj.constraint ?? errObj.cause?.constraint ?? ""),
  };
}

// ============================================================================
// 1. Online Patient Booking Action (Zero-Collision Ref + Atomic Slot Lock)
// ============================================================================

const createBookingSchema = z.object({
  locale: z.enum(["ar", "en"]).default("ar"),
  doctorId: z.coerce.number().int().positive(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/),
  visitType: z
    .enum(["new_visit", "follow_up", "consultation"])
    .default("new_visit"),
  patientName: z.string().trim().min(2).max(120),
  patientPhone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{6,22}$/),
  notes: z.string().trim().max(500).optional().default(""),
});

export interface BookingActionState {
  ok?: boolean;
  error?: string;
  bookingRef?: string;
  redirectUrl?: string;
}

export async function createBookingAction(
  _prevState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  const rawLocale = formData.get("locale") === "en" ? "en" : "ar";
  const isAr = rawLocale === "ar";

  const parsed = createBookingSchema.safeParse({
    locale: rawLocale,
    doctorId: formData.get("doctorId"),
    appointmentDate: formData.get("appointmentDate"),
    timeSlot: formData.get("timeSlot"),
    visitType: formData.get("visitType") || "new_visit",
    patientName: formData.get("patientName"),
    patientPhone: formData.get("patientPhone"),
    notes: formData.get("notes") || "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: isAr
        ? "يرجى التأكد من اختيار الموعد وملء الاسم ورقم الهاتف بشكل صحيح"
        : "Please select a slot and fill in your name and phone accurately",
    };
  }

  const data = parsed.data;
  const settings = await getClinicSettings();
  const now = getClinicNow();
  const maxAllowedDate = addDaysToYMD(now.dateStr, settings.bookingWindowDays);

  if (data.appointmentDate > maxAllowedDate) {
    return {
      ok: false,
      error: isAr
        ? `يمكن الحجز قبل الموعد بـ ${settings.bookingWindowDays} يوماً كحد أقصى`
        : `Appointments can be booked up to ${settings.bookingWindowDays} days ahead`,
    };
  }

  if (isSlotInPast(data.appointmentDate, data.timeSlot, now)) {
    return {
      ok: false,
      error: isAr
        ? "هذا التوقيت قد فات، يرجى اختيار موعد قادم"
        : "This time slot is in the past. Please choose an upcoming time",
    };
  }

  const normalizedPhone = normalizePhone(data.patientPhone);
  if (normalizedPhone.length < 8) {
    return {
      ok: false,
      error: isAr
        ? "يرجى إدخال رقم هاتف صحيح للتواصل وتأكيد الحجز"
        : "Please enter a valid phone number",
    };
  }

  // Validate doctor, schedule, and time-off
  const doctor = await db.query.doctors.findFirst({
    where: and(eq(doctors.id, data.doctorId), eq(doctors.isActive, true)),
    with: {
      timeOffs: {
        where: eq(doctorTimeOff.offDate, data.appointmentDate),
      },
    },
  });

  if (!doctor) {
    return {
      ok: false,
      error: isAr
        ? "الطبيب المختار غير متاح حالياً"
        : "Selected doctor is currently unavailable",
    };
  }

  const dow = getDayOfWeekFromYMD(data.appointmentDate);
  if (!doctor.availableDays.includes(dow) || doctor.timeOffs.length > 0) {
    return {
      ok: false,
      error: isAr
        ? "الطبيب في إجازة أو لا يعمل في هذا اليوم"
        : "The doctor is unavailable on the selected date",
    };
  }

  const validSlots = generateDoctorSlots(doctor);
  if (!validSlots.includes(data.timeSlot)) {
    return {
      ok: false,
      error: isAr
        ? "الساعة المختارة خارج جدول عمل الطبيب"
        : "Selected time slot is outside the doctor's schedule",
    };
  }

  const feeSnapshot =
    data.visitType === "follow_up"
      ? doctor.followUpFee
      : doctor.consultationFee;

  // Retry loop guarantees zero bookingRef collision while distinguishing slot conflicts!
  for (let attempt = 0; attempt < 5; attempt++) {
    const bookingRef = generateBookingRef("SHF");
    try {
      const created = await db.transaction(async (tx) => {
        // Auto-upsert persistent Patient record by normalized phone
        const [patientRow] = await tx
          .insert(patients)
          .values({
            fullName: data.patientName,
            phone: data.patientPhone,
            normalizedPhone,
          })
          .onConflictDoUpdate({
            target: patients.normalizedPhone,
            set: {
              fullName: data.patientName,
              phone: data.patientPhone,
            },
          })
          .returning({ id: patients.id });

        const [appt] = await tx
          .insert(appointments)
          .values({
            bookingRef,
            doctorId: doctor.id,
            patientId: patientRow.id,
            doctorNameArSnapshot: doctor.nameAr,
            doctorNameEnSnapshot: doctor.nameEn,
            specialtyArSnapshot: doctor.specialtyAr,
            specialtyEnSnapshot: doctor.specialtyEn,
            feeSnapshot,
            patientName: data.patientName,
            patientPhone: data.patientPhone,
            patientPhoneNormalized: normalizedPhone,
            appointmentDate: data.appointmentDate,
            timeSlot: data.timeSlot,
            durationMinutes: doctor.slotDurationMinutes,
            visitType: data.visitType as VisitType,
            bookingSource: "online",
            status: "pending",
            paymentStatus: "unpaid",
            notes: data.notes,
          })
          .returning({ bookingRef: appointments.bookingRef });

        return appt;
      });

      revalidatePath("/ar/admin");
      revalidatePath("/en/admin");
      revalidatePath("/ar/admin/appointments");
      revalidatePath("/en/admin/appointments");
      revalidatePath("/ar/admin/patients");
      revalidatePath("/en/admin/patients");
      revalidatePath(`/ar/book/${doctor.slug}`);
      revalidatePath(`/en/book/${doctor.slug}`);

      return {
        ok: true,
        bookingRef: created.bookingRef,
        redirectUrl: `/${rawLocale}/ticket/${created.bookingRef}`,
      };
    } catch (error) {
      const { code, constraint } = getPgConstraintInfo(error);
      if (code === "23505") {
        if (constraint.includes("booking_ref")) {
          // Extremely rare bookingRef collision -> retry with a fresh Base32 ref
          continue;
        }
        // Real double-booking conflict caught atomically by PostgreSQL partial unique index!
        return {
          ok: false,
          error: isAr
            ? "عذراً، هذا الموعد تم حجزه للتو من قِبل مريض آخر. يرجى اختيار ساعة أخرى."
            : "Sorry, this slot was just booked by another patient. Please choose another time.",
        };
      }
      console.error("[createBookingAction]", error);
      return {
        ok: false,
        error: isAr
          ? "تعذّر إتمام الحجز. يرجى المحاولة مجدداً."
          : "Could not complete booking. Please try again.",
      };
    }
  }

  return {
    ok: false,
    error: isAr
      ? "حدث ازدحام مؤقت أثناء توليد الرقم المرجعي. حاول مرة أخرى."
      : "Temporary conflict generating booking reference. Please retry.",
  };
}

// ============================================================================
// 2. Privacy-Protected Patient Lookup (Booking Ref + Last 7 Phone Digits)
// ============================================================================

export interface LookupResultData {
  bookingRef: string;
  doctorNameAr: string;
  doctorNameEn: string;
  specialtyAr: string;
  specialtyEn: string;
  appointmentDate: string;
  timeSlot: string;
  status: AppointmentStatus;
  patientName: string;
  feeSnapshot: number;
}

export interface LookupActionState {
  error?: string;
  result?: LookupResultData;
}

export async function lookupBookingAction(
  _prevState: LookupActionState,
  formData: FormData,
): Promise<LookupActionState> {
  const isAr = formData.get("locale") !== "en";
  const bookingRef = String(formData.get("bookingRef") ?? "")
    .trim()
    .toUpperCase();
  const phone = String(formData.get("phone") ?? "").trim();

  if (!bookingRef || !phone) {
    return {
      error: isAr
        ? "يرجى إدخال الرقم المرجعي للحجز ورقم الهاتف معاً"
        : "Please enter both your booking reference and phone number",
    };
  }

  const found = await db.query.appointments.findFirst({
    where: eq(appointments.bookingRef, bookingRef),
  });

  if (!found || !phonesMatchLast7(found.patientPhone, phone)) {
    return {
      error: isAr
        ? "لم نجد حجزاً مطابقاً لهذه البيانات. تأكد من الرقم المرجعي ورقم الهاتف."
        : "No matching booking found. Please verify your reference and phone number.",
    };
  }

  return {
    result: {
      bookingRef: found.bookingRef,
      doctorNameAr: found.doctorNameArSnapshot,
      doctorNameEn: found.doctorNameEnSnapshot,
      specialtyAr: found.specialtyArSnapshot,
      specialtyEn: found.specialtyEnSnapshot,
      appointmentDate: found.appointmentDate,
      timeSlot: found.timeSlot,
      status: found.status,
      patientName: found.patientName,
      feeSnapshot: found.feeSnapshot,
    },
  };
}

// ============================================================================
// 3. Patient Self-Service Cancel & Reschedule (Phone-Verified + Cutoff Guard)
// ============================================================================

export interface SelfModifyState {
  ok?: boolean;
  error?: string;
  message?: string;
}

export async function selfCancelAppointmentAction(
  _prevState: SelfModifyState,
  formData: FormData,
): Promise<SelfModifyState> {
  const isAr = formData.get("locale") !== "en";
  const bookingRef = String(formData.get("bookingRef") ?? "")
    .trim()
    .toUpperCase();
  const phone = String(formData.get("phone") ?? "").trim();

  const found = await db.query.appointments.findFirst({
    where: eq(appointments.bookingRef, bookingRef),
  });

  if (!found || !phonesMatchLast7(found.patientPhone, phone)) {
    return {
      ok: false,
      error: isAr
        ? "رقم الهاتف لا يطابق بيانات هذا الحجز"
        : "Phone number does not match this booking",
    };
  }

  if (found.status !== "pending" && found.status !== "confirmed") {
    return {
      ok: false,
      error: isAr
        ? "لا يمكن إلغاء هذا الحجز في حالته الحالية"
        : "This booking cannot be cancelled in its current status",
    };
  }

  const settings = await getClinicSettings();
  if (
    !canSelfModifyAppointment(
      found.appointmentDate,
      found.timeSlot,
      settings.cancelCutoffHours,
    )
  ) {
    return {
      ok: false,
      error: isAr
        ? `لا يمكن الإلغاء الذاتي قبل أقل من ${settings.cancelCutoffHours} ساعات من الموعد. يرجى التواصل مع الاستقبال.`
        : `Self-cancellation is closed within ${settings.cancelCutoffHours} hours of the visit. Please contact reception.`,
    };
  }

  await db
    .update(appointments)
    .set({
      status: "cancelled",
      cancelledAt: new Date(),
    })
    .where(eq(appointments.id, found.id));

  revalidatePath(`/ar/ticket/${found.bookingRef}`);
  revalidatePath(`/en/ticket/${found.bookingRef}`);
  revalidatePath("/ar/admin");
  revalidatePath("/en/admin");
  revalidatePath("/ar/admin/appointments");
  revalidatePath("/en/admin/appointments");

  return {
    ok: true,
    message: isAr
      ? "تم إلغاء موعدك بنجاح وتحرير التوقيت."
      : "Your appointment has been cancelled and the slot released.",
  };
}

export async function selfRescheduleAppointmentAction(
  _prevState: SelfModifyState,
  formData: FormData,
): Promise<SelfModifyState> {
  const isAr = formData.get("locale") !== "en";
  const bookingRef = String(formData.get("bookingRef") ?? "")
    .trim()
    .toUpperCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const newDate = String(formData.get("newDate") ?? "").trim();
  const newSlot = String(formData.get("newSlot") ?? "").trim();

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(newDate) ||
    !/^\d{2}:\d{2}$/.test(newSlot)
  ) {
    return {
      ok: false,
      error: isAr
        ? "يرجى اختيار تاريخ ووقت جديدين صحيحين"
        : "Please choose a valid new date and time slot",
    };
  }

  const found = await db.query.appointments.findFirst({
    where: eq(appointments.bookingRef, bookingRef),
    with: {
      doctor: {
        with: {
          timeOffs: {
            where: eq(doctorTimeOff.offDate, newDate),
          },
        },
      },
    },
  });

  if (!found || !phonesMatchLast7(found.patientPhone, phone)) {
    return {
      ok: false,
      error: isAr
        ? "رقم الهاتف لا يطابق بيانات هذا الحجز"
        : "Phone number does not match this booking",
    };
  }

  if (found.status !== "pending" && found.status !== "confirmed") {
    return {
      ok: false,
      error: isAr
        ? "لا يمكن تعديل موعد هذا الحجز في حالته الحالية"
        : "This booking cannot be rescheduled in its current status",
    };
  }

  const settings = await getClinicSettings();
  const now = getClinicNow();

  if (
    !canSelfModifyAppointment(
      found.appointmentDate,
      found.timeSlot,
      settings.cancelCutoffHours,
      now,
    )
  ) {
    return {
      ok: false,
      error: isAr
        ? `لا يمكن تغيير الموعد قبل أقل من ${settings.cancelCutoffHours} ساعات. يرجى التواصل مع الاستقبال.`
        : `Rescheduling is closed within ${settings.cancelCutoffHours} hours of the visit.`,
    };
  }

  if (isSlotInPast(newDate, newSlot, now)) {
    return {
      ok: false,
      error: isAr
        ? "لا يمكن اختيار توقيت في الماضي"
        : "Cannot reschedule to a past time slot",
    };
  }

  const dow = getDayOfWeekFromYMD(newDate);
  if (
    !found.doctor.isActive ||
    !found.doctor.availableDays.includes(dow) ||
    found.doctor.timeOffs.length > 0 ||
    !generateDoctorSlots(found.doctor).includes(newSlot)
  ) {
    return {
      ok: false,
      error: isAr
        ? "الطبيب غير متاح في التاريخ أو التوقيت المختار"
        : "The doctor is not available at the chosen date or time",
    };
  }

  try {
    await db
      .update(appointments)
      .set({
        appointmentDate: newDate,
        timeSlot: newSlot,
        status: "pending",
      })
      .where(eq(appointments.id, found.id));
  } catch (error) {
    const { code } = getPgConstraintInfo(error);
    if (code === "23505") {
      return {
        ok: false,
        error: isAr
          ? "التوقيت الجديد محجوز بالفعل، اختر ساعة أخرى."
          : "That new time slot is already taken. Please select another.",
      };
    }
    throw error;
  }

  revalidatePath(`/ar/ticket/${found.bookingRef}`);
  revalidatePath(`/en/ticket/${found.bookingRef}`);
  revalidatePath("/ar/admin");
  revalidatePath("/en/admin");
  revalidatePath("/ar/admin/appointments");
  revalidatePath("/en/admin/appointments");

  return {
    ok: true,
    message: isAr
      ? "تم تغيير موعدك بنجاح!"
      : "Your appointment has been rescheduled!",
  };
}
