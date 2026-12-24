import { and, asc, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import {
  appointments,
  doctors,
  doctorTimeOff,
  patients,
  type AppointmentStatus,
} from "@/db/schema";
import { requireClinicStaff } from "@/lib/auth-guard";
import { addDaysToYMD, getClinicNow } from "@/lib/slots";

/**
 * LIVE (uncached) Clinic Overview Analytics for /admin.
 * Computes today's KPIs, monthly revenue, No-Show rate, and 7-day trend for Recharts.
 */
export async function getClinicOverviewStats() {
  await requireClinicStaff();

  const now = getClinicNow();
  const today = now.dateStr;
  const monthPrefix = today.slice(0, 7); // "YYYY-MM"
  const thirtyDaysAgo = addDaysToYMD(today, -30);

  const [recentAppointments, allDoctors, totalPatientsRows] = await Promise.all(
    [
      db.query.appointments.findMany({
        where: gte(appointments.appointmentDate, thirtyDaysAgo),
        orderBy: [
          desc(appointments.appointmentDate),
          asc(appointments.timeSlot),
        ],
        with: {
          doctor: true,
        },
      }),
      db.select({ id: doctors.id, isActive: doctors.isActive }).from(doctors),
      db.select({ id: patients.id }).from(patients),
    ],
  );

  const todayAppts = recentAppointments.filter(
    (a) => a.appointmentDate === today,
  );
  const monthAppts = recentAppointments.filter((a) =>
    a.appointmentDate.startsWith(monthPrefix),
  );

  const todayRevenue = todayAppts
    .filter((a) => a.paymentStatus === "paid")
    .reduce((sum, a) => sum + a.feeSnapshot, 0);

  const monthRevenue = monthAppts
    .filter((a) => a.paymentStatus === "paid")
    .reduce((sum, a) => sum + a.feeSnapshot, 0);

  const waitingInClinic = todayAppts.filter(
    (a) => a.status === "checked_in" || a.status === "in_progress",
  ).length;

  const resolved30d = recentAppointments.filter(
    (a) => a.status === "completed" || a.status === "no_show",
  );
  const noShowCount30d = resolved30d.filter(
    (a) => a.status === "no_show",
  ).length;
  const noShowRate =
    resolved30d.length > 0
      ? Math.round((noShowCount30d / resolved30d.length) * 100)
      : 0;

  // Build 7-day bookings & paid revenue chart
  const chartMap = new Map<
    string,
    { day: string; bookings: number; revenue: number }
  >();
  for (let i = 6; i >= 0; i--) {
    const dateStr = addDaysToYMD(today, -i);
    const label = dateStr.slice(5); // "MM-DD"
    chartMap.set(dateStr, { day: label, bookings: 0, revenue: 0 });
  }

  for (const appt of recentAppointments) {
    const bucket = chartMap.get(appt.appointmentDate);
    if (!bucket) continue;
    if (appt.status !== "cancelled") {
      bucket.bookings += 1;
    }
    if (appt.paymentStatus === "paid") {
      bucket.revenue += appt.feeSnapshot;
    }
  }

  return {
    today,
    todayTotal: todayAppts.length,
    todayPending: todayAppts.filter((a) => a.status === "pending").length,
    waitingInClinic,
    todayRevenue,
    monthRevenue,
    noShowRate,
    activeDoctorsCount: allDoctors.filter((d) => d.isActive).length,
    totalPatientsCount: totalPatientsRows.length,
    todaySchedule: todayAppts,
    last7DaysChart: Array.from(chartMap.values()),
  };
}

/**
 * LIVE Reception Queue & Appointments Schedule with optional date, status, doctor, and quick search filters.
 */
export async function getAdminAppointments(filters: {
  date?: string;
  status?: string;
  doctorId?: number;
  q?: string;
}) {
  await requireClinicStaff();

  const conditions = [];
  if (filters.date && filters.date !== "all") {
    conditions.push(eq(appointments.appointmentDate, filters.date));
  }
  if (filters.status && filters.status !== "all") {
    conditions.push(
      eq(appointments.status, filters.status as AppointmentStatus),
    );
  }
  if (filters.doctorId && filters.doctorId > 0) {
    conditions.push(eq(appointments.doctorId, filters.doctorId));
  }

  const rows = await db.query.appointments.findMany({
    where: conditions.length > 0 ? and(...conditions) : undefined,
    orderBy: [asc(appointments.appointmentDate), asc(appointments.timeSlot)],
    with: {
      doctor: true,
      patient: {
        with: {
          appointments: {
            columns: { id: true, status: true },
          },
        },
      },
    },
  });

  const q = filters.q?.trim().toLowerCase() ?? "";
  if (!q) return rows;

  return rows.filter((row) => {
    const hay = [
      row.bookingRef,
      row.patientName,
      row.patientPhone,
      row.doctorNameArSnapshot,
      row.doctorNameEnSnapshot,
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

export async function getAdminDoctors() {
  await requireClinicStaff();

  return db.query.doctors.findMany({
    orderBy: [asc(doctors.id)],
    with: {
      timeOffs: {
        orderBy: [asc(doctorTimeOff.offDate)],
      },
      appointments: {
        columns: { id: true, status: true },
      },
    },
  });
}

export async function getAdminPatients(query?: string) {
  await requireClinicStaff();

  const rows = await db.query.patients.findMany({
    orderBy: [desc(patients.updatedAt)],
    with: {
      appointments: {
        orderBy: [
          desc(appointments.appointmentDate),
          desc(appointments.timeSlot),
        ],
      },
    },
  });

  const q = query?.trim().toLowerCase() ?? "";
  if (!q) return rows;

  return rows.filter(
    (p) =>
      p.fullName.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q) ||
      p.normalizedPhone.includes(q.replace(/\D/g, "") || "__none__"),
  );
}

export type AdminAppointmentRow = Awaited<
  ReturnType<typeof getAdminAppointments>
>[number];
export type AdminDoctorRow = Awaited<
  ReturnType<typeof getAdminDoctors>
>[number];
export type AdminPatientRow = Awaited<
  ReturnType<typeof getAdminPatients>
>[number];
