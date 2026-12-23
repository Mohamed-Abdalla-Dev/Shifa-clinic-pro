import { Suspense } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  CalendarCheck2,
  Clock,
  MessageCircle,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { getActiveDoctors, getClinicSettings } from "@/data/clinic";
import { ClinicNavbar } from "@/components/clinic/ClinicNavbar";
import { ClinicFooter } from "@/components/clinic/ClinicFooter";
import { DoctorsFilterBar } from "@/components/clinic/DoctorsFilterBar";
import { DoctorCard } from "@/components/clinic/DoctorCard";
import { Button } from "@/components/ui/button";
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

  // Derive distinct active specialties dynamically from the DB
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
        <div className="rounded-2xl border border-border bg-white px-6 py-14 text-center">
          <p className="text-lg font-bold text-foreground">
            {isAr
              ? "لم نعثر على أطباء مطابقين لبحثك"
              : "No matching specialists found"}
          </p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {isAr
              ? "جرّب تعديل كلمة البحث أو اختيار جميع التخصصات."
              : "Try adjusting your search keywords or selecting all specialties."}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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

  const pillars = [
    {
      icon: CalendarCheck2,
      title: isAr ? "حجز فوري بدون تضارب" : "Zero Double-Booking",
      desc: isAr
        ? "تأمين فوري للموعد على مستوى قاعدة البيانات"
        : "Database-locked real-time time slots",
    },
    {
      icon: QrCode,
      title: isAr ? "تذكرة رقمية + QR" : "Digital QR Ticket",
      desc: isAr
        ? "تسجيل وصول سريع في الاستقبال مع حفظ للتقويم"
        : "Fast reception check-in + calendar invite",
    },
    {
      icon: MessageCircle,
      title: isAr ? "تذكير ذكي عبر واتساب" : "WhatsApp Reminders",
      desc: isAr
        ? "تأكيد وتنبيه فوري قبل موعدك بضغطة زر"
        : "Instant booking confirmations & alerts",
    },
    {
      icon: Clock,
      title: isAr ? "إلغاء وتعديل مرن" : "Flexible Self-Service",
      desc: isAr
        ? `تعديل أو إلغاء الموعد قبل ${settings.cancelCutoffHours} ساعات بسهولة`
        : `Reschedule or cancel up to ${settings.cancelCutoffHours}h prior`,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ClinicNavbar
        clinicNameAr={settings.nameAr}
        clinicNameEn={settings.nameEn}
      />

      <main className="flex-1">
        {/* Clean Enterprise Medical Hero */}
        <section className="border-b border-border bg-white">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8 lg:py-16">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-semibold text-teal-800">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                <span>
                  {isAr ? settings.workingHoursAr : settings.workingHoursEn}
                </span>
              </div>

              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl">
                {isAr ? settings.taglineAr : settings.taglineEn}
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
                {isAr
                  ? "اختر طبيبك، حدّد اليوم والساعة المناسبة حسب جدول الطبيب الحقيقي، واحصل على تذكرة QR فورية — بدون انتظار أو مكالمات متكررة."
                  : "Choose your specialist, pick a live slot from their custom schedule, and receive an instant QR ticket with zero waiting room friction."}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a href="#doctors">
                  <Button size="lg" className="h-11 rounded-xl px-7 font-semibold">
                    {isAr ? "تصفح الأطباء واحجز الآن" : "Browse Specialists"}
                  </Button>
                </a>
                <Link href="/lookup">
                  <Button
                    variant="outline"
                    size="lg"
                    className="h-11 rounded-xl px-6 font-semibold"
                  >
                    {isAr ? "متابعة أو تعديل حجز سابق" : "Track Existing Booking"}
                  </Button>
                </Link>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-3xl border border-border bg-slate-100 p-2.5 shadow-lg shadow-slate-900/[0.04]">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl">
                <Image
                  src="/images/hero_clinic_lobby_1795703715863.jpg"
                  alt={isAr ? settings.nameAr : settings.nameEn}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 540px"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Trust Pillars */}
        <section className="border-b border-border bg-slate-50/70">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-5 px-4 py-7 sm:px-6 lg:grid-cols-4 lg:px-8">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Doctors Directory */}
        <section
          id="doctors"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16"
        >
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              {isAr ? "الكادر الطبي المتخصص" : "MEDICAL SPECIALISTS"}
            </p>
            <h2 className="mt-1.5 text-2xl font-extrabold text-foreground sm:text-3xl">
              {isAr ? "اختر طبيبك واحجز موعدك" : "Choose Your Specialist"}
            </h2>
          </div>

          <Suspense
            fallback={
              <div className="space-y-6">
                <Skeleton className="h-28 w-full rounded-2xl" />
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <Skeleton className="h-72 rounded-2xl" />
                  <Skeleton className="h-72 rounded-2xl" />
                  <Skeleton className="h-72 rounded-2xl" />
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
