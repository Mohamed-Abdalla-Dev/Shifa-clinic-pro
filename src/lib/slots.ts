import type { AppLocale } from "@/i18n/routing";

export const CLINIC_TIMEZONE = "Africa/Tripoli";

export const ALLOWED_SLOT_DURATIONS = [15, 20, 30, 45, 60] as const;

export interface DoctorScheduleConfig {
  workStartTime: string; // "HH:mm"
  workEndTime: string; // "HH:mm"
  breakStartTime?: string | null; // "HH:mm"
  breakEndTime?: string | null; // "HH:mm"
  slotDurationMinutes: number;
}

export interface ClinicNow {
  dateStr: string; // "YYYY-MM-DD"
  minutesFromMidnight: number;
  dayOfWeek: number; // 0=Sun..6=Sat
}

export interface CalendarDayOption {
  dateStr: string;
  dayOfWeek: number;
  dayNum: string;
  weekdayAr: string;
  weekdayEn: string;
  monthAr: string;
  monthEn: string;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Resolves the exact current date & time in the clinic's local timezone (Africa/Tripoli),
 * even when deployed on UTC servers like Vercel!
 */
export function getClinicNow(timeZone = CLINIC_TIMEZONE): ClinicNow {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));

  const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  return {
    dateStr,
    minutesFromMidnight: hour * 60 + minute,
    dayOfWeek,
  };
}

export function getDayOfWeekFromYMD(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return -1;
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDaysToYMD(baseYMD: string, offsetDays: number): string {
  const [y, m, d] = baseYMD.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getBookingCalendarDays(
  windowDays = 14,
  baseDateStr?: string,
): CalendarDayOption[] {
  const startYMD = baseDateStr ?? getClinicNow().dateStr;
  const clampedDays = Math.min(30, Math.max(7, windowDays));
  const days: CalendarDayOption[] = [];

  for (let i = 0; i < clampedDays; i++) {
    const dateStr = addDaysToYMD(startYMD, i);
    const [y, m, d] = dateStr.split("-").map(Number);
    const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

    days.push({
      dateStr,
      dayOfWeek: utcDate.getUTCDay(),
      dayNum: String(d),
      weekdayAr: new Intl.DateTimeFormat("ar-LY", {
        weekday: "short",
        timeZone: "UTC",
      }).format(utcDate),
      weekdayEn: new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        timeZone: "UTC",
      }).format(utcDate),
      monthAr: new Intl.DateTimeFormat("ar-LY", {
        month: "short",
        timeZone: "UTC",
      }).format(utcDate),
      monthEn: new Intl.DateTimeFormat("en-US", {
        month: "short",
        timeZone: "UTC",
      }).format(utcDate),
    });
  }

  return days;
}

/**
 * Generates canonical 24h ("HH:mm") time slots tailored to each doctor's
 * work hours, optional midday break, and consultation duration (15/20/30/45/60m).
 */
export function generateDoctorSlots(config: DoctorScheduleConfig): string[] {
  const startMin = timeToMinutes(config.workStartTime);
  const endMin = timeToMinutes(config.workEndTime);
  const duration = Math.max(10, Math.min(120, config.slotDurationMinutes || 30));

  const hasBreak = Boolean(config.breakStartTime && config.breakEndTime);
  const breakStart = hasBreak ? timeToMinutes(config.breakStartTime!) : -1;
  const breakEnd = hasBreak ? timeToMinutes(config.breakEndTime!) : -1;

  const slots: string[] = [];
  let cursor = startMin;

  while (cursor + duration <= endMin) {
    const slotEnd = cursor + duration;
    const overlapsBreak =
      hasBreak &&
      breakEnd > breakStart &&
      cursor < breakEnd &&
      slotEnd > breakStart;

    if (overlapsBreak) {
      // Jump directly to end of break so evening shift aligns cleanly!
      cursor = breakEnd;
      continue;
    }

    slots.push(minutesToTime(cursor));
    cursor += duration;
  }

  return slots;
}

/**
 * Returns true if the requested date or time slot is in the past (with a 15-minute buffer for today).
 */
export function isSlotInPast(
  dateStr: string,
  timeSlot: string,
  now: ClinicNow = getClinicNow(),
  bufferMinutes = 15,
): boolean {
  if (dateStr < now.dateStr) return true;
  if (dateStr > now.dateStr) return false;
  return timeToMinutes(timeSlot) <= now.minutesFromMidnight + bufferMinutes;
}

/**
 * Checks whether a patient is still allowed to self-cancel or reschedule
 * (must be at least `cutoffHours` before the scheduled start time).
 */
export function canSelfModifyAppointment(
  dateStr: string,
  timeSlot: string,
  cutoffHours = 2,
  now: ClinicNow = getClinicNow(),
): boolean {
  const [y1, m1, d1] = now.dateStr.split("-").map(Number);
  const [y2, m2, d2] = dateStr.split("-").map(Number);

  const nowTotalMin =
    Math.floor(Date.UTC(y1, m1 - 1, d1) / 60000) + now.minutesFromMidnight;
  const apptTotalMin =
    Math.floor(Date.UTC(y2, m2 - 1, d2) / 60000) + timeToMinutes(timeSlot);

  return apptTotalMin - nowTotalMin >= cutoffHours * 60;
}

/**
 * Formats canonical 24h "16:30" into user-friendly 12h display ("04:30 م" / "04:30 PM").
 */
export function formatTimeSlot(time24: string, locale: AppLocale): string {
  const [hRaw, mRaw] = time24.split(":").map(Number);
  if (Number.isNaN(hRaw) || Number.isNaN(mRaw)) return time24;

  const isPm = hRaw >= 12;
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  const hh = String(h12).padStart(2, "0");
  const mm = String(mRaw).padStart(2, "0");

  if (locale === "ar") {
    return `${hh}:${mm} ${isPm ? "م" : "ص"}`;
  }
  return `${hh}:${mm} ${isPm ? "PM" : "AM"}`;
}

export function formatFullDate(dateStr: string, locale: AppLocale): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-LY" : "en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function formatShortDate(dateStr: string, locale: AppLocale): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-LY" : "en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}
