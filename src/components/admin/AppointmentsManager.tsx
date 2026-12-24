"use client";

import { useActionState, useState, useTransition } from "react";
import { useLocale } from "next-intl";
import {
  BellRing,
  CheckCircle2,
  CreditCard,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import type {
  AppointmentStatus,
  ClinicSettings,
  PaymentMethod,
  PaymentStatus,
  VisitType,
} from "@/db/schema";
import type { AdminAppointmentRow, AdminDoctorRow } from "@/data/admin";
import {
  createWalkInBookingAction,
  updateAppointmentPaymentAction,
  updateAppointmentStatusAction,
} from "@/actions/admin";
import {
  APPOINTMENT_STATUS_META,
  BOOKING_SOURCE_META,
  formatFee,
  PAYMENT_METHOD_META,
  PAYMENT_STATUS_META,
  VISIT_TYPE_META,
} from "@/lib/format";
import { formatTimeSlot, generateDoctorSlots } from "@/lib/slots";
import { buildReceptionWhatsAppUrl } from "@/lib/whatsapp";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const STATUS_LIST: AppointmentStatus[] = [
  "pending",
  "confirmed",
  "checked_in",
  "in_progress",
  "completed",
  "no_show",
  "cancelled",
];

export function AppointmentsManager({
  initialAppointments,
  doctors,
  settings,
  todayStr,
}: {
  initialAppointments: AdminAppointmentRow[];
  doctors: AdminDoctorRow[];
  settings: ClinicSettings;
  todayStr: string;
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();

  const [dateFilter, setDateFilter] = useState<string>(todayStr);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [doctorFilter, setDoctorFilter] = useState<string>("all");
  const [searchText, setSearchText] = useState("");

  // Live selected appointment by ID (never stale snapshot!)
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selectedAppt =
    selectedId !== null
      ? (initialAppointments.find((a) => a.id === selectedId) ?? null)
      : null;

  // Walk-in Modal State
  const [walkInOpen, setWalkInOpen] = useState(false);
  const activeDoctors = doctors.filter((d) => d.isActive);
  const [walkInDoctorId, setWalkInDoctorId] = useState<string>(
    String(activeDoctors[0]?.id ?? ""),
  );
  const [walkInDate, setWalkInDate] = useState(todayStr);
  const [walkInSlot, setWalkInSlot] = useState("");
  const [walkInVisitType, setWalkInVisitType] =
    useState<VisitType>("new_visit");
  const [walkInSource, setWalkInSource] = useState<"walk_in" | "phone">(
    "walk_in",
  );
  const [walkInStatus, setWalkInStatus] = useState<"confirmed" | "checked_in">(
    "checked_in",
  );
  const [walkInPaymentStatus, setWalkInPaymentStatus] = useState<
    "unpaid" | "paid"
  >("paid");
  const [walkInPaymentMethod, setWalkInPaymentMethod] =
    useState<PaymentMethod>("cash");

  const chosenWalkInDoctor = activeDoctors.find(
    (d) => String(d.id) === walkInDoctorId,
  );
  const walkInSlots = chosenWalkInDoctor
    ? generateDoctorSlots(chosenWalkInDoctor)
    : [];

  // Payment & Notes Modal State (synced when opening)
  const [payStatus, setPayStatus] = useState<PaymentStatus>("paid");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("cash");
  const [internalNotes, setInternalNotes] = useState("");

  const openDetails = (row: AdminAppointmentRow) => {
    setSelectedId(row.id);
    setPayStatus(row.paymentStatus);
    setPayMethod(row.paymentMethod ?? "cash");
    setInternalNotes(row.internalNotes ?? "");
  };

  const [, walkInFormAction, isCreatingWalkIn] = useActionState(
    async (_prev: unknown, formData: FormData) => {
      const res = await createWalkInBookingAction({
        doctorId: Number(walkInDoctorId),
        appointmentDate: walkInDate,
        timeSlot: walkInSlot,
        patientName: String(formData.get("patientName") ?? ""),
        patientPhone: String(formData.get("patientPhone") ?? ""),
        visitType: walkInVisitType,
        bookingSource: walkInSource,
        initialStatus: walkInStatus,
        paymentStatus: walkInPaymentStatus,
        paymentMethod:
          walkInPaymentStatus === "paid" ? walkInPaymentMethod : null,
        notes: String(formData.get("notes") ?? ""),
      });

      if (!res.ok) {
        toast.error(res.error ?? "Failed to create booking");
        return { ok: false };
      }

      toast.success(
        isAr
          ? `تم تسجيل الحجز بنجاح (${res.data?.bookingRef})`
          : `Booking created (${res.data?.bookingRef})`,
      );
      setWalkInOpen(false);
      setWalkInSlot("");
      return { ok: true };
    },
    null,
  );

  const [, paymentFormAction, isSavingPayment] = useActionState(async () => {
    if (!selectedAppt) return null;
    const res = await updateAppointmentPaymentAction({
      appointmentId: selectedAppt.id,
      paymentStatus: payStatus,
      paymentMethod: payStatus === "unpaid" ? null : payMethod,
      internalNotes,
    });
    if (!res.ok) {
      toast.error(res.error ?? "Failed to update payment");
      return { ok: false };
    }
    toast.success(isAr ? "تم تحديث الدفع والملاحظات" : "Payment & notes saved");
    return { ok: true };
  }, null);

  const handleStatusChange = (id: number, status: AppointmentStatus) => {
    startTransition(async () => {
      const res = await updateAppointmentStatusAction({
        appointmentId: id,
        status,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Status update failed");
        return;
      }
      toast.success(
        isAr ? "تم تحديث حالة الموعد" : "Appointment status updated",
      );
    });
  };

  // Base filter (date + doctor + quick search) so every status pill shows its true count!
  const baseFiltered = initialAppointments.filter((row) => {
    if (dateFilter !== "all" && row.appointmentDate !== dateFilter)
      return false;
    if (doctorFilter !== "all" && String(row.doctorId) !== doctorFilter) {
      return false;
    }
    const q = searchText.trim().toLowerCase();
    if (q) {
      const hay = [
        row.bookingRef,
        row.patientName,
        row.patientPhone,
        row.doctorNameArSnapshot,
        row.doctorNameEnSnapshot,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const visible =
    statusFilter === "all"
      ? baseFiltered
      : baseFiltered.filter((row) => row.status === statusFilter);

  const currency = {
    symbolAr: settings.currencySymbolAr,
    symbolEn: settings.currencySymbolEn,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">
            {isAr ? "الاستقبال وطابور المواعيد" : "Reception & Live Queue"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAr
              ? "إدارة وصول المرضى، التحصيل المالي، الحجز الحضوري، وإشعارات واتساب الفورية"
              : "Manage patient check-ins, payments, walk-in bookings, and WhatsApp alerts"}
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setWalkInOpen(true)}
          className="rounded-xl font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>
            {isAr ? "حجز سريع (حضوري / هاتف)" : "Quick Walk-in / Phone"}
          </span>
        </Button>
      </div>

      {/* Filters Toolbar */}
      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={
                  isAr
                    ? "ابحث بكود التذكرة (SHF-...) أو اسم المريض أو الهاتف..."
                    : "Quick Check-in: Search ref (SHF-...), patient, or phone..."
                }
                className="ps-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DatePicker
                value={dateFilter === "all" ? "" : dateFilter}
                onChange={(nextYmd) => setDateFilter(nextYmd || "all")}
                locale={locale}
                showStepButtons
                baseDateForStep={todayStr}
                placeholder={isAr ? "كل التواريخ" : "All Dates"}
                className="min-w-[210px] flex-1 sm:flex-none"
              />
              <Button
                type="button"
                variant={dateFilter === todayStr ? "default" : "outline"}
                size="sm"
                className="h-9 rounded-lg"
                onClick={() => setDateFilter(todayStr)}
              >
                {isAr ? "اليوم" : "Today"}
              </Button>
              <Button
                type="button"
                variant={dateFilter === "all" ? "default" : "outline"}
                size="sm"
                className="h-9 rounded-lg"
                onClick={() => setDateFilter("all")}
              >
                {isAr ? "الكل" : "All"}
              </Button>

              <select
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium"
              >
                <option value="all">
                  {isAr ? "جميع الأطباء" : "All Doctors"}
                </option>
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {isAr ? doc.nameAr : doc.nameEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Status Filter Pills */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                statusFilter === "all"
                  ? "bg-primary text-white"
                  : "border border-border bg-slate-50 text-slate-600 hover:text-foreground"
              }`}
            >
              {isAr
                ? `الكل (${baseFiltered.length})`
                : `All (${baseFiltered.length})`}
            </button>
            {STATUS_LIST.map((st) => {
              const count = baseFiltered.filter((r) => r.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                    statusFilter === st
                      ? "bg-primary text-white"
                      : "border border-border bg-slate-50 text-slate-600 hover:text-foreground"
                  }`}
                >
                  {APPOINTMENT_STATUS_META[st][locale]} ({count})
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Queue Table */}
      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardContent className="p-0">
          {visible.length === 0 ? (
            <p className="py-14 text-center text-sm text-muted-foreground">
              {isAr
                ? "لا توجد مواعيد مطابقة للفلاتر الحالية."
                : "No appointments match the current filters."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      {isAr ? "التذكرة والوقت" : "Ref & Time"}
                    </TableHead>
                    <TableHead>{isAr ? "المريض" : "Patient"}</TableHead>
                    <TableHead>
                      {isAr ? "الطبيب والزيارة" : "Doctor & Visit"}
                    </TableHead>
                    <TableHead>{isAr ? "الدفع" : "Payment"}</TableHead>
                    <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                    <TableHead className="text-end">
                      {isAr ? "إجراءات سريعة" : "Quick Actions"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((row) => {
                    const totalPatientVisits =
                      row.patient?.appointments.length ?? 1;
                    const isReturning = totalPatientVisits > 1;
                    const waPayload = {
                      bookingRef: row.bookingRef,
                      patientName: row.patientName,
                      patientPhone: row.patientPhone,
                      doctorNameAr: row.doctorNameArSnapshot,
                      doctorNameEn: row.doctorNameEnSnapshot,
                      appointmentDate: row.appointmentDate,
                      timeSlot: row.timeSlot,
                      status: row.status,
                      clinicNameAr: settings.nameAr,
                      clinicNameEn: settings.nameEn,
                    };

                    return (
                      <TableRow key={row.id}>
                        <TableCell>
                          <p
                            dir="ltr"
                            className="inline-block font-mono-tabular text-xs font-bold text-primary"
                          >
                            {row.bookingRef}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <span
                              dir="ltr"
                              className="inline-block font-mono-tabular"
                            >
                              {row.appointmentDate}
                            </span>{" "}
                            ·{" "}
                            <span className="font-mono-tabular font-semibold text-foreground">
                              {formatTimeSlot(row.timeSlot, locale)}
                            </span>
                          </p>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-foreground">
                              {row.patientName}
                            </span>
                            {isReturning && (
                              <Badge
                                variant="outline"
                                className="border-teal-200 bg-teal-50 text-[10px] text-teal-800"
                              >
                                {isAr
                                  ? `مراجع (${totalPatientVisits})`
                                  : `Returning (${totalPatientVisits})`}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <span
                              dir="ltr"
                              className="inline-block font-mono-tabular"
                            >
                              {row.patientPhone}
                            </span>{" "}
                            · {BOOKING_SOURCE_META[row.bookingSource][locale]}
                          </p>
                        </TableCell>

                        <TableCell>
                          <p className="text-sm font-medium text-foreground">
                            {isAr
                              ? row.doctorNameArSnapshot
                              : row.doctorNameEnSnapshot}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {VISIT_TYPE_META[row.visitType][locale]} ·{" "}
                            {row.durationMinutes} {isAr ? "د" : "m"}
                          </p>
                        </TableCell>

                        <TableCell>
                          <p className="font-mono-tabular text-xs font-bold text-foreground">
                            {formatFee(row.feeSnapshot, currency, locale)}
                          </p>
                          <p
                            className={`text-[11px] font-semibold ${PAYMENT_STATUS_META[row.paymentStatus].className}`}
                          >
                            {PAYMENT_STATUS_META[row.paymentStatus][locale]}
                            {row.paymentMethod
                              ? ` (${PAYMENT_METHOD_META[row.paymentMethod][locale]})`
                              : ""}
                          </p>
                        </TableCell>

                        <TableCell>
                          <select
                            disabled={isPending}
                            value={row.status}
                            onChange={(e) =>
                              handleStatusChange(
                                row.id,
                                e.target.value as AppointmentStatus,
                              )
                            }
                            className="h-8 rounded-lg border border-input bg-background px-2 text-xs font-semibold"
                          >
                            {STATUS_LIST.map((st) => (
                              <option key={st} value={st}>
                                {APPOINTMENT_STATUS_META[st][locale]}
                              </option>
                            ))}
                          </select>
                        </TableCell>

                        <TableCell className="text-end">
                          <div className="inline-flex items-center gap-1.5">
                            {/* Fast Check-In shortcut for pending/confirmed visits */}
                            {(row.status === "pending" ||
                              row.status === "confirmed") && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() =>
                                  handleStatusChange(row.id, "checked_in")
                                }
                                title={
                                  isAr ? "تسجيل وصول فوري" : "Quick Check-In"
                                }
                                className="h-7 rounded-lg border-teal-200 bg-teal-50 px-2 text-[11px] text-teal-800 hover:bg-teal-600 hover:text-white"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                <span>{isAr ? "وصل" : "Check-In"}</span>
                              </Button>
                            )}

                            {/* WhatsApp Status Alert */}
                            <a
                              href={buildReceptionWhatsAppUrl(
                                waPayload,
                                locale,
                                "status_update",
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={
                                isAr
                                  ? "إرسال تحديث الحالة عبر واتساب"
                                  : "Send WhatsApp Status Update"
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>

                            {/* WhatsApp Pre-Visit Reminder */}
                            <a
                              href={buildReceptionWhatsAppUrl(
                                waPayload,
                                locale,
                                "reminder",
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={
                                isAr
                                  ? "إرسال تذكير قبل الموعد عبر واتساب"
                                  : "Send WhatsApp Reminder"
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-700 transition hover:bg-sky-600 hover:text-white"
                            >
                              <BellRing className="h-3.5 w-3.5" />
                            </a>

                            {/* Payment & Notes Drawer */}
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openDetails(row)}
                              className="h-7 rounded-lg px-2 text-[11px]"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              <span>{isAr ? "تحصيل" : "Billing"}</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Walk-In / Phone Booking Modal */}
      {walkInOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-bold text-foreground">
                {isAr
                  ? "تسجيل حجز سريع من الاستقبال"
                  : "Quick Reception Booking (Walk-In / Phone)"}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setWalkInOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form action={walkInFormAction} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{isAr ? "الطبيب" : "Doctor"}</Label>
                  <select
                    required
                    value={walkInDoctorId}
                    onChange={(e) => {
                      setWalkInDoctorId(e.target.value);
                      setWalkInSlot("");
                    }}
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    {activeDoctors.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {isAr ? doc.nameAr : doc.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>{isAr ? "نوع الزيارة" : "Visit Type"}</Label>
                  <select
                    value={walkInVisitType}
                    onChange={(e) =>
                      setWalkInVisitType(e.target.value as VisitType)
                    }
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    {(
                      ["new_visit", "follow_up", "consultation"] as VisitType[]
                    ).map((vt) => (
                      <option key={vt} value={vt}>
                        {VISIT_TYPE_META[vt][locale]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>{isAr ? "التاريخ" : "Date"}</Label>
                  <DatePicker
                    value={walkInDate}
                    onChange={setWalkInDate}
                    locale={locale}
                    baseDateForStep={todayStr}
                    className="w-full"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>{isAr ? "الساعة" : "Time Slot"}</Label>
                  <select
                    required
                    value={walkInSlot}
                    onChange={(e) => setWalkInSlot(e.target.value)}
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="">
                      {isAr ? "اختر التوقيت..." : "Choose slot..."}
                    </option>
                    {walkInSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {formatTimeSlot(slot, locale)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>{isAr ? "اسم المريض" : "Patient Name"}</Label>
                  <Input name="patientName" required minLength={2} />
                </div>

                <div className="space-y-1.5">
                  <Label>{isAr ? "رقم الهاتف" : "Phone"}</Label>
                  <Input
                    name="patientPhone"
                    type="tel"
                    dir="ltr"
                    required
                    placeholder="+218 91-2345678"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>
                    {isAr ? "مصدر الحجز والحالة" : "Source & Initial Status"}
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={walkInSource}
                      onChange={(e) =>
                        setWalkInSource(e.target.value as "walk_in" | "phone")
                      }
                      className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      <option value="walk_in">
                        {isAr ? "حضوري" : "Walk-In"}
                      </option>
                      <option value="phone">{isAr ? "هاتف" : "Phone"}</option>
                    </select>
                    <select
                      value={walkInStatus}
                      onChange={(e) =>
                        setWalkInStatus(
                          e.target.value as "confirmed" | "checked_in",
                        )
                      }
                      className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      <option value="checked_in">
                        {isAr ? "وصل للعيادة" : "Checked In"}
                      </option>
                      <option value="confirmed">
                        {isAr ? "مؤكد" : "Confirmed"}
                      </option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>{isAr ? "الدفع" : "Payment"}</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={walkInPaymentStatus}
                      onChange={(e) =>
                        setWalkInPaymentStatus(
                          e.target.value as "unpaid" | "paid",
                        )
                      }
                      className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      <option value="paid">{isAr ? "مدفوع" : "Paid"}</option>
                      <option value="unpaid">
                        {isAr ? "غير مدفوع" : "Unpaid"}
                      </option>
                    </select>
                    <select
                      disabled={walkInPaymentStatus === "unpaid"}
                      value={walkInPaymentMethod}
                      onChange={(e) =>
                        setWalkInPaymentMethod(e.target.value as PaymentMethod)
                      }
                      className="h-9 rounded-lg border border-input bg-background px-2 text-xs disabled:opacity-50"
                    >
                      <option value="cash">{isAr ? "نقداً" : "Cash"}</option>
                      <option value="card">{isAr ? "بطاقة" : "Card"}</option>
                      <option value="bank_transfer">
                        {isAr ? "تحويل بنكي" : "Bank"}
                      </option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{isAr ? "ملاحظات (اختياري)" : "Notes (Optional)"}</Label>
                <Input name="notes" />
              </div>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWalkInOpen(false)}
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </Button>
                <Button
                  type="submit"
                  disabled={isCreatingWalkIn}
                  className="rounded-xl"
                >
                  {isCreatingWalkIn && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>{isAr ? "حفظ وتأكيد الحجز" : "Save Booking"}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment & Internal Notes Modal */}
      {selectedAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="font-mono-tabular text-base font-bold text-primary">
                  <span dir="ltr" className="inline-block">
                    {selectedAppt.bookingRef}
                  </span>
                </h2>
                <p className="text-xs text-muted-foreground">
                  {selectedAppt.patientName} —{" "}
                  {isAr
                    ? selectedAppt.doctorNameArSnapshot
                    : selectedAppt.doctorNameEnSnapshot}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setSelectedId(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {selectedAppt.notes && (
              <div className="mb-4 rounded-xl bg-slate-50 p-3 text-xs">
                <p className="font-semibold text-slate-700">
                  {isAr ? "ملاحظة المريض:" : "Patient Note:"}
                </p>
                <p className="mt-0.5 text-slate-600">{selectedAppt.notes}</p>
              </div>
            )}

            <form action={paymentFormAction} className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3 text-sm">
                <span className="font-medium text-teal-900">
                  {isAr ? "قيمة الكشف المحفوظة" : "Consultation Fee"}
                </span>
                <span className="font-mono-tabular text-base font-extrabold text-teal-900">
                  {formatFee(selectedAppt.feeSnapshot, currency, locale)}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{isAr ? "حالة الدفع" : "Payment Status"}</Label>
                  <select
                    value={payStatus}
                    onChange={(e) =>
                      setPayStatus(e.target.value as PaymentStatus)
                    }
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="paid">{isAr ? "مدفوع" : "Paid"}</option>
                    <option value="unpaid">
                      {isAr ? "غير مدفوع" : "Unpaid"}
                    </option>
                    <option value="refunded">
                      {isAr ? "مسترد" : "Refunded"}
                    </option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>{isAr ? "طريقة الدفع" : "Payment Method"}</Label>
                  <select
                    disabled={payStatus === "unpaid"}
                    value={payMethod}
                    onChange={(e) =>
                      setPayMethod(e.target.value as PaymentMethod)
                    }
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50"
                  >
                    <option value="cash">{isAr ? "نقداً" : "Cash"}</option>
                    <option value="card">{isAr ? "بطاقة" : "Card"}</option>
                    <option value="bank_transfer">
                      {isAr ? "تحويل بنكي" : "Bank Transfer"}
                    </option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>
                  {isAr
                    ? "ملاحظات داخلية للاستقبال / الطبيب"
                    : "Internal Reception / Clinical Notes"}
                </Label>
                <textarea
                  rows={3}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background p-3 text-sm outline-none focus:border-ring"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedId(null)}
                >
                  {isAr ? "إغلاق" : "Close"}
                </Button>
                <Button
                  type="submit"
                  disabled={isSavingPayment}
                  className="rounded-xl"
                >
                  {isSavingPayment ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>
                    {isAr ? "حفظ التحصيل والملاحظات" : "Save Billing"}
                  </span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
