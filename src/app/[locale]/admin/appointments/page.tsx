import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getAdminAppointments, getAdminDoctors } from "@/data/admin";
import { getClinicSettings } from "@/data/clinic";
import { getClinicNow } from "@/lib/slots";
import { AppointmentsManager } from "@/components/admin/AppointmentsManager";
import { Skeleton } from "@/components/ui/skeleton";

async function AppointmentsContent() {
  const todayStr = getClinicNow().dateStr;
  const [appointments, doctors, settings] = await Promise.all([
    getAdminAppointments({ date: "all" }),
    getAdminDoctors(),
    getClinicSettings(),
  ]);

  return (
    <AppointmentsManager
      initialAppointments={appointments}
      doctors={doctors}
      settings={settings}
      todayStr={todayStr}
    />
  );
}

export default async function AdminAppointmentsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      }
    >
      <AppointmentsContent />
    </Suspense>
  );
}
