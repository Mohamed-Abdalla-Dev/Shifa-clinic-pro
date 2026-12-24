"use client";

import { useActionState, useState } from "react";
import { useLocale } from "next-intl";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import type { ClinicSettings } from "@/db/schema";
import { updateClinicSettingsAction } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ClinicSettingsForm({
  initialSettings,
}: {
  initialSettings: ClinicSettings;
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";

  const [form, setForm] = useState({
    nameAr: initialSettings.nameAr,
    nameEn: initialSettings.nameEn,
    taglineAr: initialSettings.taglineAr,
    taglineEn: initialSettings.taglineEn,
    addressAr: initialSettings.addressAr,
    addressEn: initialSettings.addressEn,
    phone: initialSettings.phone,
    whatsappPhone: initialSettings.whatsappPhone,
    currencyCode: initialSettings.currencyCode,
    currencySymbolAr: initialSettings.currencySymbolAr,
    currencySymbolEn: initialSettings.currencySymbolEn,
    workingHoursAr: initialSettings.workingHoursAr,
    workingHoursEn: initialSettings.workingHoursEn,
    bookingWindowDays: String(initialSettings.bookingWindowDays),
    cancelCutoffHours: String(initialSettings.cancelCutoffHours),
  });

  const [, saveFormAction, isSaving] = useActionState(async () => {
    const res = await updateClinicSettingsAction({
      ...form,
      bookingWindowDays: Number(form.bookingWindowDays),
      cancelCutoffHours: Number(form.cancelCutoffHours),
    });

    if (!res.ok) {
      toast.error(res.error ?? "Failed to update settings");
      return { ok: false };
    }

    toast.success(
      isAr
        ? "تم تحديث إعدادات العيادة وتحديث الكاش فوراً"
        : "Clinic settings updated & cache refreshed",
    );
    return { ok: true };
  }, null);

  return (
    <form action={saveFormAction} className="space-y-6">
      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardHeader>
          <CardTitle className="text-base font-bold">
            {isAr
              ? "هوية العيادة وبيانات التواصل"
              : "Clinic Identity & Contact"}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{isAr ? "اسم العيادة (عربي)" : "Clinic Name (AR)"}</Label>
            <Input
              required
              value={form.nameAr}
              onChange={(e) =>
                setForm((p) => ({ ...p, nameAr: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>{isAr ? "اسم العيادة (إنجليزي)" : "Clinic Name (EN)"}</Label>
            <Input
              required
              dir="ltr"
              value={form.nameEn}
              onChange={(e) =>
                setForm((p) => ({ ...p, nameEn: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>{isAr ? "الشعار الترحيبي (عربي)" : "Tagline (AR)"}</Label>
            <Input
              required
              value={form.taglineAr}
              onChange={(e) =>
                setForm((p) => ({ ...p, taglineAr: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>{isAr ? "الشعار الترحيبي (إنجليزي)" : "Tagline (EN)"}</Label>
            <Input
              required
              dir="ltr"
              value={form.taglineEn}
              onChange={(e) =>
                setForm((p) => ({ ...p, taglineEn: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>{isAr ? "العنوان (عربي)" : "Address (AR)"}</Label>
            <Input
              required
              value={form.addressAr}
              onChange={(e) =>
                setForm((p) => ({ ...p, addressAr: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>{isAr ? "العنوان (إنجليزي)" : "Address (EN)"}</Label>
            <Input
              required
              dir="ltr"
              value={form.addressEn}
              onChange={(e) =>
                setForm((p) => ({ ...p, addressEn: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>{isAr ? "هاتف الاستقبال" : "Reception Phone"}</Label>
            <Input
              required
              dir="ltr"
              value={form.phone}
              onChange={(e) =>
                setForm((p) => ({ ...p, phone: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>
              {isAr
                ? "رقم واتساب العيادة (دولي بدون +)"
                : "Clinic WhatsApp (international digits)"}
            </Label>
            <Input
              required
              dir="ltr"
              value={form.whatsappPhone}
              onChange={(e) =>
                setForm((p) => ({ ...p, whatsappPhone: e.target.value }))
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardHeader>
          <CardTitle className="text-base font-bold">
            {isAr
              ? "قواعد الحجز والعملة وساعات العمل"
              : "Booking Rules, Currency & Hours"}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>{isAr ? "رمز العملة (عربي)" : "Currency Symbol (AR)"}</Label>
            <Input
              required
              value={form.currencySymbolAr}
              onChange={(e) =>
                setForm((p) => ({ ...p, currencySymbolAr: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>
              {isAr ? "رمز العملة (إنجليزي)" : "Currency Symbol (EN)"}
            </Label>
            <Input
              required
              dir="ltr"
              value={form.currencySymbolEn}
              onChange={(e) =>
                setForm((p) => ({ ...p, currencySymbolEn: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>{isAr ? "كود العملة" : "Currency Code"}</Label>
            <Input
              required
              dir="ltr"
              value={form.currencyCode}
              onChange={(e) =>
                setForm((p) => ({ ...p, currencyCode: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>
              {isAr
                ? "أفق الحجز المسبق (أيام: 7–30)"
                : "Booking Window (7–30 days)"}
            </Label>
            <Input
              type="number"
              min={7}
              max={30}
              dir="ltr"
              required
              value={form.bookingWindowDays}
              onChange={(e) =>
                setForm((p) => ({ ...p, bookingWindowDays: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>
              {isAr
                ? "مهلة الإلغاء الذاتي قبل الموعد (ساعات)"
                : "Self-Cancel Cutoff (hours)"}
            </Label>
            <Input
              type="number"
              min={0}
              max={48}
              dir="ltr"
              required
              value={form.cancelCutoffHours}
              onChange={(e) =>
                setForm((p) => ({ ...p, cancelCutoffHours: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5 sm:col-span-3 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>
                {isAr ? "ساعات العمل المعروضة (عربي)" : "Working Hours (AR)"}
              </Label>
              <Input
                required
                value={form.workingHoursAr}
                onChange={(e) =>
                  setForm((p) => ({ ...p, workingHoursAr: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                {isAr ? "ساعات العمل المعروضة (إنجليزي)" : "Working Hours (EN)"}
              </Label>
              <Input
                required
                dir="ltr"
                value={form.workingHoursEn}
                onChange={(e) =>
                  setForm((p) => ({ ...p, workingHoursEn: e.target.value }))
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={isSaving}
          className="h-11 rounded-xl px-7 font-semibold"
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          <span>{isAr ? "حفظ إعدادات العيادة" : "Save Clinic Settings"}</span>
        </Button>
      </div>
    </form>
  );
}
