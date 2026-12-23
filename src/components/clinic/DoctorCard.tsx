import Image from "next/image";
import { ArrowRight, CalendarCheck, Clock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { ClinicSettings } from "@/db/schema";
import type { PublicDoctor } from "@/data/clinic";
import { formatFee } from "@/lib/format";
import { formatTimeSlot } from "@/lib/slots";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function DoctorCard({
  doctor,
  settings,
  locale,
}: {
  doctor: PublicDoctor;
  settings: ClinicSettings;
  locale: AppLocale;
}) {
  const isAr = locale === "ar";
  const name = isAr ? doctor.nameAr : doctor.nameEn;
  const specialty = isAr ? doctor.specialtyAr : doctor.specialtyEn;
  const bio = isAr ? doctor.bioAr : doctor.bioEn;
  const currency = {
    symbolAr: settings.currencySymbolAr,
    symbolEn: settings.currencySymbolEn,
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
      <div className="flex items-start gap-4 p-5">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-border bg-slate-100">
          <Image
            src={doctor.avatarUrl || "/images/doctor_dental_female_1795703716458.jpg"}
            alt={name}
            fill
            sizes="80px"
            className="object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <Badge
            variant="outline"
            className="border-teal-200 bg-teal-50 text-[11px] font-semibold text-teal-800"
          >
            {specialty}
          </Badge>
          <h3 className="mt-1.5 truncate text-lg font-bold text-foreground transition group-hover:text-primary">
            {name}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-primary" />
              {isAr
                ? `${doctor.slotDurationMinutes} دقيقة / كشف`
                : `${doctor.slotDurationMinutes} min / visit`}
            </span>
          </div>
        </div>
      </div>

      <p className="line-clamp-2 px-5 text-sm leading-relaxed text-muted-foreground">
        {bio}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-border/70 bg-slate-50/70 px-5 py-3 text-xs">
        <div>
          <span className="text-muted-foreground">
            {isAr ? "سعر الكشف: " : "Consultation: "}
          </span>
          <span className="font-mono-tabular font-bold text-foreground">
            {formatFee(doctor.consultationFee, currency, locale)}
          </span>
          {doctor.followUpFee > 0 && (
            <span className="ms-2 text-[11px] text-muted-foreground">
              ({isAr ? "مراجعة" : "Follow-up"}:{" "}
              {formatFee(doctor.followUpFee, currency, locale)})
            </span>
          )}
        </div>
        <span className="font-mono-tabular text-[11px] font-medium text-teal-700">
          {formatTimeSlot(doctor.workStartTime, locale)} –{" "}
          {formatTimeSlot(doctor.workEndTime, locale)}
        </span>
      </div>

      <div className="mt-auto p-5">
        <Link href={`/book/${doctor.slug}`} className="block">
          <Button className="h-10 w-full rounded-xl font-semibold">
            <CalendarCheck className="h-4 w-4" />
            <span>{isAr ? "احجز موعدك الآن" : "Book Appointment"}</span>
            <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
          </Button>
        </Link>
      </div>
    </article>
  );
}
