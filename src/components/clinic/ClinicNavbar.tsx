"use client";

import { Suspense, useState } from "react";
import { useLocale } from "next-intl";
import { Globe, Menu, Search, ShieldCheck, Stethoscope, X } from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

interface ClinicNavbarProps {
  clinicNameAr: string;
  clinicNameEn: string;
}

/**
 * Isolated inside <Suspense> so Next.js 16 PPR can prerender dynamic `[slug]` / `[bookingRef]` pages cleanly.
 */
function LocaleSwitcherButton({ onSwitch }: { onSwitch?: () => void }) {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const isAr = locale === "ar";
  const nextLocale: AppLocale = isAr ? "en" : "ar";

  const handleSwitch = () => {
    onSwitch?.();
    router.replace(pathname, { locale: nextLocale });
  };

  return (
    <button
      type="button"
      onClick={handleSwitch}
      aria-label={isAr ? "Switch to English" : "التبديل إلى العربية"}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/50 hover:text-primary"
    >
      <Globe className="h-3.5 w-3.5 text-primary" />
      <span>{isAr ? "EN" : "عربي"}</span>
    </button>
  );
}

export function ClinicNavbar({
  clinicNameAr,
  clinicNameEn,
}: ClinicNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";

  const navLinks = [
    { href: "/", label: isAr ? "دليل الأطباء" : "Our Specialists" },
    { href: "/lookup", label: isAr ? "متابعة حجزك" : "Track Booking" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-white/90 backdrop-blur-md no-print">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-base font-bold text-foreground">
              {isAr ? clinicNameAr : clinicNameEn}
            </p>
            <p className="text-[11px] font-medium text-muted-foreground">
              {isAr ? "نظام حجز المواعيد الذكي" : "Smart Clinical Booking"}
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-slate-700 transition hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Suspense
            fallback={
              <span className="inline-block h-8 w-14 rounded-xl border border-border bg-slate-50" />
            }
          >
            <LocaleSwitcherButton onSwitch={() => setMobileOpen(false)} />
          </Suspense>

          <Link
            href="/lookup"
            aria-label={isAr ? "متابعة الحجز" : "Track booking"}
            className="hidden h-9 items-center gap-1.5 rounded-xl border border-border bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:border-primary/50 hover:text-primary sm:inline-flex"
          >
            <Search className="h-3.5 w-3.5" />
            <span>{isAr ? "تذكرتي" : "My Ticket"}</span>
          </Link>

          <Link
            href="/admin"
            prefetch={false}
            className="hidden h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800 sm:inline-flex"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-teal-400" />
            <span>{isAr ? "بوابة الاستقبال" : "Reception"}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle menu"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border text-foreground md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1.5">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-slate-50"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/admin"
              prefetch={false}
              onClick={() => setMobileOpen(false)}
              className="mt-1 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2.5 text-sm font-semibold text-white"
            >
              <ShieldCheck className="h-4 w-4 text-teal-400" />
              <span>{isAr ? "بوابة الاستقبال والإدارة" : "Reception Console"}</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
