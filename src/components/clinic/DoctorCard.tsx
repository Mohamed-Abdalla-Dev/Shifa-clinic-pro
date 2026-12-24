import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { ClinicSettings } from "@/db/schema";
import type { PublicDoctor } from "@/data/clinic";
import { formatFee } from "@/lib/format";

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
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const currency = {
    symbolAr: settings.currencySymbolAr,
    symbolEn: settings.currencySymbolEn,
  };

  return (
    <article className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors duration-150 hover:border-teal-300">
      <div>
        <div className="flex items-start gap-4">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            <Image
              src={
                doctor.avatarUrl ||
                "/images/doctor_dental_female_1795703716458.jpg"
              }
              alt={name}
              fill
              sizes="80px"
              className="object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-teal-700">{specialty}</p>
            <h3 className="mt-1 truncate text-lg font-bold text-slate-900">
              {name}
            </h3>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {isAr ? "رسوم الكشف" : "Consultation"} ·{" "}
              {formatFee(doctor.consultationFee, currency, locale)} ·{" "}
              {doctor.slotDurationMinutes} {isAr ? "د" : "min"}
            </p>
          </div>
        </div>

        <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-slate-600">
          {bio}
        </p>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <div className="text-sm font-bold text-slate-900 tabular-nums">
          {doctor.consultationFee}{" "}
          <span className="text-xs font-medium text-slate-500">
            {isAr ? settings.currencySymbolAr : settings.currencySymbolEn}
          </span>
        </div>

        <Link
          href={`/book/${doctor.slug}`}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-teal-600 px-4 text-sm font-medium text-white transition-colors hover:bg-teal-700"
        >
          <span>{isAr ? "اختر الموعد" : "Select Time"}</span>
          <ArrowIcon className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}
