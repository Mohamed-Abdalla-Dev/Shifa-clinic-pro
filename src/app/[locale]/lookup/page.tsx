import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getClinicSettings } from "@/data/clinic";
import { ClinicNavbar } from "@/components/clinic/ClinicNavbar";
import { ClinicFooter } from "@/components/clinic/ClinicFooter";
import { LookupBookingClient } from "@/components/clinic/LookupBookingClient";
import { Skeleton } from "@/components/ui/skeleton";

async function LookupWrapper({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const [sp, settings] = await Promise.all([searchParams, getClinicSettings()]);

  return (
    <LookupBookingClient
      initialRef={sp.ref ?? ""}
      currency={{
        symbolAr: settings.currencySymbolAr,
        symbolEn: settings.currencySymbolEn,
      }}
    />
  );
}

export default async function LookupPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  const settings = await getClinicSettings();
  const isAr = locale === "ar";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ClinicNavbar
        clinicNameAr={settings.nameAr}
        clinicNameEn={settings.nameEn}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">
            {isAr ? "متابعة وإدارة الموعد" : "APPOINTMENT LOOKUP"}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-foreground">
            {isAr ? "استعلم عن تذكرة حجزك" : "Track or Manage Your Booking"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isAr
              ? "تابع حالة الموعد، حمّل التذكرة أو ملف التقويم، أو عدّل موعدك بسهولة."
              : "View live visit status, download your QR ticket, or reschedule online."}
          </p>
        </div>

        <Suspense
          fallback={
            <Skeleton className="mx-auto h-64 max-w-2xl rounded-2xl" />
          }
        >
          <LookupWrapper searchParams={searchParams} />
        </Suspense>
      </main>

      <ClinicFooter settings={settings} locale={locale} />
    </div>
  );
}
