import { minutesToTime, timeToMinutes } from "@/lib/slots";

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function toIcsDateTime(dateStr: string, hhmm: string): string {
  const [y, m, d] = dateStr.split("-");
  const [hh, mm] = hhmm.split(":");
  return `${y}${m}${d}T${hh}${mm}00`;
}

/**
 * Generates an RFC 5545 `.ics` calendar invite string so patients can add their
 * clinic visit to Apple Calendar, Google Calendar, or Outlook in one click!
 */
export function buildAppointmentIcs(params: {
  bookingRef: string;
  clinicName: string;
  clinicAddress: string;
  doctorName: string;
  specialty: string;
  appointmentDate: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  durationMinutes: number;
}): string {
  const startStamp = toIcsDateTime(params.appointmentDate, params.timeSlot);
  const endTime = minutesToTime(
    timeToMinutes(params.timeSlot) + (params.durationMinutes || 30),
  );
  const endStamp = toIcsDateTime(params.appointmentDate, endTime);

  const summary = `${params.clinicName} — ${params.doctorName}`;
  const description = `Booking Ref: ${params.bookingRef}\\nDoctor: ${params.doctorName} (${params.specialty})\\nPlease arrive 10 minutes early.`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Shifa Smart Clinic//Appointment Ticket//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${params.bookingRef}@shifa.clinic`,
    `DTSTART;TZID=Africa/Tripoli:${startStamp}`,
    `DTEND;TZID=Africa/Tripoli:${endStamp}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(params.clinicAddress)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT60M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(summary)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
