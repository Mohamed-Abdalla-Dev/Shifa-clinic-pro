"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import {
  AlertCircle,
  Calendar,
  CalendarOff,
  Clock,
  Loader2,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { ClinicSettings, VisitType } from "@/db/schema";
import type { PublicDoctor } from "@/data/clinic";
import {
  createBookingAction,
  type BookingActionState,
} from "@/actions/booking";
import { formatFee, VISIT_TYPE_META } from "@/lib/format";
import {
  formatTimeSlot,
  generateDoctorSlots,
  getBookingCalendarDays,
  isSlotInPast,
  type ClinicNow,
} from "@/lib/slots";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: BookingActionState = {};

export function BookingScheduler({
  doctor,
  settings,
  selectedDate,
  bookedSlots,
  clinicNow,
}: {
  doctor: PublicDoctor;
  settings: ClinicSettings;
  selectedDate: string;
  bookedSlots: string[];
  clinicNow: ClinicNow;
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [isPendingDate, startDateTransition] = useTransition();
  const [optimisticDate, setOptimisticDate] = useOptimistic(selectedDate);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [visitType, setVisitType] = useState<VisitType>("new_visit");

  const [state, formAction, isSubmitting] = useActionState(
    async (
      prevState: BookingActionState,
      formData: FormData,
    ): Promise<BookingActionState> => {
      const result = await createBookingAction(prevState, formData);
      if (result.ok && result.bookingRef) {
        toast.success(
          isAr
            ? "تم تأكيد حجز موعدك بنجاح!"
            : "Appointment booked successfully!",
        );
        router.push(`/ticket/${result.bookingRef}`);
      }
      return result;
    },
    initialState,
  );

  const days = getBookingCalendarDays(
    settings.bookingWindowDays,
    clinicNow.dateStr,
  );
  const timeOffMap = new Map(doctor.timeOffs.map((t) => [t.offDate, t]));
  const currentDay = days.find((d) => d.dateStr === optimisticDate) ?? days[0];
  const dayTimeOff = timeOffMap.get(optimisticDate);
  const isWorkingDay =
    doctor.availableDays.includes(currentDay.dayOfWeek) && !dayTimeOff;

  const allSlots = generateDoctorSlots(doctor);
  const bookedSet = new Set(bookedSlots);

  const handleDateSelect = (dateStr: string) => {
    if (dateStr === optimisticDate) return;
    setSelectedSlot("");
    const next = new URLSearchParams(searchParams.toString());
    next.set("date", dateStr);
    startDateTransition(() => {
      setOptimisticDate(dateStr);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    });
  };

  const activeSlot =
    selectedSlot &&
    !bookedSet.has(selectedSlot) &&
    !isSlotInPast(optimisticDate, selectedSlot, clinicNow)
      ? selectedSlot
      : "";

  const displayFee =
    visitType === "follow_up" ? doctor.followUpFee : doctor.consultationFee;
  const currency = {
    symbolAr: settings.currencySymbolAr,
    symbolEn: settings.currencySymbolEn,
  };

  return (
    <div className="space-y-6">
      {/* Step 1: 14-Day Optimistic Calendar Selector */}
      <Card className="rounded-2xl border-border bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-base font-bold text-foreground">
            <Calendar className="h-4 w-4 text-primary" />
            <h2>
              {isAr
                ? `1. اختر اليوم (خلال ${settings.bookingWindowDays} يوماً)`
                : `1. Select Date (Next ${settings.bookingWindowDays} Days)`}
            </h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {isAr
              ? `مدة الكشف: ${doctor.slotDurationMinutes} دقيقة`
              : `Slot duration: ${doctor.slotDurationMinutes} min`}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-7">
          {days.map((day) => {
            const active = day.dateStr === optimisticDate;
            const isOff = Boolean(timeOffMap.get(day.dateStr));
            const works =
              doctor.availableDays.includes(day.dayOfWeek) && !isOff;

            return (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => handleDateSelect(day.dateStr)}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition ${
                  active
                    ? "border-primary bg-primary text-white shadow-sm"
                    : works
                      ? "border-border bg-white text-foreground hover:border-primary/60"
                      : "border-slate-200 bg-slate-50 text-slate-400"
                }`}
              >
                <span className="text-[11px] font-medium">
                  {isAr ? day.weekdayAr : day.weekdayEn}
                </span>
                <span className="mt-0.5 text-base font-bold tabular-nums">
                  {day.dayNum}
                </span>
                <span className="text-[10px] opacity-80">
                  {isOff
                    ? isAr
                      ? "إجازة"
                      : "Off"
                    : isAr
                      ? day.monthAr
                      : day.monthEn}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Step 2: Live Booked & Past-Aware Time Slot Grid */}
      <Card className="rounded-2xl border-border bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-base font-bold text-foreground">
            <Clock className="h-4 w-4 text-primary" />
            <h2>{isAr ? "2. اختر الساعة المناسبة" : "2. Select Time Slot"}</h2>
          </div>

          {isPendingDate && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {isAr ? "جاري التحديث..." : "Updating..."}
            </span>
          )}
        </div>

        <div
          className={`transition-opacity ${
            isPendingDate ? "pointer-events-none opacity-50" : "opacity-100"
          }`}
        >
          {!isWorkingDay ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-8 text-center">
              <CalendarOff className="h-6 w-6 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">
                {dayTimeOff
                  ? isAr
                    ? `الطبيب في إجازة في هذا اليوم (${dayTimeOff.reasonAr})`
                    : `Doctor is on leave on this date (${dayTimeOff.reasonEn})`
                  : isAr
                    ? "الطبيب لا يعمل في هذا اليوم. اختر يوماً آخر متاحاً."
                    : "Doctor does not have clinic hours on this day. Pick another date."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {allSlots.map((slot) => {
                  const isBooked = bookedSet.has(slot);
                  const isPast = isSlotInPast(optimisticDate, slot, clinicNow);
                  const disabled = isBooked || isPast;
                  const isSelected = activeSlot === slot && !disabled;

                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedSlot(slot)}
                      className={`flex h-11 items-center justify-center rounded-xl border px-3 font-mono-tabular text-xs font-semibold transition ${
                        isBooked
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through"
                          : isPast
                            ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300"
                            : isSelected
                              ? "cursor-pointer border-primary bg-primary text-white shadow-xs"
                              : "cursor-pointer border-border bg-white text-slate-700 hover:border-primary hover:text-primary"
                      }`}
                    >
                      {formatTimeSlot(slot, locale)}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-white" />
                  {isAr ? "متاح" : "Available"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-primary" />
                  {isAr ? "مختار" : "Selected"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-slate-200" />
                  {isAr ? "محجوز" : "Booked"}
                </span>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Step 3: Visit Type + Patient Details (React 19 useActionState) */}
      <Card className="rounded-2xl border-border bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2 text-base font-bold text-foreground">
          <Stethoscope className="h-4 w-4 text-primary" />
          <h2>
            {isAr
              ? "3. بيانات المريض ونوع الزيارة"
              : "3. Visit Type & Patient Details"}
          </h2>
        </div>

        <form action={formAction} className="mt-5 space-y-5">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="doctorId" value={doctor.id} />
          <input type="hidden" name="appointmentDate" value={optimisticDate} />
          <input type="hidden" name="timeSlot" value={activeSlot} />
          <input type="hidden" name="visitType" value={visitType} />

          {/* Visit Type Selector */}
          <div className="grid gap-2.5 sm:grid-cols-3">
            {(["new_visit", "follow_up", "consultation"] as VisitType[]).map(
              (vt) => {
                const fee =
                  vt === "follow_up"
                    ? doctor.followUpFee
                    : doctor.consultationFee;
                const active = visitType === vt;
                return (
                  <button
                    key={vt}
                    type="button"
                    onClick={() => setVisitType(vt)}
                    className={`flex cursor-pointer flex-col rounded-xl border p-3 text-start transition ${
                      active
                        ? "border-primary bg-teal-50/70 ring-1 ring-primary"
                        : "border-border bg-white hover:border-primary/40"
                    }`}
                  >
                    <span className="text-xs font-bold text-foreground">
                      {VISIT_TYPE_META[vt][locale]}
                    </span>
                    <span className="mt-0.5 font-mono-tabular text-xs font-semibold text-primary">
                      {formatFee(fee, currency, locale)}
                    </span>
                  </button>
                );
              },
            )}
          </div>

          {!activeSlot && (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-600">
              {isAr
                ? "يرجى اختيار ساعة متاحة من الجدول أعلاه لتفعيل زر تأكيد الحجز."
                : "Please select an available time slot above to confirm your booking."}
            </p>
          )}

          {state.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{state.error}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bk-name">
                {isAr ? "اسم المريض الكامل" : "Patient Full Name"}
              </Label>
              <Input
                id="bk-name"
                name="patientName"
                required
                minLength={2}
                placeholder={isAr ? "مثال: محمد عبدالله السالم" : "Full name"}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bk-phone">
                {isAr ? "رقم الهاتف (واتساب)" : "Phone / WhatsApp"}
              </Label>
              <Input
                id="bk-phone"
                name="patientPhone"
                type="tel"
                dir="ltr"
                required
                placeholder="+218 91-2345678"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bk-notes">
              {isAr
                ? "ملاحظات أو أعراض أولية (اختياري)"
                : "Symptoms or Notes (Optional)"}
            </Label>
            <textarea
              id="bk-notes"
              name="notes"
              rows={3}
              placeholder={
                isAr
                  ? "اذكر أي ملاحظات تود أن يطلع عليها الطبيب أو الاستقبال..."
                  : "Any brief notes for the doctor or reception..."
              }
              className="w-full rounded-xl border border-input bg-background p-3 text-sm outline-none focus:border-ring"
            />
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs">
              {activeSlot ? (
                <p className="font-semibold text-primary">
                  <span dir="ltr" className="inline-block font-mono-tabular">
                    {optimisticDate}
                  </span>{" "}
                  · {formatTimeSlot(activeSlot, locale)} ·{" "}
                  {formatFee(displayFee, currency, locale)}
                </p>
              ) : (
                <p className="text-muted-foreground">
                  {isAr
                    ? "الدفع في العيادة عند الحضور"
                    : "Pay at the clinic reception upon arrival"}
                </p>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={!activeSlot || !isWorkingDay || isSubmitting}
              className="h-11 rounded-xl px-7 font-semibold"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{isAr ? "جاري تأكيد الحجز..." : "Confirming..."}</span>
                </>
              ) : (
                <span>
                  {isAr
                    ? "تأكيد الحجز وإصدار التذكرة"
                    : "Confirm & Issue Ticket"}
                </span>
              )}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
