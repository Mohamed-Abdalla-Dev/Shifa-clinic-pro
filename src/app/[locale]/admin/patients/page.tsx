import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getAdminPatients } from "@/data/admin";
import { getClinicSettings } from "@/data/clinic";
import { PatientsManager } from "@/components/admin/PatientsManager";
import { Skeleton } from "@/components/ui/skeleton";

async function PatientsContent() {
  const [patients, settings] = await Promise.all([
    getAdminPatients(),
    getClinicSettings(),
  ]);

  return <PatientsManager initialPatients={patients} settings={settings} />;
}

export default async function AdminPatientsPage({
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
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      }
    >
      <PatientsContent />
    </Suspense>
  );
}
