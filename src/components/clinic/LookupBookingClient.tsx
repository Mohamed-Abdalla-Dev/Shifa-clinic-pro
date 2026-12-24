"use client";

import { useActionState } from "react";
import { useLocale } from "next-intl";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Clock,
  Loader2,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { lookupBookingAction, type LookupActionState } from "@/actions/booking";
import { APPOINTMENT_STATUS_META, formatFee } from "@/lib/format";
import { formatFullDate, formatTimeSlot } from "@/lib/slots";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: LookupActionState = {};

export function LookupBookingClient({
  currency,
  initialRef = "",
}: {
  currency: { symbolAr: string; symbolEn: string };
  initialRef?: string;
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";

  const [state, formAction, isPending] = useActionState(
    lookupBookingAction,
    initialState,
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card className="rounded-2xl border-border bg-white p-6 shadow-xs sm:p-8">
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs font-medium text-teal-900">
          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
          <span>
            {isAr
              ? "حماية للخصوصية: أدخل الرقم المرجعي مع رقم الهاتف المسجّل في الحجز لعرض تذكرتك."
              : "Privacy protected: enter both your booking reference and registered phone number."}
          </span>
        </div>

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="locale" value={locale} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="lk-ref">
                {isAr ? "الرقم المرجعي للحجز" : "Booking Reference"}
              </Label>
              <Input
                id="lk-ref"
                name="bookingRef"
                dir="ltr"
                required
                defaultValue={initialRef}
                placeholder="SHF-2612-8K4M9P"
                className="font-mono-tabular uppercase"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lk-phone">
                {isAr ? "رقم الهاتف المسجّل" : "Registered Phone"}
              </Label>
              <Input
                id="lk-phone"
                name="phone"
                type="tel"
                dir="ltr"
                required
                placeholder="+218 91-2345678"
              />
            </div>
          </div>

          {state.error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{state.error}</span>
            </div>
          )}

          <Button
            type="submit"
            disabled={isPending}
            className="h-11 w-full rounded-xl font-semibold"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{isAr ? "جاري البحث..." : "Searching..."}</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                <span>
                  {isAr ? "عرض حالة الحجز والتذكرة" : "Find My Ticket"}
                </span>
              </>
            )}
          </Button>
        </form>
      </Card>

      {state.result && (
        <Card className="rounded-2xl border-primary/30 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="text-xs text-muted-foreground">
                {isAr ? "الرقم المرجعي" : "Reference"}
              </p>
              <p
                dir="ltr"
                className="font-mono-tabular text-lg font-bold text-primary"
              >
                {state.result.bookingRef}
              </p>
            </div>
            <Badge
              variant="outline"
              className={
                APPOINTMENT_STATUS_META[state.result.status].badgeClass
              }
            >
              {APPOINTMENT_STATUS_META[state.result.status][locale]}
            </Badge>
          </div>

          <div className="mt-4 space-y-2 text-sm">
            <p className="font-bold text-foreground">
              {isAr ? state.result.doctorNameAr : state.result.doctorNameEn} —{" "}
              <span className="font-medium text-primary">
                {isAr ? state.result.specialtyAr : state.result.specialtyEn}
              </span>
            </p>
            <p className="text-muted-foreground">{state.result.patientName}</p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                {formatFullDate(state.result.appointmentDate, locale)}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold">
                <Clock className="h-3.5 w-3.5 text-primary" />
                {formatTimeSlot(state.result.timeSlot, locale)}
              </span>
              <span className="font-mono-tabular font-semibold text-foreground">
                {formatFee(state.result.feeSnapshot, currency, locale)}
              </span>
            </div>
          </div>

          <div className="mt-5">
            <Link href={`/ticket/${state.result.bookingRef}`}>
              <Button className="w-full rounded-xl font-semibold">
                <span>
                  {isAr
                    ? "فتح التذكرة الكاملة (QR / تعديل / إلغاء)"
                    : "Open Full Digital Ticket (QR / Manage)"}
                </span>
                <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
