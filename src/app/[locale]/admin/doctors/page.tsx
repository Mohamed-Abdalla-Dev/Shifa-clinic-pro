import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getAdminDoctors } from "@/data/admin";
import { getClinicSettings } from "@/data/clinic";
import { DoctorsManager } from "@/components/admin/DoctorsManager";
import { Skeleton } from "@/components/ui/skeleton";

async function DoctorsContent() {
  const [doctors, settings] = await Promise.all([
    getAdminDoctors(),
    getClinicSettings(),
  ]);

  return <DoctorsManager initialDoctors={doctors} settings={settings} />;
}

export default async function AdminDoctorsPage({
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
      <DoctorsContent />
    </Suspense>
  );
}
