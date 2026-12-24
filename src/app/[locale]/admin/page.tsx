import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  Activity,
  CalendarClock,
  DollarSign,
  Plus,
  UserCheck,
  UserX,
} from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { getClinicOverviewStats } from "@/data/admin";
import { getClinicSettings } from "@/data/clinic";
import {
  APPOINTMENT_STATUS_META,
  formatFee,
  PAYMENT_STATUS_META,
} from "@/lib/format";
import { formatTimeSlot } from "@/lib/slots";
import { ClinicAnalyticsChart } from "@/components/admin/ClinicAnalyticsChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

async function OverviewContent({ locale }: { locale: AppLocale }) {
  const [stats, settings] = await Promise.all([
    getClinicOverviewStats(),
    getClinicSettings(),
  ]);
  const isAr = locale === "ar";
  const currency = {
    symbolAr: settings.currencySymbolAr,
    symbolEn: settings.currencySymbolEn,
  };

  const kpis = [
    {
      label: isAr ? "مواعيد اليوم" : "Today's Visits",
      value: String(stats.todayTotal),
      sub: isAr
        ? `${stats.todayPending} بانتظار التأكيد`
        : `${stats.todayPending} pending confirmation`,
      icon: CalendarClock,
      accent: "bg-sky-50 text-sky-700",
    },
    {
      label: isAr ? "في طابور العيادة الآن" : "Waiting / In Room Now",
      value: String(stats.waitingInClinic),
      sub: isAr
        ? `${stats.activeDoctorsCount} أطباء نشطين`
        : `${stats.activeDoctorsCount} active doctors`,
      icon: UserCheck,
      accent: "bg-teal-50 text-teal-700",
    },
    {
      label: isAr ? "إيرادات الشهر (المدفوعة)" : "Monthly Paid Revenue",
      value: formatFee(stats.monthRevenue, currency, locale),
      sub: isAr
        ? `اليوم: ${formatFee(stats.todayRevenue, currency, locale)}`
        : `Today: ${formatFee(stats.todayRevenue, currency, locale)}`,
      icon: DollarSign,
      accent: "bg-emerald-50 text-emerald-700",
    },
    {
      label: isAr ? "نسبة عدم الحضور (30 يوم)" : "30-Day No-Show Rate",
      value: `${stats.noShowRate}%`,
      sub: isAr
        ? `إجمالي المرضى المسجلين: ${stats.totalPatientsCount}`
        : `${stats.totalPatientsCount} registered patients`,
      icon: UserX,
      accent: "bg-amber-50 text-amber-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card
              key={kpi.label}
              className="rounded-2xl border-slate-200 bg-white"
            >
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {kpi.label}
                  </p>
                  <p className="mt-2 font-mono-tabular text-2xl font-bold text-foreground">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {kpi.sub}
                  </p>
                </div>
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${kpi.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 7-Day Revenue Chart + Quick Summary */}
      <div className="grid gap-6 lg:grid-cols-[1.65fr_1fr]">
        <Card className="rounded-2xl border-slate-200 bg-white">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Activity className="h-4 w-4 text-primary" />
              <span>
                {isAr
                  ? "الإيرادات المدفوعة (آخر 7 أيام)"
                  : "Paid Clinic Revenue (Last 7 Days)"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ClinicAnalyticsChart
              data={stats.last7DaysChart}
              currencySymbol={
                isAr ? settings.currencySymbolAr : settings.currencySymbolEn
              }
            />
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold">
              {isAr ? "ملخص التشغيل اليومي" : "Daily Operations Snapshot"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
              <span className="text-muted-foreground">
                {isAr ? "تاريخ اليوم (العيادة)" : "Clinic Date"}
              </span>
              <span dir="ltr" className="font-mono-tabular font-semibold">
                {stats.today}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
              <span className="text-muted-foreground">
                {isAr ? "بانتظار التأكيد اليوم" : "Pending Today"}
              </span>
              <span className="font-mono-tabular font-bold text-amber-700">
                {stats.todayPending}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
              <span className="text-muted-foreground">
                {isAr ? "الأطباء النشطون" : "Active Specialists"}
              </span>
              <span className="font-mono-tabular font-bold text-primary">
                {stats.activeDoctorsCount}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
              <span className="text-muted-foreground">
                {isAr ? "إجمالي ملفات المرضى" : "Patient Records"}
              </span>
              <span className="font-mono-tabular font-bold text-foreground">
                {stats.totalPatientsCount}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Today's Schedule */}
      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base font-bold">
            {isAr ? "جدول مواعيد اليوم" : "Today's Reception Queue"}
          </CardTitle>
          <Link
            href="/admin/appointments"
            className="text-xs font-semibold text-primary hover:underline"
          >
            {isAr ? "فتح جدول الاستقبال الكامل" : "Open Full Queue"}
          </Link>
        </CardHeader>
        <CardContent>
          {stats.todaySchedule.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {isAr
                ? "لا توجد مواعيد مسجلة لليوم حتى الآن."
                : "No appointments scheduled for today yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{isAr ? "الرقم المرجعي" : "Ref"}</TableHead>
                    <TableHead>{isAr ? "الوقت" : "Time"}</TableHead>
                    <TableHead>{isAr ? "المريض" : "Patient"}</TableHead>
                    <TableHead>{isAr ? "الطبيب" : "Doctor"}</TableHead>
                    <TableHead>{isAr ? "الدفع" : "Payment"}</TableHead>
                    <TableHead className="text-end">
                      {isAr ? "الحالة" : "Status"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.todaySchedule.map((appt) => (
                    <TableRow key={appt.id}>
                      <TableCell className="font-mono-tabular text-xs font-bold text-primary">
                        <span dir="ltr" className="inline-block">
                          {appt.bookingRef}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono-tabular text-xs font-semibold">
                        {formatTimeSlot(appt.timeSlot, locale)}
                      </TableCell>
                      <TableCell className="font-medium">
                        {appt.patientName}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {isAr
                          ? appt.doctorNameArSnapshot
                          : appt.doctorNameEnSnapshot}
                      </TableCell>
                      <TableCell className="text-xs">
                        <span
                          className={`font-semibold ${PAYMENT_STATUS_META[appt.paymentStatus].className}`}
                        >
                          {PAYMENT_STATUS_META[appt.paymentStatus][locale]}
                        </span>{" "}
                        <span className="font-mono-tabular text-muted-foreground">
                          ({formatFee(appt.feeSnapshot, currency, locale)})
                        </span>
                      </TableCell>
                      <TableCell className="text-end">
                        <Badge
                          variant="outline"
                          className={
                            APPOINTMENT_STATUS_META[appt.status].badgeClass
                          }
                        >
                          {APPOINTMENT_STATUS_META[appt.status][locale]}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default async function AdminOverviewPage({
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">
            {isAr ? "نظرة عامة على العيادة" : "Clinic Overview"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAr
              ? "ملخص فوري لطابور اليوم والإيرادات ومعدل الالتزام بالمواعيد"
              : "Live metrics for today's queue, revenue, and attendance rate"}
          </p>
        </div>

        <Link href="/admin/appointments">
          <Button className="rounded-xl font-semibold">
            <Plus className="h-4 w-4" />
            <span>{isAr ? "حجز سريع / إدارة الطابور" : "Walk-in & Queue"}</span>
          </Button>
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-28 rounded-2xl" />
            </div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        }
      >
        <OverviewContent locale={locale} />
      </Suspense>
    </div>
  );
}
