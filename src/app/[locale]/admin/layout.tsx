import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type AppLocale } from "@/i18n/routing";
import { redirect } from "@/i18n/navigation";
import { getServerSession } from "@/lib/auth-guard";
import { getClinicSettings } from "@/data/clinic";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { Skeleton } from "@/components/ui/skeleton";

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

function AdminSkeleton() {
  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      <div className="hidden w-64 shrink-0 bg-[#0F172A] lg:block" />
      <div className="flex-1 space-y-6 p-6 lg:p-8">
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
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
    <Suspense fallback={<AdminSkeleton />}>
      <AdminProtectedShell locale={locale}>{children}</AdminProtectedShell>
    </Suspense>
  );
}
