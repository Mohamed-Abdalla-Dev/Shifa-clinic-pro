"use client";

import { Suspense, useState } from "react";
import { useLocale } from "next-intl";
import { Globe, Menu, Stethoscope, X } from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

interface ClinicNavbarProps {
  clinicNameAr: string;
  clinicNameEn: string;
}

/**
 * Isolated inside <Suspense> so Next.js 16 PPR can prerender dynamic pages cleanly
 * while keeping active link underlines and instant locale switching.
 */
function NavLinksAndSwitcher({
  mobileOpen,
  setMobileOpen,
}: {
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
}) {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const isAr = locale === "ar";
  const nextLocale: AppLocale = isAr ? "en" : "ar";

  const navItems = [
    { href: "/", label: isAr ? "الرئيسية" : "Home" },
    { href: "/#doctors", label: isAr ? "حجز موعد" : "Book Visit" },
    { href: "/lookup", label: isAr ? "استعلام عن حجز" : "Track Booking" },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.startsWith("/#")) return false;
    return pathname.startsWith(href);
  };

  return (
    <>
      <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`shrink-0 whitespace-nowrap py-1 transition-colors hover:text-teal-700 ${
              isActive(item.href)
                ? "text-teal-700 underline decoration-2 underline-offset-8"
                : "text-slate-600"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            router.replace(pathname, { locale: nextLocale });
          }}
          aria-label={isAr ? "Switch to English" : "التبديل إلى العربية"}
          className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-700"
        >
          <Globe className="h-3.5 w-3.5 text-teal-600" />
          <span>{isAr ? "EN" : "عربي"}</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle Menu"
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
        >
          {mobileOpen ? (
            <X className="h-4 w-4" />
          ) : (
            <Menu className="h-4 w-4" />
          )}
        </button>
      </div>
    </>
  );
}

export function ClinicNavbar({
  clinicNameAr,
  clinicNameEn,
}: ClinicNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";

  const mobileLinks = [
    { href: "/", label: isAr ? "الرئيسية" : "Home" },
    { href: "/#doctors", label: isAr ? "حجز موعد" : "Book Visit" },
    { href: "/lookup", label: isAr ? "استعلام عن حجز" : "Track Booking" },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 backdrop-blur-sm no-print">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Clean Single-Line Brand Wordmark */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-lg font-bold tracking-tight text-slate-900"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
            <Stethoscope className="h-4 w-4" />
          </span>
          <span>{isAr ? clinicNameAr : clinicNameEn}</span>
        </Link>

        <Suspense
          fallback={
            <div className="flex items-center gap-3">
              <span className="inline-block h-9 w-16 rounded-lg border border-slate-200 bg-slate-50" />
            </div>
          }
        >
          <NavLinksAndSwitcher
            mobileOpen={mobileOpen}
            setMobileOpen={setMobileOpen}
          />
        </Suspense>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1">
            {mobileLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-teal-50 hover:text-teal-800"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
