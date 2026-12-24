"use server";

import { revalidatePath, updateTag } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  appointments,
  clinicSettings,
  doctors,
  doctorTimeOff,
  patients,
} from "@/db/schema";
import {
  AuthError,
  requireClinicAdmin,
  requireClinicStaff,
} from "@/lib/auth-guard";
import { deleteBlobAsset } from "@/lib/blob";
import { generateBookingRef } from "@/lib/booking-ref";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { normalizePhone } from "@/lib/phone";
import {
  ALLOWED_SLOT_DURATIONS,
  getDayOfWeekFromYMD,
  timeToMinutes,
} from "@/lib/slots";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

class BusinessRuleError extends Error {
  constructor(message: string) {
    super(message);
  }
}

function getPgErrorCode(error: unknown): string {
  if (typeof error !== "object" || error === null) return "";
  const errObj = error as { code?: unknown; cause?: { code?: unknown } };
  return String(errObj.code ?? errObj.cause?.code ?? "");
}

function handleActionError(error: unknown): ActionResult<never> {
  if (error instanceof AuthError || error instanceof BusinessRuleError) {
    return { ok: false, error: error.message };
  }
  if (error instanceof z.ZodError) {
    return {
      ok: false,
      error: error.issues[0]?.message ?? "Invalid input data",
    };
  }
  const pgCode = getPgErrorCode(error);
  if (pgCode === "23503") {
    return {
      ok: false,
      error:
        "Cannot delete this doctor because historical appointments exist. Archive (deactivate) the doctor instead.",
    };
  }
  if (pgCode === "23505") {
    return {
      ok: false,
      error: "A duplicate record or conflicting slot already exists.",
    };
  }
  console.error("[Clinic Admin Action Error]", error);
  return { ok: false, error: "Unexpected server error. Please try again." };
}

function revalidateClinicAdminPaths() {
  revalidatePath("/ar/admin");
  revalidatePath("/en/admin");
  revalidatePath("/ar/admin/appointments");
  revalidatePath("/en/admin/appointments");
  revalidatePath("/ar/admin/patients");
  revalidatePath("/en/admin/patients");
}

function revalidateCatalogPaths() {
  updateTag(CACHE_TAGS.doctors);
  revalidatePath("/ar");
  revalidatePath("/en");
  revalidatePath("/ar/admin/doctors");
  revalidatePath("/en/admin/doctors");
}

// ============================================================================
// 1. Walk-In / Phone Quick Booking from Reception Desk
// ============================================================================

const walkInBookingSchema = z.object({
  doctorId: z.coerce.number().int().positive(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/),
  patientName: z.string().trim().min(2).max(120),
  patientPhone: z.string().trim().min(7).max(24),
  visitType: z
    .enum(["new_visit", "follow_up", "consultation"])
    .default("new_visit"),
  bookingSource: z.enum(["walk_in", "phone"]).default("walk_in"),
  initialStatus: z.enum(["confirmed", "checked_in"]).default("confirmed"),
  paymentStatus: z.enum(["unpaid", "paid"]).default("unpaid"),
  paymentMethod: z
    .enum(["cash", "card", "bank_transfer"])
    .nullable()
    .optional(),
  notes: z.string().trim().max(500).optional().default(""),
});

export async function createWalkInBookingAction(
  input: z.input<typeof walkInBookingSchema>,
): Promise<ActionResult<{ bookingRef: string }>> {
  try {
    await requireClinicStaff();
    const data = walkInBookingSchema.parse(input);
    const normalizedPhone = normalizePhone(data.patientPhone);

    const doctor = await db.query.doctors.findFirst({
      where: eq(doctors.id, data.doctorId),
      with: {
        timeOffs: {
          where: eq(doctorTimeOff.offDate, data.appointmentDate),
        },
      },
    });

    if (!doctor) {
      throw new BusinessRuleError("Selected doctor not found");
    }

    const dow = getDayOfWeekFromYMD(data.appointmentDate);
    if (!doctor.availableDays.includes(dow)) {
      throw new BusinessRuleError(
        "Selected date is not in this doctor's working days",
      );
    }

    if (doctor.timeOffs.length > 0) {
      throw new BusinessRuleError(
        `Doctor is on leave on ${data.appointmentDate} (${doctor.timeOffs[0].reasonEn})`,
      );
    }

    const feeSnapshot =
      data.visitType === "follow_up"
        ? doctor.followUpFee
        : doctor.consultationFee;

    for (let attempt = 0; attempt < 5; attempt++) {
      const bookingRef = generateBookingRef("SHF");
      try {
        await db.transaction(async (tx) => {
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

          await tx.insert(appointments).values({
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
            visitType: data.visitType,
            bookingSource: data.bookingSource,
            status: data.initialStatus,
            paymentStatus: data.paymentStatus,
            paymentMethod:
              data.paymentStatus === "paid"
                ? (data.paymentMethod ?? "cash")
                : null,
            notes: data.notes,
            checkedInAt:
              data.initialStatus === "checked_in" ? new Date() : null,
          });
        });

        revalidateClinicAdminPaths();
        return { ok: true, data: { bookingRef } };
      } catch (err) {
        const errObj = err as {
          code?: string;
          constraint?: string;
          cause?: { code?: string; constraint?: string };
        };
        const code = errObj.code ?? errObj.cause?.code ?? "";
        const constraint = errObj.constraint ?? errObj.cause?.constraint ?? "";
        if (code === "23505" && constraint.includes("booking_ref")) {
          continue;
        }
        if (code === "23505") {
          throw new BusinessRuleError(
            "This time slot is already booked for this doctor.",
          );
        }
        throw err;
      }
    }

    throw new BusinessRuleError("Could not generate unique booking reference");
  } catch (error) {
    return handleActionError(error);
  }
}

// ============================================================================
// 2. Reception Queue Status & Payment Updates
// ============================================================================

const updateStatusSchema = z.object({
  appointmentId: z.number().int().positive(),
  status: z.enum([
    "pending",
    "confirmed",
    "checked_in",
    "in_progress",
    "completed",
    "no_show",
    "cancelled",
  ]),
});

export async function updateAppointmentStatusAction(
  input: z.input<typeof updateStatusSchema>,
): Promise<ActionResult> {
  try {
    await requireClinicStaff();
    const { appointmentId, status } = updateStatusSchema.parse(input);

    const existing = await db.query.appointments.findFirst({
      where: eq(appointments.id, appointmentId),
    });

    if (!existing) {
      throw new BusinessRuleError("Appointment not found");
    }

    const now = new Date();
    const nextPaymentStatus =
      status === "cancelled" && existing.paymentStatus === "paid"
        ? "refunded"
        : existing.paymentStatus;

    try {
      await db
        .update(appointments)
        .set({
          status,
          paymentStatus: nextPaymentStatus,
          checkedInAt:
            status === "checked_in"
              ? (existing.checkedInAt ?? now)
              : existing.checkedInAt,
          completedAt: status === "completed" ? now : existing.completedAt,
          cancelledAt: status === "cancelled" ? now : existing.cancelledAt,
        })
        .where(eq(appointments.id, appointmentId));
    } catch (err) {
      if (getPgErrorCode(err) === "23505") {
        throw new BusinessRuleError(
          "Cannot reactivate this appointment because another patient already booked this slot.",
        );
      }
      throw err;
    }

    revalidateClinicAdminPaths();
    revalidatePath(`/ar/ticket/${existing.bookingRef}`);
    revalidatePath(`/en/ticket/${existing.bookingRef}`);

    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

const updatePaymentSchema = z.object({
  appointmentId: z.number().int().positive(),
  paymentStatus: z.enum(["unpaid", "paid", "refunded"]),
  paymentMethod: z
    .enum(["cash", "card", "bank_transfer"])
    .nullable()
    .optional(),
  internalNotes: z.string().trim().max(500).optional(),
});

export async function updateAppointmentPaymentAction(
  input: z.input<typeof updatePaymentSchema>,
): Promise<ActionResult> {
  try {
    await requireClinicStaff();
    const data = updatePaymentSchema.parse(input);

    const [updated] = await db
      .update(appointments)
      .set({
        paymentStatus: data.paymentStatus,
        paymentMethod:
          data.paymentStatus === "unpaid"
            ? null
            : (data.paymentMethod ?? "cash"),
        ...(data.internalNotes !== undefined
          ? { internalNotes: data.internalNotes }
          : {}),
      })
      .where(eq(appointments.id, data.appointmentId))
      .returning({ bookingRef: appointments.bookingRef });

    if (!updated) {
      throw new BusinessRuleError("Appointment not found");
    }

    revalidateClinicAdminPaths();
    revalidatePath(`/ar/ticket/${updated.bookingRef}`);
    revalidatePath(`/en/ticket/${updated.bookingRef}`);

    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

// ============================================================================
// 3. Doctors CRUD + Flexible Schedule + Time-Off Management
// ============================================================================

const doctorUpsertSchema = z.object({
  id: z.number().int().positive().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(
      /^[a-z0-9-]+$/,
      "Slug must contain lowercase letters, numbers, and hyphens only",
    ),
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  specialtyAr: z.string().trim().min(2).max(80),
  specialtyEn: z.string().trim().min(2).max(80),
  bioAr: z.string().trim().min(10).max(1000),
  bioEn: z.string().trim().min(10).max(1000),
  consultationFee: z.coerce.number().int().min(1).max(100000),
  followUpFee: z.coerce.number().int().min(0).max(100000).default(50),
  avatarUrl: z
    .string()
    .trim()
    .min(1)
    .refine(
      (val) =>
        val.startsWith("/images/") ||
        val.startsWith("/api/blob/") ||
        val.startsWith("https://"),
      "Avatar must be a valid local image, uploaded Blob proxy, or HTTPS URL",
    ),
  avatarBlobKey: z.string().nullable().optional(),
  availableDays: z
    .array(z.number().int().min(0).max(6))
    .min(1, "Select at least one working day"),
  workStartTime: z.string().regex(/^\d{2}:\d{2}$/),
  workEndTime: z.string().regex(/^\d{2}:\d{2}$/),
  breakStartTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable()
    .optional(),
  breakEndTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable()
    .optional(),
  slotDurationMinutes: z.coerce
    .number()
    .int()
    .refine(
      (v) => (ALLOWED_SLOT_DURATIONS as readonly number[]).includes(v),
      "Duration must be 15, 20, 30, 45, or 60 minutes",
    ),
  isActive: z.boolean().default(true),
});

export type DoctorUpsertInput = z.input<typeof doctorUpsertSchema>;

export async function upsertDoctorAction(
  input: DoctorUpsertInput,
): Promise<ActionResult<{ id: number; slug: string }>> {
  try {
    await requireClinicStaff();
    const data = doctorUpsertSchema.parse(input);

    if (timeToMinutes(data.workEndTime) <= timeToMinutes(data.workStartTime)) {
      throw new BusinessRuleError("Work end time must be after start time");
    }

    const hasBreak = Boolean(data.breakStartTime && data.breakEndTime);
    if (
      hasBreak &&
      timeToMinutes(data.breakEndTime!) <= timeToMinutes(data.breakStartTime!)
    ) {
      throw new BusinessRuleError(
        "Break end time must be after break start time",
      );
    }

    let doctorId: number;
    let oldSlug: string | null = null;

    if (data.id) {
      const existing = await db.query.doctors.findFirst({
        where: eq(doctors.id, data.id),
      });
      if (!existing) {
        throw new BusinessRuleError("Doctor not found");
      }
      oldSlug = existing.slug;

      const [updated] = await db
        .update(doctors)
        .set({
          slug: data.slug,
          nameAr: data.nameAr,
          nameEn: data.nameEn,
          specialtyAr: data.specialtyAr,
          specialtyEn: data.specialtyEn,
          bioAr: data.bioAr,
          bioEn: data.bioEn,
          consultationFee: data.consultationFee,
          followUpFee: data.followUpFee,
          avatarUrl: data.avatarUrl,
          avatarBlobKey: data.avatarBlobKey ?? null,
          availableDays: data.availableDays,
          workStartTime: data.workStartTime,
          workEndTime: data.workEndTime,
          breakStartTime: hasBreak ? data.breakStartTime! : null,
          breakEndTime: hasBreak ? data.breakEndTime! : null,
          slotDurationMinutes: data.slotDurationMinutes,
          isActive: data.isActive,
        })
        .where(eq(doctors.id, data.id))
        .returning({ id: doctors.id });

      doctorId = updated.id;

      // Clean up old uploaded Blob avatar if replaced with a different image
      if (
        existing.avatarBlobKey &&
        existing.avatarBlobKey !== data.avatarBlobKey
      ) {
        await deleteBlobAsset(existing.avatarBlobKey).catch(() => {});
      }
    } else {
      const [created] = await db
        .insert(doctors)
        .values({
          slug: data.slug,
          nameAr: data.nameAr,
          nameEn: data.nameEn,
          specialtyAr: data.specialtyAr,
          specialtyEn: data.specialtyEn,
          bioAr: data.bioAr,
          bioEn: data.bioEn,
          consultationFee: data.consultationFee,
          followUpFee: data.followUpFee,
          avatarUrl: data.avatarUrl,
          avatarBlobKey: data.avatarBlobKey ?? null,
          availableDays: data.availableDays,
          workStartTime: data.workStartTime,
          workEndTime: data.workEndTime,
          breakStartTime: hasBreak ? data.breakStartTime! : null,
          breakEndTime: hasBreak ? data.breakEndTime! : null,
          slotDurationMinutes: data.slotDurationMinutes,
          isActive: data.isActive,
        })
        .returning({ id: doctors.id });

      doctorId = created.id;
    }

    updateTag(CACHE_TAGS.doctor(data.slug));
    updateTag(CACHE_TAGS.doctor(doctorId));
    if (oldSlug && oldSlug !== data.slug) {
      updateTag(CACHE_TAGS.doctor(oldSlug));
    }
    revalidateCatalogPaths();

    return { ok: true, data: { id: doctorId, slug: data.slug } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteDoctorAction(
  doctorId: number,
): Promise<ActionResult> {
  try {
    await requireClinicAdmin();

    const target = await db.query.doctors.findFirst({
      where: eq(doctors.id, doctorId),
    });
    if (!target) {
      throw new BusinessRuleError("Doctor not found");
    }

    await db.delete(doctors).where(eq(doctors.id, doctorId));

    if (target.avatarBlobKey) {
      await deleteBlobAsset(target.avatarBlobKey).catch(() => {});
    }

    updateTag(CACHE_TAGS.doctor(target.slug));
    updateTag(CACHE_TAGS.doctor(target.id));
    revalidateCatalogPaths();
    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

const timeOffSchema = z.object({
  doctorId: z.coerce.number().int().positive(),
  offDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reasonAr: z.string().trim().min(2).max(160).default("إجازة الطبيب"),
  reasonEn: z.string().trim().min(2).max(160).default("Doctor Leave"),
});

export async function addDoctorTimeOffAction(
  input: z.input<typeof timeOffSchema>,
): Promise<ActionResult> {
  try {
    await requireClinicStaff();
    const data = timeOffSchema.parse(input);

    await db
      .insert(doctorTimeOff)
      .values({
        doctorId: data.doctorId,
        offDate: data.offDate,
        reasonAr: data.reasonAr,
        reasonEn: data.reasonEn,
      })
      .onConflictDoNothing();

    updateTag(CACHE_TAGS.doctor(data.doctorId));
    revalidateCatalogPaths();
    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteDoctorTimeOffAction(
  timeOffId: number,
): Promise<ActionResult> {
  try {
    await requireClinicStaff();
    await db.delete(doctorTimeOff).where(eq(doctorTimeOff.id, timeOffId));
    revalidateCatalogPaths();
    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

// ============================================================================
// 4. Patient Directory Notes
// ============================================================================

export async function updatePatientNotesAction(input: {
  patientId: number;
  receptionNotes: string;
}): Promise<ActionResult> {
  try {
    await requireClinicStaff();
    const notes = z.string().trim().max(1000).parse(input.receptionNotes);

    await db
      .update(patients)
      .set({ receptionNotes: notes })
      .where(eq(patients.id, input.patientId));

    revalidatePath("/ar/admin/patients");
    revalidatePath("/en/admin/patients");
    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

// ============================================================================
// 5. Clinic Settings (Singleton)
// ============================================================================

const settingsSchema = z.object({
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  taglineAr: z.string().trim().min(4).max(200),
  taglineEn: z.string().trim().min(4).max(200),
  addressAr: z.string().trim().min(4).max(240),
  addressEn: z.string().trim().min(4).max(240),
  phone: z.string().trim().min(7).max(30),
  whatsappPhone: z.string().trim().min(7).max(30),
  currencyCode: z.string().trim().min(2).max(10),
  currencySymbolAr: z.string().trim().min(1).max(10),
  currencySymbolEn: z.string().trim().min(1).max(10),
  workingHoursAr: z.string().trim().min(4).max(160),
  workingHoursEn: z.string().trim().min(4).max(160),
  bookingWindowDays: z.coerce.number().int().min(7).max(30),
  cancelCutoffHours: z.coerce.number().int().min(0).max(48),
});

export async function updateClinicSettingsAction(
  input: z.input<typeof settingsSchema>,
): Promise<ActionResult> {
  try {
    await requireClinicAdmin();
    const data = settingsSchema.parse(input);
    const cleanedWhatsapp = normalizePhone(data.whatsappPhone);

    const existing = await db
      .select({ id: clinicSettings.id })
      .from(clinicSettings)
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(clinicSettings)
        .set({
          ...data,
          whatsappPhone: cleanedWhatsapp,
        })
        .where(eq(clinicSettings.id, existing[0].id));
    } else {
      await db.insert(clinicSettings).values({
        ...data,
        whatsappPhone: cleanedWhatsapp,
      });
    }

    updateTag(CACHE_TAGS.settings);
    revalidatePath("/ar");
    revalidatePath("/en");
    revalidatePath("/ar/admin/settings");
    revalidatePath("/en/admin/settings");

    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}
