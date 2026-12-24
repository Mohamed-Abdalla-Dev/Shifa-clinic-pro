import { Clock, MapPin, Phone, Stethoscope } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { ClinicSettings } from "@/db/schema";

export function ClinicFooter({
  settings,
  locale,
}: {
  settings: ClinicSettings;
  locale: AppLocale;
}) {
  const isAr = locale === "ar";

  return (
    <footer className="mt-auto border-t border-border bg-white no-print">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
                <Stethoscope className="h-4 w-4" />
              </div>
              <span className="text-lg font-bold text-foreground">
                {isAr ? settings.nameAr : settings.nameEn}
              </span>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              {isAr ? settings.taglineAr : settings.taglineEn}
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
              {isAr ? "روابط سريعة" : "Quick Links"}
            </h3>
            <ul className="space-y-2 text-muted-foreground">
              <li>
                <Link href="/" className="hover:text-primary">
                  {isAr ? "حجز موعد جديد" : "Book Appointment"}
                </Link>
              </li>
              <li>
                <Link href="/lookup" className="hover:text-primary">
                  {isAr ? "متابعة أو إلغاء حجز" : "Track or Manage Booking"}
                </Link>
              </li>
              <li>
                {/* Full document navigation hits proxy.ts BEFORE any admin UI renders — zero flicker! */}
                <a
                  href={`/${locale}/admin`}
                  className="font-semibold text-primary hover:underline"
                >
                  {isAr
                    ? "بوابة الاستقبال والإدارة"
                    : "Staff Reception Console"}
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
              {isAr ? "معلومات التواصل" : "Clinic Contact"}
            </h3>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{isAr ? settings.addressAr : settings.addressEn}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span dir="ltr" className="inline-block font-mono-tabular">
                  {settings.phone}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  {isAr ? settings.workingHoursAr : settings.workingHoursEn}
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row">
          <p>
            &copy; 2026 {isAr ? settings.nameAr : settings.nameEn} —{" "}
            {isAr ? "جميع الحقوق محفوظة." : "All rights reserved."}
          </p>
          <p>
            {isAr
              ? "مبني بـ Next.js 16 و React 19 و Drizzle ORM"
              : "Built with Next.js 16, React 19 & Drizzle ORM"}
          </p>
        </div>
      </div>
    </footer>
  );
}
