import type { AppLocale } from "@/i18n/routing";
import type {
  AppointmentStatus,
  BookingSource,
  PaymentMethod,
  PaymentStatus,
  VisitType,
} from "@/db/schema";

export function formatFee(
  amount: number,
  currency: { symbolAr: string; symbolEn: string },
  locale: AppLocale,
): string {
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(amount);
  return locale === "ar"
    ? `${formatted} ${currency.symbolAr}`
    : `${formatted} ${currency.symbolEn}`;
}

export const APPOINTMENT_STATUS_META: Record<
  AppointmentStatus,
  { ar: string; en: string; badgeClass: string }
> = {
  pending: {
    ar: "قيد الانتظار",
    en: "Pending",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  confirmed: {
    ar: "مؤكد",
    en: "Confirmed",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
  },
  checked_in: {
    ar: "وصل للعيادة",
    en: "Checked In",
    badgeClass: "border-teal-300 bg-teal-50 text-teal-800",
  },
  in_progress: {
    ar: "عند الطبيب",
    en: "In Consultation",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-800",
  },
  completed: {
    ar: "مكتمل",
    en: "Completed",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  no_show: {
    ar: "لم يحضر",
    en: "No-Show",
    badgeClass: "border-orange-200 bg-orange-50 text-orange-800",
  },
  cancelled: {
    ar: "ملغي",
    en: "Cancelled",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
  },
};

export const VISIT_TYPE_META: Record<VisitType, { ar: string; en: string }> = {
  new_visit: { ar: "كشف جديد", en: "New Visit" },
  follow_up: { ar: "مراجعة متابعة", en: "Follow-Up" },
  consultation: { ar: "استشارة", en: "Consultation" },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { ar: string; en: string; className: string }
> = {
  paid: { ar: "مدفوع", en: "Paid", className: "text-emerald-700" },
  unpaid: { ar: "غير مدفوع", en: "Unpaid", className: "text-amber-700" },
  refunded: { ar: "مسترد", en: "Refunded", className: "text-slate-600" },
};

export const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  { ar: string; en: string }
> = {
  cash: { ar: "نقداً", en: "Cash" },
  card: { ar: "بطاقة", en: "Card" },
  bank_transfer: { ar: "تحويل بنكي", en: "Bank Transfer" },
};

export const BOOKING_SOURCE_META: Record<
  BookingSource,
  { ar: string; en: string }
> = {
  online: { ar: "أونلاين", en: "Online" },
  walk_in: { ar: "حضوري (Walk-in)", en: "Walk-in" },
  phone: { ar: "هاتف", en: "Phone" },
};

export const WEEKDAY_LABELS = {
  ar: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
} as const;

export const CLINIC_SPECIALTIES = [
  { ar: "طب الأسنان", en: "Dentistry" },
  { ar: "الجلدية", en: "Dermatology" },
  { ar: "الأطفال", en: "Pediatrics" },
  { ar: "المختبر", en: "Laboratory" },
  { ar: "الباطنية والقلب", en: "Internal Medicine" },
  { ar: "العيون", en: "Ophthalmology" },
] as const;
