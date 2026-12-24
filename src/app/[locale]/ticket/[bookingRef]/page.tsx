import { Suspense } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { locale as getRootLocale } from "next/root-params";
import { hasLocale } from "next-intl";
import { CheckCircle2, MapPin } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { getAppointmentByRef, getClinicSettings } from "@/data/clinic";
import {
  APPOINTMENT_STATUS_META,
  formatFee,
  PAYMENT_STATUS_META,
  VISIT_TYPE_META,
} from "@/lib/format";
import {
  canSelfModifyAppointment,
  formatFullDate,
  formatTimeSlot,
  getClinicNow,
} from "@/lib/slots";
import { ClinicNavbar } from "@/components/clinic/ClinicNavbar";
import { ClinicFooter } from "@/components/clinic/ClinicFooter";
import { TicketActionsClient } from "@/components/clinic/TicketActionsClient";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function TicketContent({
  locale,
  params,
}: {
  locale: AppLocale;
  params: Promise<{ locale: string; bookingRef: string }>;
}) {
  const [{ bookingRef }, settings] = await Promise.all([
    params,
    getClinicSettings(),
  ]);

  const record = await getAppointmentByRef(decodeURIComponent(bookingRef));
  if (!record) {
    notFound();
  }

  const isAr = locale === "ar";
  const clinicNow = getClinicNow();
  const docName = isAr
    ? record.doctorNameArSnapshot
    : record.doctorNameEnSnapshot;
  const spec = isAr ? record.specialtyArSnapshot : record.specialtyEnSnapshot;
  const currency = {
    symbolAr: settings.currencySymbolAr,
    symbolEn: settings.currencySymbolEn,
  };

  const canModify = canSelfModifyAppointment(
    record.appointmentDate,
    record.timeSlot,
    settings.cancelCutoffHours,
    clinicNow,
  );

  const qrPayload = JSON.stringify({
    ref: record.bookingRef,
    date: record.appointmentDate,
    slot: record.timeSlot,
    doctorId: record.doctorId,
  });

  return (
    <Card className="print-ticket mx-auto max-w-2xl overflow-hidden rounded-3xl border-border bg-white shadow-sm">
      {/* Header Banner */}
      <div className="border-b border-border bg-teal-50/70 px-6 py-6 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-primary">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-xs font-bold">
                {isAr ? settings.nameAr : settings.nameEn}
              </span>
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold text-foreground">
              {isAr ? "تذكرة حجز الموعد الرقمية" : "Digital Appointment Ticket"}
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              {isAr
                ? "أبرز رمز الـ QR عند مكتب الاستقبال لتسجيل وصولك فوراً."
                : "Show this QR code at reception for instant check-in."}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-center self-start rounded-2xl border border-border bg-white p-3 sm:self-auto">
            <QRCodeSVG value={qrPayload} size={88} level="M" />
            <span
              dir="ltr"
              className="mt-2 font-mono-tabular text-[11px] font-bold text-foreground"
            >
              {record.bookingRef}
            </span>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="space-y-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="text-xs text-muted-foreground">
              {isAr ? "الرقم المرجعي للحجز" : "Booking Reference"}
            </p>
            <p
              dir="ltr"
              className="mt-0.5 inline-block font-mono-tabular text-2xl font-extrabold text-primary"
            >
              {record.bookingRef}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className={APPOINTMENT_STATUS_META[record.status].badgeClass}
            >
              {APPOINTMENT_STATUS_META[record.status][locale]}
            </Badge>
            <Badge variant="outline" className="text-xs">
              <span
                className={PAYMENT_STATUS_META[record.paymentStatus].className}
              >
                {PAYMENT_STATUS_META[record.paymentStatus][locale]}
              </span>
            </Badge>
          </div>
        </div>

        {/* Doctor Row */}
        <div className="flex items-center gap-4 border-b border-border pb-5">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-border bg-slate-100">
            <Image
              src={
                record.doctor.avatarUrl ||
                "/images/doctor_dental_female_1795703716458.jpg"
              }
              alt={docName}
              fill
              sizes="64px"
              className="object-cover"
            />
          </div>
          <div>
            <p className="text-xs font-semibold text-primary">{spec}</p>
            <p className="text-lg font-bold text-foreground">{docName}</p>
            <p className="text-xs text-muted-foreground">
              {VISIT_TYPE_META[record.visitType][locale]} ·{" "}
              <span className="font-mono-tabular font-semibold text-foreground">
                {formatFee(record.feeSnapshot, currency, locale)}
              </span>{" "}
              · {record.durationMinutes} {isAr ? "دقيقة" : "min"}
            </p>
          </div>
        </div>

        {/* Visit Metadata */}
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">
              {isAr ? "التاريخ" : "Date"}
            </p>
            <p className="mt-1 text-sm font-bold text-foreground">
              {formatFullDate(record.appointmentDate, locale)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">
              {isAr ? "الوقت" : "Time"}
            </p>
            <p className="mt-1 font-mono-tabular text-sm font-bold text-foreground">
              {formatTimeSlot(record.timeSlot, locale)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">
              {isAr ? "اسم المريض" : "Patient"}
            </p>
            <p className="mt-1 text-sm font-bold text-foreground">
              {record.patientName}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">
              {isAr ? "رقم الهاتف" : "Phone"}
            </p>
            <p className="mt-1 text-sm font-bold text-foreground">
              <span dir="ltr" className="inline-block font-mono-tabular">
                {record.patientPhone}
              </span>
            </p>
          </div>
        </div>

        {/* Clinic Address */}
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <span className="font-bold text-slate-800">
              {isAr ? "عنوان العيادة: " : "Clinic Address: "}
            </span>
            <span>{isAr ? settings.addressAr : settings.addressEn}</span>
          </div>
        </div>

        {/* Interactive Actions (Print, .ics, WhatsApp, Self-Cancel/Reschedule) */}
        <TicketActionsClient
          bookingRef={record.bookingRef}
          doctorNameAr={record.doctorNameArSnapshot}
          doctorNameEn={record.doctorNameEnSnapshot}
          specialtyAr={record.specialtyArSnapshot}
          specialtyEn={record.specialtyEnSnapshot}
          appointmentDate={record.appointmentDate}
          timeSlot={record.timeSlot}
          durationMinutes={record.durationMinutes}
          status={record.status}
          canSelfModify={canModify}
          doctorSchedule={{
            workStartTime: record.doctor.workStartTime,
            workEndTime: record.doctor.workEndTime,
            breakStartTime: record.doctor.breakStartTime,
            breakEndTime: record.doctor.breakEndTime,
            slotDurationMinutes: record.doctor.slotDurationMinutes,
            availableDays: record.doctor.availableDays,
            timeOffDates: record.doctor.timeOffs.map((t) => t.offDate),
          }}
          settings={settings}
          clinicNow={clinicNow}
        />

        <div className="border-t border-border pt-4 text-end no-print">
          <Link href="/">
            <Button
              variant="ghost"
              size="sm"
              className="rounded-xl text-primary"
            >
              {isAr ? "حجز موعد آخر ←" : "Book Another Appointment →"}
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}

export default async function TicketPage({
  params,
}: {
  params: Promise<{ locale: string; bookingRef: string }>;
}) {
  const rawLocale = await getRootLocale();
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  const locale: AppLocale = rawLocale;
  const settings = await getClinicSettings();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ClinicNavbar
        clinicNameAr={settings.nameAr}
        clinicNameEn={settings.nameEn}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <Skeleton className="mx-auto h-[540px] max-w-2xl rounded-3xl" />
          }
        >
          <TicketContent locale={locale} params={params} />
        </Suspense>
      </main>

      <ClinicFooter settings={settings} locale={locale} />
    </div>
  );
}
