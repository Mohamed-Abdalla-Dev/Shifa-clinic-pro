"use client";

import { useActionState, useState } from "react";
import { useLocale } from "next-intl";
import {
  CalendarClock,
  Globe,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Settings,
  Stethoscope,
  UserRoundCheck,
  Users,
  X,
  ExternalLink,
} from "lucide-react";
import { logoutAction, type LogoutActionState } from "@/actions/auth";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

interface AdminSidebarProps {
  staffName: string;
  staffEmail: string;
  staffRole: string;
  clinicNameAr: string;
  clinicNameEn: string;
}

export function AdminSidebar({
  staffName,
  staffEmail,
  staffRole,
  clinicNameAr,
  clinicNameEn,
}: AdminSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const isAr = locale === "ar";
  const nextLocale: AppLocale = isAr ? "en" : "ar";

  const navItems = [
    {
      href: "/admin",
      label: isAr ? "نظرة عامة والتحليلات" : "Overview & Analytics",
      icon: LayoutDashboard,
      exact: true,
    },
    {
      href: "/admin/appointments",
      label: isAr ? "الاستقبال وطابور المواعيد" : "Reception & Queue",
      icon: CalendarClock,
    },
    {
      href: "/admin/doctors",
      label: isAr ? "الأطباء والدوام والإجازات" : "Doctors & Schedules",
      icon: UserRoundCheck,
    },
    {
      href: "/admin/patients",
      label: isAr ? "سجل المرضى" : "Patients Directory",
      icon: Users,
    },
    {
      href: "/admin/settings",
      label: isAr ? "إعدادات العيادة" : "Clinic Settings",
      icon: Settings,
    },
  ];

  const [, logoutFormAction, isLoggingOut] = useActionState(
    async (): Promise<LogoutActionState> => {
      const res = await logoutAction();
      if (res.ok) {
        window.location.assign(`/${locale}/login`);
      }
      return res;
    },
    {},
  );

  const renderNav = () => (
    <div className="flex h-full flex-col bg-[#0F172A] text-slate-200">
      {/* Clinic Brand Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <Link
          href="/admin"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
            <Stethoscope className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-bold text-white">
              {isAr ? clinicNameAr : clinicNameEn}
            </p>
            <p className="text-[11px] font-medium text-teal-400">
              {isAr ? "لوحة إدارة العيادة" : "CLINIC CONSOLE"}
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-teal-600/20 text-white ring-1 ring-teal-400/30"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon
                className={`h-4 w-4 ${isActive ? "text-teal-400" : "text-slate-400"}`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Utilities + Account Footer */}
      <div className="space-y-2 border-t border-white/10 p-3">
        <div className="flex gap-2">
          <Link
            href="/"
            prefetch={false}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5 text-teal-400" />
            <span>{isAr ? "بوابة المرضى" : "Patient Site"}</span>
          </Link>
          <button
            type="button"
            onClick={() => router.replace(pathname, { locale: nextLocale })}
            className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
          >
            <Globe className="h-3.5 w-3.5 text-teal-400" />
            <span>{isAr ? "EN" : "عربي"}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">
              {staffName}{" "}
              <span className="text-[10px] text-teal-400">
                (
                {staffRole === "admin"
                  ? isAr
                    ? "مدير"
                    : "Admin"
                  : isAr
                    ? "استقبال"
                    : "Staff"}
                )
              </span>
            </p>
            <p className="truncate text-[11px] text-slate-400">
              <span dir="ltr" className="inline-block">
                {staffEmail}
              </span>
            </p>
          </div>
          <form action={logoutFormAction}>
            <button
              type="submit"
              disabled={isLoggingOut}
              aria-label={isAr ? "تسجيل الخروج" : "Sign out"}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-rose-400 disabled:opacity-50"
            >
              {isLoggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-[#0F172A] px-4 py-3 text-white lg:hidden">
        <span className="flex items-center gap-2 text-sm font-bold">
          <Stethoscope className="h-4 w-4 text-teal-400" />
          <span>{isAr ? clinicNameAr : clinicNameEn}</span>
        </span>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shadow-2xl">{renderNav()}</div>
          <button
            type="button"
            aria-label="Close backdrop"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-black/50 backdrop-blur-xs"
          />
        </div>
      )}

      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderNav()}
      </aside>
    </>
  );
}
