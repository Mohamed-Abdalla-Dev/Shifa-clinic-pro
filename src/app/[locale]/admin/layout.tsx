import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { Loader2 } from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { redirect } from "@/i18n/navigation";
import { getServerSession } from "@/lib/auth-guard";
import { getClinicSettings } from "@/data/clinic";
import { AdminSidebar } from "@/components/admin/AdminSidebar";

async function AdminProtectedShell({
  locale,
  children,
}: {
  locale: AppLocale;
  children: React.ReactNode;
}) {
  const [session, settings] = await Promise.all([
    getServerSession(),
    getClinicSettings(),
  ]);

  const role = session?.user.role;
  if (!session || (role !== "admin" && role !== "staff")) {
    redirect({ href: "/login?redirect=/admin", locale });
  }

  const user = session!.user;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] lg:flex-row">
      <AdminSidebar
        staffName={user.name}
        staffEmail={user.email}
        staffRole={user.role ?? "staff"}
        clinicNameAr={settings.nameAr}
        clinicNameEn={settings.nameEn}
      />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}

/**
 * Neutral auth-check fallback: NEVER paints the dark admin sidebar before
 * `getServerSession()` confirms the user is authenticated (prevents flash on redirect!).
 */
function AdminAuthFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
    </div>
  );
}

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  return (
    <Suspense fallback={<AdminAuthFallback />}>
      <AdminProtectedShell locale={locale}>{children}</AdminProtectedShell>
    </Suspense>
  );
}
