import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getClinicSettings } from "@/data/clinic";
import { ClinicSettingsForm } from "@/components/admin/ClinicSettingsForm";
import { Skeleton } from "@/components/ui/skeleton";

async function SettingsContent() {
  const settings = await getClinicSettings();
  return <ClinicSettingsForm initialSettings={settings} />;
}

export default async function AdminSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  const isAr = locale === "ar";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">
          {isAr ? "إعدادات العيادة" : "Clinic Settings"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isAr
            ? "تحكّم باسم العيادة، العنوان، رقم واتساب التذكيرات، العملة، وقواعد الحجز والإلغاء الذاتي"
            : "Configure clinic identity, address, WhatsApp number, currency, and booking cutoff rules"}
        </p>
      </div>

      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        }
      >
        <SettingsContent />
      </Suspense>
    </div>
  );
}
