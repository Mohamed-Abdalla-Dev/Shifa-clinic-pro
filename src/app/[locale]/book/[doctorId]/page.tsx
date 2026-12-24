import { Suspense } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { locale as getRootLocale } from "next/root-params";
import { hasLocale } from "next-intl";
import { ArrowLeft, Clock, Calendar } from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import {
  getClinicSettings,
  getDoctorBySlugOrId,
  getLiveBookedSlots,
} from "@/data/clinic";
import { formatFee, WEEKDAY_LABELS } from "@/lib/format";
import {
  addDaysToYMD,
  formatTimeSlot,
  generateDoctorSlots,
  getBookingCalendarDays,
  getClinicNow,
  isSlotInPast,
} from "@/lib/slots";
import { ClinicNavbar } from "@/components/clinic/ClinicNavbar";
import { ClinicFooter } from "@/components/clinic/ClinicFooter";
import { BookingScheduler } from "@/components/clinic/BookingScheduler";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function BookingContent({
  locale,
  params,
  searchParams,
}: {
  locale: AppLocale;
  params: Promise<{ locale: string; doctorId: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const [{ doctorId }, sp, settings] = await Promise.all([
    params,
    searchParams,
    getClinicSettings(),
  ]);

  const doctor = await getDoctorBySlugOrId(doctorId);
  if (!doctor) {
    notFound();
  }

  const clinicNow = getClinicNow();
  const maxDate = addDaysToYMD(
    clinicNow.dateStr,
    settings.bookingWindowDays - 1,
  );
  const timeOffSet = new Set(doctor.timeOffs.map((t) => t.offDate));
  const allDoctorSlots = generateDoctorSlots(doctor);

  const hasValidRequestedDate =
    Boolean(sp.date) &&
    /^\d{4}-\d{2}-\d{2}$/.test(sp.date!) &&
    sp.date! >= clinicNow.dateStr &&
    sp.date! <= maxDate;

  // Smart default date: if no explicit ?date=, auto-select the first working day with at least one upcoming slot!
  let selectedDate = clinicNow.dateStr;
  if (hasValidRequestedDate) {
    selectedDate = sp.date!;
  } else {
    const windowDays = getBookingCalendarDays(
      settings.bookingWindowDays,
      clinicNow.dateStr,
    );
    const firstOpenDay = windowDays.find(
      (d) =>
        doctor.availableDays.includes(d.dayOfWeek) &&
        !timeOffSet.has(d.dateStr) &&
        allDoctorSlots.some(
          (slot) => !isSlotInPast(d.dateStr, slot, clinicNow),
        ),
    );
    if (firstOpenDay) {
      selectedDate = firstOpenDay.dateStr;
    }
  }

  const bookedSlots = await getLiveBookedSlots(doctor.id, selectedDate);
  const isAr = locale === "ar";
  const docName = isAr ? doctor.nameAr : doctor.nameEn;
  const spec = isAr ? doctor.specialtyAr : doctor.specialtyEn;
  const currency = {
    symbolAr: settings.currencySymbolAr,
    symbolEn: settings.currencySymbolEn,
  };

  return (
    <div className="grid items-start gap-7 lg:grid-cols-[0.38fr_0.62fr]">
      {/* Doctor Summary Card */}
      <Card className="rounded-2xl border-border bg-white p-6 lg:sticky lg:top-24">
        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-border bg-slate-100">
            <Image
              src={
                doctor.avatarUrl ||
                "/images/doctor_dental_female_1795703716458.jpg"
              }
              alt={docName}
              fill
              sizes="80px"
              className="object-cover"
            />
          </div>
          <div>
            <Badge
              variant="outline"
              className="border-teal-200 bg-teal-50 text-[11px] font-semibold text-teal-800"
            >
              {spec}
            </Badge>
            <h1 className="mt-1.5 text-xl font-bold text-foreground">
              {docName}
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {isAr ? doctor.bioAr : doctor.bioEn}
        </p>

        <div className="mt-5 space-y-2.5 border-t border-border pt-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">
              {isAr ? "سعر الكشف الجديد" : "New Visit Fee"}
            </span>
            <span className="font-mono-tabular font-bold text-foreground">
              {formatFee(doctor.consultationFee, currency, locale)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">
              {isAr ? "سعر المراجعة" : "Follow-Up Fee"}
            </span>
            <span className="font-mono-tabular font-bold text-primary">
              {formatFee(doctor.followUpFee, currency, locale)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" />
              {isAr ? "أوقات العمل" : "Clinic Hours"}
            </span>
            <span className="font-mono-tabular font-semibold text-foreground">
              {formatTimeSlot(doctor.workStartTime, locale)} –{" "}
              {formatTimeSlot(doctor.workEndTime, locale)}
            </span>
          </div>
          <div className="pt-1">
            <p className="mb-1.5 inline-flex items-center gap-1 text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              {isAr ? "أيام العمل:" : "Working Days:"}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {doctor.availableDays.map((dayIdx) => (
                <span
                  key={dayIdx}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  {WEEKDAY_LABELS[locale][dayIdx]}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Interactive Scheduler */}
      <BookingScheduler
        doctor={doctor}
        settings={settings}
        selectedDate={selectedDate}
        bookedSlots={bookedSlots}
        clinicNow={clinicNow}
      />
    </div>
  );
}

export default async function BookDoctorPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; doctorId: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  // Read ONLY static root param via next/root-params without awaiting dynamic `[doctorId]`!
  const rawLocale = await getRootLocale();
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  const locale: AppLocale = rawLocale;
  const isAr = locale === "ar";
  const settings = await getClinicSettings();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ClinicNavbar
        clinicNameAr={settings.nameAr}
        clinicNameEn={settings.nameEn}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" />
          <span>{isAr ? "العودة لدليل الأطباء" : "Back to Specialists"}</span>
        </Link>

        <Suspense
          fallback={
            <div className="grid gap-7 lg:grid-cols-[0.38fr_0.62fr]">
              <Skeleton className="h-80 rounded-2xl" />
              <div className="space-y-6">
                <Skeleton className="h-40 rounded-2xl" />
                <Skeleton className="h-56 rounded-2xl" />
              </div>
            </div>
          }
        >
          <BookingContent
            locale={locale}
            params={params}
            searchParams={searchParams}
          />
        </Suspense>
      </main>

      <ClinicFooter settings={settings} locale={locale} />
    </div>
  );
}
