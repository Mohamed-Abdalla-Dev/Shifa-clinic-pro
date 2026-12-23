import { cacheLife, cacheTag } from "next/cache";
import { and, asc, eq, notInArray } from "drizzle-orm";
import { db } from "@/db";
import {
  appointments,
  clinicSettings,
  doctors,
  doctorTimeOff,
  type ClinicSettings,
} from "@/db/schema";
import { CACHE_TAGS } from "@/lib/cache-tags";

const DEFAULT_SETTINGS: ClinicSettings = {
  id: 1,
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
  updatedAt: new Date(0),
};

function isMissingRelationError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const errObj = error as {
    code?: unknown;
    cause?: { code?: unknown };
  };
  return (
    String(errObj.code ?? "") === "42P01" ||
    String(errObj.cause?.code ?? "") === "42P01"
  );
}

/**
 * Cached clinic settings used across Navbar, Footer, Tickets, and Booking Rules.
 * Gracefully falls back to DEFAULT_SETTINGS if tables are not pushed yet on first deploy.
 */
export async function getClinicSettings(): Promise<ClinicSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.settings);

  try {
    const [row] = await db.select().from(clinicSettings).limit(1);
    return row ?? DEFAULT_SETTINGS;
  } catch (error) {
    if (isMissingRelationError(error)) {
      return DEFAULT_SETTINGS;
    }
    throw error;
  }
}

/**
 * Cached public directory of active doctors with upcoming time-off dates.
 */
export async function getActiveDoctors(filters?: {
  query?: string;
  specialty?: string;
}) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.doctors);

  let rows;
  try {
    rows = await db.query.doctors.findMany({
      where: eq(doctors.isActive, true),
      orderBy: [asc(doctors.id)],
      with: {
        timeOffs: {
          orderBy: [asc(doctorTimeOff.offDate)],
        },
      },
    });
  } catch (error) {
    if (isMissingRelationError(error)) {
      return [];
    }
    throw error;
  }

  const q = filters?.query?.trim().toLowerCase() ?? "";
  const spec = filters?.specialty?.trim() ?? "";

  return rows.filter((doc) => {
    if (
      spec &&
      spec !== "all" &&
      doc.specialtyAr !== spec &&
      doc.specialtyEn !== spec
    ) {
      return false;
    }

    if (q) {
      const hay = [
        doc.nameAr,
        doc.nameEn,
        doc.specialtyAr,
        doc.specialtyEn,
        doc.bioAr,
        doc.bioEn,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}

/**
 * Cached single doctor profile (lookup by numeric id or slug).
 */
export async function getDoctorBySlugOrId(slugOrId: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.doctors, CACHE_TAGS.doctor(slugOrId));

  const asNum = Number(slugOrId);
  const isNumericId = Number.isInteger(asNum) && asNum > 0;

  try {
    return await db.query.doctors.findFirst({
      where: and(
        eq(doctors.isActive, true),
        isNumericId ? eq(doctors.id, asNum) : eq(doctors.slug, slugOrId),
      ),
      with: {
        timeOffs: {
          orderBy: [asc(doctorTimeOff.offDate)],
        },
      },
    });
  } catch (error) {
    if (isMissingRelationError(error)) {
      return undefined;
    }
    throw error;
  }
}

/**
 * LIVE (uncached) booked slots for a doctor on a given date.
 * Cancelled & No-Show appointments automatically release their slots!
 */
export async function getLiveBookedSlots(
  doctorId: number,
  appointmentDate: string,
): Promise<string[]> {
  const rows = await db
    .select({ timeSlot: appointments.timeSlot })
    .from(appointments)
    .where(
      and(
        eq(appointments.doctorId, doctorId),
        eq(appointments.appointmentDate, appointmentDate),
        notInArray(appointments.status, ["cancelled", "no_show"]),
      ),
    );

  return rows.map((r) => r.timeSlot);
}

/**
 * LIVE (uncached) appointment ticket by booking reference.
 */
export async function getAppointmentByRef(bookingRef: string) {
  const normalized = bookingRef.trim().toUpperCase();
  if (!normalized) return null;

  return db.query.appointments.findFirst({
    where: eq(appointments.bookingRef, normalized),
    with: {
      doctor: {
        with: {
          timeOffs: true,
        },
      },
    },
  });
}

export type PublicDoctor = Awaited<ReturnType<typeof getActiveDoctors>>[number];
export type TicketRecord = NonNullable<
  Awaited<ReturnType<typeof getAppointmentByRef>>
>;
