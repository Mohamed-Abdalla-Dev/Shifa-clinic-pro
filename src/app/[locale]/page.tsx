import { Suspense } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  Clock3,
  ShieldCheck,
} from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { getActiveDoctors, getClinicSettings } from "@/data/clinic";
import { ClinicNavbar } from "@/components/clinic/ClinicNavbar";
import { ClinicFooter } from "@/components/clinic/ClinicFooter";
import { DoctorsFilterBar } from "@/components/clinic/DoctorsFilterBar";
import { DoctorCard } from "@/components/clinic/DoctorCard";
import { Skeleton } from "@/components/ui/skeleton";

async function DoctorsDirectorySection({
  locale,
  searchParams,
}: {
  locale: AppLocale;
  searchParams: Promise<{ q?: string; specialty?: string }>;
}) {
  const [sp, allDoctors, settings] = await Promise.all([
    searchParams,
    getActiveDoctors(),
    getClinicSettings(),
  ]);

  const filteredDoctors = await getActiveDoctors({
    query: sp.q,
    specialty: sp.specialty,
  });

  const specMap = new Map<string, { ar: string; en: string }>();
  for (const doc of allDoctors) {
    if (!specMap.has(doc.specialtyEn)) {
      specMap.set(doc.specialtyEn, {
        ar: doc.specialtyAr,
        en: doc.specialtyEn,
      });
    }
  }
  const specialties = Array.from(specMap.values());
  const isAr = locale === "ar";

  return (
    <div className="space-y-6">
      <DoctorsFilterBar
        specialties={specialties}
        activeSpecialty={sp.specialty}
        initialQuery={sp.q ?? ""}
      />

      {filteredDoctors.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-6 py-14 text-center">
          <p className="text-base font-semibold text-slate-700">
            {isAr
              ? "لم نعثر على أطباء مطابقين لبحثك"
              : "No matching specialists found"}
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            {isAr
              ? "جرّب تعديل كلمة البحث أو اختيار جميع التخصصات."
              : "Try adjusting your search keywords or selecting all specialties."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredDoctors.map((doctor) => (
            <DoctorCard
              key={doctor.id}
              doctor={doctor}
              settings={settings}
              locale={locale}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default async function ClinicHomePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; specialty?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const settings = await getClinicSettings();
  const isAr = locale === "ar";
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <ClinicNavbar
        clinicNameAr={settings.nameAr}
        clinicNameEn={settings.nameEn}
      />

      <main className="flex-1">
        {/* Clean Airy Clinical Hero (inspired by Shifa v1 + refined proportions) */}
        <section className="border-b border-slate-200 bg-slate-50/50">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
              <div className="flex flex-col justify-center lg:col-span-7">
                <p className="text-xs font-semibold text-teal-700">
                  {isAr
                    ? "رعاية طبية موثوقة · حجز فوري مؤكد"
                    : "Trusted Clinical Care · Instant Confirmed Booking"}
                </p>

                <h1
                  className="mt-3 max-w-2xl text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-5xl"
                  style={{ textWrap: "balance" }}
                >
                  {isAr
                    ? "احجز موعدك الطبي في أقل من 30 ثانية"
                    : "Book Your Medical Visit in Under 30 Seconds"}
                </h1>

                <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                  {isAr
                    ? "تصفح نخبة الاستشاريين والأخصائيين، اختر الموعد المناسب مباشرة من جدول الطبيب الحقيقي، واحصل على تذكرتك الرقمية فوراً دون انتظار."
                    : "Browse trusted specialists, pick a live time slot directly from their custom schedule, and get your instant digital QR ticket with zero wait."}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="#doctors"
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-teal-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
                  >
                    <span>
                      {isAr ? "اختر طبيبك الآن" : "Choose Your Doctor"}
                    </span>
                    <ArrowIcon className="h-4 w-4" />
                  </a>
                  <Link
                    href="/lookup"
                    className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    {isAr ? "استعلام عن حجز سابق" : "Track Existing Booking"}
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="h-64 overflow-hidden rounded-xl border border-slate-200 bg-teal-50 sm:h-80 lg:h-full">
                  <Image
                    src="/images/hero_clinic_lobby_1795703715863.jpg"
                    alt={isAr ? settings.nameAr : settings.nameEn}
                    width={1200}
                    height={800}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Clean 3-Column Clinical Proof Strip */}
            <div className="mt-10 grid grid-cols-1 gap-4 border-t border-slate-200 pt-8 sm:grid-cols-3">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 shrink-0 text-teal-600" />
                <p className="text-sm font-medium text-slate-700">
                  {isAr ? "تخصصات طبية دقيقة" : "Verified Medical Specialists"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <CalendarCheck2 className="h-5 w-5 shrink-0 text-teal-600" />
                <p className="text-sm font-medium text-slate-700">
                  {isAr
                    ? "تأكيد فوري برقم مرجعي و QR"
                    : "Instant Reference & QR Ticket"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Clock3 className="h-5 w-5 shrink-0 text-teal-600" />
                <p className="text-sm font-medium text-slate-700">
                  {isAr ? "أقل من 30 ثانية للحجز" : "Under 30 Seconds to Book"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Doctors Directory */}
        <section
          id="doctors"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16"
        >
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-slate-900">
              {isAr ? "نخبة الأطباء والاستشاريين" : "Our Medical Specialists"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {isAr
                ? "اختر التخصص أو ابحث باسم الطبيب لحجز موعدك مباشرة."
                : "Filter by specialty or search by name to book directly."}
            </p>
          </div>

          <Suspense
            fallback={
              <div className="space-y-6">
                <Skeleton className="h-28 w-full rounded-xl" />
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  <Skeleton className="h-64 rounded-xl" />
                  <Skeleton className="h-64 rounded-xl" />
                  <Skeleton className="h-64 rounded-xl" />
                </div>
              </div>
            }
          >
            <DoctorsDirectorySection
              locale={locale}
              searchParams={searchParams}
            />
          </Suspense>
        </section>
      </main>

      <ClinicFooter settings={settings} locale={locale} />
    </div>
  );
}
