"use client";

import { useActionState, useState } from "react";
import { useLocale } from "next-intl";
import {
  AlertCircle,
  CalendarPlus,
  CalendarSync,
  Check,
  Copy,
  Loader2,
  MessageCircle,
  Printer,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import type { AppointmentStatus, ClinicSettings } from "@/db/schema";
import {
  selfCancelAppointmentAction,
  selfRescheduleAppointmentAction,
  type SelfModifyState,
} from "@/actions/booking";
import { buildAppointmentIcs } from "@/lib/calendar-ics";
import {
  formatTimeSlot,
  generateDoctorSlots,
  getBookingCalendarDays,
  isSlotInPast,
  type ClinicNow,
  type DoctorScheduleConfig,
} from "@/lib/slots";
import { buildPatientConfirmWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface TicketActionsProps {
  bookingRef: string;
  doctorNameAr: string;
  doctorNameEn: string;
  specialtyAr: string;
  specialtyEn: string;
  appointmentDate: string;
  timeSlot: string;
  durationMinutes: number;
  status: AppointmentStatus;
  canSelfModify: boolean;
  doctorSchedule: DoctorScheduleConfig & {
    availableDays: number[];
    timeOffDates: string[];
  };
  settings: ClinicSettings;
  clinicNow: ClinicNow;
}

const initialModify: SelfModifyState = {};

export function TicketActionsClient({
  bookingRef,
  doctorNameAr,
  doctorNameEn,
  specialtyAr,
  specialtyEn,
  appointmentDate,
  timeSlot,
  durationMinutes,
  status,
  canSelfModify,
  doctorSchedule,
  settings,
  clinicNow,
}: TicketActionsProps) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const [copied, setCopied] = useState(false);
  const [panelMode, setPanelMode] = useState<"none" | "cancel" | "reschedule">(
    "none",
  );
  const calendarDays = getBookingCalendarDays(
    settings.bookingWindowDays,
    clinicNow.dateStr,
  ).filter(
    (d) =>
      doctorSchedule.availableDays.includes(d.dayOfWeek) &&
      !doctorSchedule.timeOffDates.includes(d.dateStr),
  );
  const doctorSlots = generateDoctorSlots(doctorSchedule);

  const defaultRescheduleDate =
    calendarDays.find((d) => d.dateStr === appointmentDate)?.dateStr ??
    calendarDays[0]?.dateStr ??
    appointmentDate;

  const [newDate, setNewDate] = useState(defaultRescheduleDate);
  const [newSlot, setNewSlot] = useState("");
  const availableRescheduleSlots = doctorSlots.filter(
    (slot) => !isSlotInPast(newDate, slot, clinicNow),
  );

  const [cancelState, cancelAction, isCancelling] = useActionState(
    async (prev: SelfModifyState, fd: FormData) => {
      const res = await selfCancelAppointmentAction(prev, fd);
      if (res.ok) {
        toast.success(res.message);
        setPanelMode("none");
      }
      return res;
    },
    initialModify,
  );

  const [rescheduleState, rescheduleAction, isRescheduling] = useActionState(
    async (prev: SelfModifyState, fd: FormData) => {
      const res = await selfRescheduleAppointmentAction(prev, fd);
      if (res.ok) {
        toast.success(res.message);
        setPanelMode("none");
      }
      return res;
    },
    initialModify,
  );

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(bookingRef);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadIcs = () => {
    const icsContent = buildAppointmentIcs({
      bookingRef,
      clinicName: isAr ? settings.nameAr : settings.nameEn,
      clinicAddress: isAr ? settings.addressAr : settings.addressEn,
      doctorName: isAr ? doctorNameAr : doctorNameEn,
      specialty: isAr ? specialtyAr : specialtyEn,
      appointmentDate,
      timeSlot,
      durationMinutes,
    });

    const blob = new Blob([icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bookingRef}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const whatsappUrl = buildPatientConfirmWhatsAppUrl({
    clinicWhatsappPhone: settings.whatsappPhone,
    clinicNameAr: settings.nameAr,
    clinicNameEn: settings.nameEn,
    bookingRef,
    doctorNameAr,
    doctorNameEn,
    appointmentDate,
    timeSlot,
    locale,
  });

  const activeModifiable =
    canSelfModify && (status === "pending" || status === "confirmed");

  return (
    <div className="space-y-4 no-print">
      {/* Primary Action Buttons */}
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          type="button"
          variant="outline"
          onClick={() => window.print()}
          className="rounded-xl"
        >
          <Printer className="h-4 w-4" />
          <span>{isAr ? "طباعة التذكرة" : "Print Ticket"}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={handleDownloadIcs}
          className="rounded-xl"
        >
          <CalendarPlus className="h-4 w-4 text-primary" />
          <span>{isAr ? "إضافة للتقويم (.ics)" : "Add to Calendar"}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={handleCopyRef}
          className="rounded-xl"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              <span>{isAr ? "تم النسخ" : "Copied"}</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>{isAr ? "نسخ الرقم" : "Copy Ref"}</span>
            </>
          )}
        </Button>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-700"
        >
          <MessageCircle className="h-4 w-4" />
          <span>
            {isAr ? "تأكيد عبر واتساب العيادة" : "Confirm on Clinic WhatsApp"}
          </span>
        </a>
      </div>

      {/* Self-Service Reschedule / Cancel Controls */}
      {activeModifiable && (
        <div className="rounded-2xl border border-border bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-600">
              {isAr
                ? `تحتاج لتعديل أو إلغاء الموعد؟ متاح قبل ${settings.cancelCutoffHours} ساعات من الزيارة.`
                : `Need to change plans? Self-service is open up to ${settings.cancelCutoffHours}h before your visit.`}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setPanelMode((m) =>
                    m === "reschedule" ? "none" : "reschedule",
                  )
                }
                className="rounded-lg text-xs"
              >
                <CalendarSync className="h-3.5 w-3.5" />
                <span>{isAr ? "تغيير الموعد" : "Reschedule"}</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setPanelMode((m) => (m === "cancel" ? "none" : "cancel"))
                }
                className="rounded-lg text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>{isAr ? "إلغاء الحجز" : "Cancel Booking"}</span>
              </Button>
            </div>
          </div>

          {panelMode === "cancel" && (
            <form
              action={cancelAction}
              className="mt-4 space-y-3 border-t border-border pt-4"
            >
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="bookingRef" value={bookingRef} />
              <div className="space-y-1.5">
                <Label htmlFor="cancel-phone" className="text-xs">
                  {isAr
                    ? "للتحقق من هويتك، أدخل رقم الهاتف المسجّل في الحجز:"
                    : "Verify your phone number to cancel this booking:"}
                </Label>
                <Input
                  id="cancel-phone"
                  name="phone"
                  type="tel"
                  dir="ltr"
                  required
                  placeholder="+218 91-2345678"
                  className="bg-white"
                />
              </div>
              {cancelState.error && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>{cancelState.error}</span>
                </p>
              )}
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={isCancelling}
                className="rounded-lg"
              >
                {isCancelling && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>
                  {isAr ? "تأكيد إلغاء الحجز" : "Confirm Cancellation"}
                </span>
              </Button>
            </form>
          )}

          {panelMode === "reschedule" && (
            <form
              action={rescheduleAction}
              className="mt-4 space-y-3 border-t border-border pt-4"
            >
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="bookingRef" value={bookingRef} />

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="rs-date" className="text-xs">
                    {isAr ? "اليوم الجديد" : "New Date"}
                  </Label>
                  <select
                    id="rs-date"
                    name="newDate"
                    value={newDate}
                    onChange={(e) => {
                      setNewDate(e.target.value);
                      setNewSlot("");
                    }}
                    className="h-9 w-full rounded-lg border border-input bg-white px-3 text-xs"
                  >
                    {calendarDays.map((d) => (
                      <option key={d.dateStr} value={d.dateStr}>
                        {d.dateStr} ({isAr ? d.weekdayAr : d.weekdayEn})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rs-slot" className="text-xs">
                    {isAr ? "الساعة الجديدة" : "New Time"}
                  </Label>
                  <select
                    id="rs-slot"
                    name="newSlot"
                    required
                    value={newSlot}
                    onChange={(e) => setNewSlot(e.target.value)}
                    className="h-9 w-full rounded-lg border border-input bg-white px-3 text-xs"
                  >
                    <option value="">
                      {availableRescheduleSlots.length === 0
                        ? isAr
                          ? "لا توجد ساعات متبقية اليوم"
                          : "No remaining slots today"
                        : isAr
                          ? "اختر التوقيت..."
                          : "Choose time..."}
                    </option>
                    {availableRescheduleSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {formatTimeSlot(slot, locale)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rs-phone" className="text-xs">
                    {isAr ? "رقم هاتفك للتحقق" : "Phone to Verify"}
                  </Label>
                  <Input
                    id="rs-phone"
                    name="phone"
                    type="tel"
                    dir="ltr"
                    required
                    placeholder="+218 91-2345678"
                    className="h-9 bg-white text-xs"
                  />
                </div>
              </div>

              {rescheduleState.error && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>{rescheduleState.error}</span>
                </p>
              )}

              <Button
                type="submit"
                size="sm"
                disabled={isRescheduling}
                className="rounded-lg"
              >
                {isRescheduling && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>{isAr ? "حفظ الموعد الجديد" : "Save New Time"}</span>
              </Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
