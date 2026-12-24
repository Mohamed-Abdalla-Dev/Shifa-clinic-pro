"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useLocale } from "next-intl";
import { Loader2, Search, X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface DoctorsFilterBarProps {
  specialties: { ar: string; en: string }[];
  activeSpecialty?: string;
  initialQuery?: string;
}

export function DoctorsFilterBar({
  specialties,
  activeSpecialty,
  initialQuery = "",
}: DoctorsFilterBarProps) {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const isAr = locale === "ar";

  const [query, setQuery] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();
  const [optimisticSpecialty, setOptimisticSpecialty] = useOptimistic(
    activeSpecialty ?? "",
  );

  const pushFilters = (next: { q?: string; specialty?: string }) => {
    const params = new URLSearchParams();
    if (next.q && next.q.trim()) params.set("q", next.q.trim());
    if (next.specialty && next.specialty !== "all") {
      params.set("specialty", next.specialty);
    }
    const qs = params.toString();
    const target = qs ? `/?${qs}` : "/";

    // IMPORTANT: `{ scroll: false }` prevents Next.js from jumping to y=0!
    // Wrapping in `startTransition` keeps the current doctors mounted cleanly with ZERO flicker.
    startTransition(() => {
      setOptimisticSpecialty(next.specialty ?? "");
      router.replace(target, { scroll: false });
    });
  };

  // React 19 native form action — ZERO onSubmit / e.preventDefault()!
  const searchAction = (formData: FormData) => {
    const q = String(formData.get("q") ?? query);
    pushFilters({ q, specialty: optimisticSpecialty || undefined });
  };

  const hasFilters = Boolean(initialQuery || optimisticSpecialty);

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-white p-4 shadow-xs sm:p-5">
      <form action={searchAction} className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? "ابحث باسم الطبيب أو التخصص (أسنان، جلدية، أطفال...)"
                : "Search by doctor name or specialty (Dentistry, Pediatrics...)"
            }
            className="h-10 rounded-xl ps-10"
          />
        </div>
        <Button
          type="submit"
          disabled={isPending}
          className="h-10 rounded-xl px-6"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span>{isAr ? "بحث" : "Search"}</span>
          )}
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => pushFilters({ q: query, specialty: undefined })}
          className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            !optimisticSpecialty
              ? "bg-primary text-white shadow-xs"
              : "border border-border bg-slate-50 text-slate-600 hover:border-primary/50 hover:text-primary"
          }`}
        >
          {isAr ? "جميع التخصصات" : "All Specialties"}
        </button>

        {specialties.map((spec) => {
          const label = isAr ? spec.ar : spec.en;
          const isSelected =
            optimisticSpecialty === spec.ar || optimisticSpecialty === spec.en;

          return (
            <button
              key={spec.en}
              type="button"
              onClick={() => pushFilters({ q: query, specialty: spec.en })}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                isSelected
                  ? "bg-primary text-white shadow-xs"
                  : "border border-border bg-slate-50 text-slate-600 hover:border-primary/50 hover:text-primary"
              }`}
            >
              {label}
            </button>
          );
        })}

        {isPending && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{isAr ? "جاري التصفية..." : "Filtering..."}</span>
          </span>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              pushFilters({ q: undefined, specialty: undefined });
            }}
            className="ms-auto inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive"
          >
            <X className="h-3.5 w-3.5" />
            <span>{isAr ? "مسح الفلاتر" : "Reset"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
