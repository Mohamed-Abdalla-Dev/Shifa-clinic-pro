import type { AppLocale } from "@/i18n/routing";
import type { AppointmentStatus } from "@/db/schema";
import { normalizePhone } from "@/lib/phone";
import { formatFullDate, formatTimeSlot } from "@/lib/slots";

export type ClinicWhatsAppIntent =
  | "status_update"
  | "reminder"
  | "reschedule_notice";

export interface ClinicWhatsAppPayload {
  bookingRef: string;
  patientName: string;
  patientPhone: string;
  doctorNameAr: string;
  doctorNameEn: string;
  appointmentDate: string;
  timeSlot: string;
  status: AppointmentStatus;
  clinicNameAr: string;
  clinicNameEn: string;
}

function getBaseSiteUrl(): string {
  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin;
  }
  return (
    process.env.NEXT_PUBLIC_SITE_URL || "https://shifa-clinic-pro.vercel.app"
  ).replace(/\/+$/, "");
}

/**
 * Decoupled WhatsApp template engine for Clinic Reception -> Patient messages.
 * Easy to swap to Meta WhatsApp Cloud API later without touching any UI component!
 */
export function buildClinicWhatsAppMessage(
  payload: ClinicWhatsAppPayload,
  locale: AppLocale,
  intent: ClinicWhatsAppIntent = "status_update",
): string {
  const isAr = locale === "ar";
  const clinicName = isAr ? payload.clinicNameAr : payload.clinicNameEn;
  const doctorName = isAr ? payload.doctorNameAr : payload.doctorNameEn;
  const dateLabel = formatFullDate(payload.appointmentDate, locale);
  const timeLabel = formatTimeSlot(payload.timeSlot, locale);
  const ticketUrl = `${getBaseSiteUrl()}/${locale}/ticket/${encodeURIComponent(payload.bookingRef)}`;

  if (intent === "reminder") {
    return isAr
      ? [
          `مرحباً ${payload.patientName} 👋`,
          "",
          `تذكير بموعدك القادم في *${clinicName}* مع *${doctorName}*:`,
          `📅 التاريخ: ${dateLabel}`,
          `⏰ الساعة: ${timeLabel}`,
          `🔖 الرقم المرجعي: *${payload.bookingRef}*`,
          "",
          `يرجى الحضور قبل الموعد بـ 10 دقائق. تذكرتك الرقمية: ${ticketUrl}`,
        ].join("\n")
      : [
          `Hello ${payload.patientName},`,
          "",
          `Friendly reminder of your upcoming appointment at *${clinicName}* with *${doctorName}*:`,
          `📅 Date: ${dateLabel}`,
          `⏰ Time: ${timeLabel}`,
          `🔖 Ref: *${payload.bookingRef}*`,
          "",
          `Please arrive 10 minutes early. Digital ticket: ${ticketUrl}`,
        ].join("\n");
  }

  if (isAr) {
    const bodyMap: Record<AppointmentStatus, string> = {
      pending: `تم استلام طلب حجزك رقم *${payload.bookingRef}* مع *${doctorName}* يوم ${dateLabel} الساعة ${timeLabel}. سنتواصل معك لتأكيد الموعد قريباً.`,
      confirmed: `تم تأكيد موعدك رقم *${payload.bookingRef}* بنجاح مع *${doctorName}* يوم ${dateLabel} الساعة ${timeLabel}. نتطلع لاستقبالك في *${clinicName}*.`,
      checked_in: `أهلاً بك ${payload.patientName} في *${clinicName}*! تم تسجيل وصولك لحجز *${payload.bookingRef}* وأنت الآن في قائمة انتظار *${doctorName}*.`,
      in_progress: `تفضل الآن إلى غرفة *${doctorName}* — حجز رقم *${payload.bookingRef}*.`,
      completed: `شكراً لزيارتك *${clinicName}* ونتمنى لك دوام الصحة والعافية! إذا احتجت لموعد مراجعة مع *${doctorName}* يسعدنا خدمتك دائماً.`,
      no_show: `لاحظنا تعذّر حضورك لموعدك رقم *${payload.bookingRef}* مع *${doctorName}* اليوم. إذا رغبت في إعادة جدولة الموعد يسعدنا مساعدتك في أي وقت.`,
      cancelled: `نود إبلاغك بأنه تم إلغاء الموعد رقم *${payload.bookingRef}* مع *${doctorName}* (${dateLabel}). يمكنك حجز موعد بديل في أي وقت.`,
    };

    return [
      `مرحباً ${payload.patientName} 🩺`,
      "",
      bodyMap[payload.status],
      "",
      `تذكرتك الرقمية: ${ticketUrl}`,
      `— ${clinicName}`,
    ].join("\n");
  }

  const bodyMapEn: Record<AppointmentStatus, string> = {
    pending: `We received your booking *${payload.bookingRef}* with *${doctorName}* on ${dateLabel} at ${timeLabel}. We will confirm shortly.`,
    confirmed: `Your appointment *${payload.bookingRef}* with *${doctorName}* is confirmed for ${dateLabel} at ${timeLabel}. We look forward to welcoming you.`,
    checked_in: `Welcome to *${clinicName}*! You are checked in for booking *${payload.bookingRef}* and queued for *${doctorName}*.`,
    in_progress: `It is your turn! Please proceed to *${doctorName}*'s consultation room (Ref: *${payload.bookingRef}*).`,
    completed: `Thank you for visiting *${clinicName}*. Wishing you good health! Reply anytime if you need a follow-up visit.`,
    no_show: `We missed you today for appointment *${payload.bookingRef}* with *${doctorName}*. Let us know if you would like to reschedule.`,
    cancelled: `Your appointment *${payload.bookingRef}* with *${doctorName}* (${dateLabel}) has been cancelled. You may book a new slot anytime.`,
  };

  return [
    `Hello ${payload.patientName},`,
    "",
    bodyMapEn[payload.status],
    "",
    `Digital Ticket: ${ticketUrl}`,
    `— ${clinicName}`,
  ].join("\n");
}

export function buildReceptionWhatsAppUrl(
  payload: ClinicWhatsAppPayload,
  locale: AppLocale,
  intent: ClinicWhatsAppIntent = "status_update",
): string {
  const phone = normalizePhone(payload.patientPhone);
  const message = buildClinicWhatsAppMessage(payload, locale, intent);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildPatientConfirmWhatsAppUrl(params: {
  clinicWhatsappPhone: string;
  clinicNameAr: string;
  clinicNameEn: string;
  bookingRef: string;
  doctorNameAr: string;
  doctorNameEn: string;
  appointmentDate: string;
  timeSlot: string;
  locale: AppLocale;
}): string {
  const phone = normalizePhone(
    params.clinicWhatsappPhone ||
      process.env.NEXT_PUBLIC_CLINIC_WHATSAPP ||
      "218930226395",
  );
  const isAr = params.locale === "ar";
  const dateLabel = formatFullDate(params.appointmentDate, params.locale);
  const timeLabel = formatTimeSlot(params.timeSlot, params.locale);

  const message = isAr
    ? `مرحباً ${params.clinicNameAr}، أؤكد حجزي رقم *${params.bookingRef}* مع *${params.doctorNameAr}* يوم ${dateLabel} الساعة ${timeLabel}.`
    : `Hello ${params.clinicNameEn}, confirming my booking *${params.bookingRef}* with *${params.doctorNameEn}* on ${dateLabel} at ${timeLabel}.`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
