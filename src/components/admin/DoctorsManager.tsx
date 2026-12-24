"use client";

import {
  useActionState,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
} from "react";
import Image from "next/image";
import { useLocale } from "next-intl";
import {
  CalendarOff,
  Edit,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import type { ClinicSettings } from "@/db/schema";
import type { AdminDoctorRow } from "@/data/admin";
import {
  addDoctorTimeOffAction,
  deleteDoctorAction,
  deleteDoctorTimeOffAction,
  upsertDoctorAction,
} from "@/actions/admin";
import { CLINIC_SPECIALTIES, formatFee, WEEKDAY_LABELS } from "@/lib/format";
import { ALLOWED_SLOT_DURATIONS, formatTimeSlot } from "@/lib/slots";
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

const PRESET_AVATARS = [
  { label: "Dental", url: "/images/doctor_dental_female_1795703716458.jpg" },
  { label: "Derm", url: "/images/doctor_dermatology_male_1795703716638.jpg" },
  { label: "Peds", url: "/images/doctor_pediatrics_female_1795703716770.jpg" },
  { label: "Lab", url: "/images/doctor_lab_male_1795703716348.jpg" },
];

export function DoctorsManager({
  initialDoctors,
  settings,
}: {
  initialDoctors: AdminDoctorRow[];
  settings: ClinicSettings;
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  // Tracks only an unsaved newly-uploaded Blob key in this modal session (never deletes saved DB blob on Cancel!)
  const [unsavedBlobKey, setUnsavedBlobKey] = useState<string | null>(null);
  const [timeOffDoctorId, setTimeOffDoctorId] = useState<number | null>(null);
  const [offDateDraft, setOffDateDraft] = useState<string>("");
  const timeOffDoctor =
    timeOffDoctorId !== null
      ? (initialDoctors.find((d) => d.id === timeOffDoctorId) ?? null)
      : null;

  const [form, setForm] = useState({
    id: undefined as number | undefined,
    slug: "",
    nameAr: "",
    nameEn: "",
    specialtyAr: CLINIC_SPECIALTIES[0].ar as string,
    specialtyEn: CLINIC_SPECIALTIES[0].en as string,
    bioAr: "",
    bioEn: "",
    consultationFee: "120",
    followUpFee: "60",
    avatarUrl: PRESET_AVATARS[0].url,
    avatarBlobKey: null as string | null,
    availableDays: [0, 1, 2, 3, 4, 6] as number[],
    workStartTime: "09:00",
    workEndTime: "18:00",
    breakStartTime: "13:00",
    breakEndTime: "16:00",
    slotDurationMinutes: "30",
    isActive: true,
  });

  const closeModalAndCleanup = () => {
    if (unsavedBlobKey) {
      // Best-effort cleanup of an abandoned upload if admin clicked Cancel without saving
      fetch("/api/admin/upload-avatar", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: unsavedBlobKey }),
      }).catch(() => {});
      setUnsavedBlobKey(null);
    }
    setModalOpen(false);
  };

  const openCreate = () => {
    setUnsavedBlobKey(null);
    setForm({
      id: undefined,
      slug: "",
      nameAr: "",
      nameEn: "",
      specialtyAr: CLINIC_SPECIALTIES[0].ar,
      specialtyEn: CLINIC_SPECIALTIES[0].en,
      bioAr: "",
      bioEn: "",
      consultationFee: "120",
      followUpFee: "60",
      avatarUrl: PRESET_AVATARS[0].url,
      avatarBlobKey: null,
      availableDays: [0, 1, 2, 3, 4, 6],
      workStartTime: "09:00",
      workEndTime: "18:00",
      breakStartTime: "13:00",
      breakEndTime: "16:00",
      slotDurationMinutes: "30",
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (doc: AdminDoctorRow) => {
    setUnsavedBlobKey(null);
    setForm({
      id: doc.id,
      slug: doc.slug,
      nameAr: doc.nameAr,
      nameEn: doc.nameEn,
      specialtyAr: doc.specialtyAr,
      specialtyEn: doc.specialtyEn,
      bioAr: doc.bioAr,
      bioEn: doc.bioEn,
      consultationFee: String(doc.consultationFee),
      followUpFee: String(doc.followUpFee),
      avatarUrl: doc.avatarUrl || PRESET_AVATARS[0].url,
      avatarBlobKey: doc.avatarBlobKey ?? null,
      availableDays: doc.availableDays,
      workStartTime: doc.workStartTime,
      workEndTime: doc.workEndTime,
      breakStartTime: doc.breakStartTime ?? "",
      breakEndTime: doc.breakEndTime ?? "",
      slotDurationMinutes: String(doc.slotDurationMinutes),
      isActive: doc.isActive,
    });
    setModalOpen(true);
  };

  const toggleDay = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      availableDays: prev.availableDays.includes(idx)
        ? prev.availableDays.filter((d) => d !== idx)
        : [...prev.availableDays, idx].sort((a, b) => a - b),
    }));
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      // Only auto-replace an unsaved draft upload; saved DB blobs are deleted ONLY on Save!
      if (unsavedBlobKey) {
        fd.append("previousKey", unsavedBlobKey);
      }
      const res = await fetch("/api/admin/upload-avatar", {
        method: "POST",
        body: fd,
      });
      if (!res.ok) throw new Error("Upload failed");
      const uploaded = (await res.json()) as { url: string; key: string };
      setUnsavedBlobKey(uploaded.key);
      setForm((p) => ({
        ...p,
        avatarUrl: uploaded.url,
        avatarBlobKey: uploaded.key,
      }));
      toast.success(
        isAr ? "تم رفع صورة الطبيب إلى السحابة" : "Doctor portrait uploaded",
      );
    } catch {
      toast.error(
        isAr
          ? "فشل رفع الصورة. تأكد من إعداد BLOB_READ_WRITE_TOKEN أو اختر صورة جاهزة."
          : "Upload failed. Check BLOB_READ_WRITE_TOKEN or pick a preset avatar.",
      );
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const [, saveDoctorFormAction, isSavingDoctor] = useActionState(async () => {
    const res = await upsertDoctorAction({
      id: form.id,
      slug: form.slug.trim().toLowerCase(),
      nameAr: form.nameAr,
      nameEn: form.nameEn,
      specialtyAr: form.specialtyAr,
      specialtyEn: form.specialtyEn,
      bioAr: form.bioAr,
      bioEn: form.bioEn,
      consultationFee: Number(form.consultationFee),
      followUpFee: Number(form.followUpFee),
      avatarUrl: form.avatarUrl,
      avatarBlobKey: form.avatarBlobKey,
      availableDays: form.availableDays,
      workStartTime: form.workStartTime,
      workEndTime: form.workEndTime,
      breakStartTime: form.breakStartTime || null,
      breakEndTime: form.breakEndTime || null,
      slotDurationMinutes: Number(form.slotDurationMinutes),
      isActive: form.isActive,
    });

    if (!res.ok) {
      toast.error(res.error ?? "Failed to save doctor");
      return { ok: false };
    }
    toast.success(
      isAr ? "تم حفظ ملف الطبيب وجدول دوامه" : "Doctor profile saved",
    );
    setUnsavedBlobKey(null);
    setModalOpen(false);
    return { ok: true };
  }, null);

  const [, addTimeOffFormAction, isAddingTimeOff] = useActionState(
    async (_prev: unknown, formData: FormData) => {
      if (!timeOffDoctor) return null;
      const res = await addDoctorTimeOffAction({
        doctorId: timeOffDoctor.id,
        offDate: String(formData.get("offDate") ?? ""),
        reasonAr: String(formData.get("reasonAr") ?? "إجازة الطبيب"),
        reasonEn: String(formData.get("reasonEn") ?? "Doctor Leave"),
      });
      if (!res.ok) {
        toast.error(res.error ?? "Failed to add leave date");
        return { ok: false };
      }
      toast.success(isAr ? "تمت إضافة يوم الإجازة" : "Leave date added");
      setOffDateDraft("");
      return { ok: true };
    },
    null,
  );

  const handleDeleteDoctor = (doc: AdminDoctorRow) => {
    if (
      !window.confirm(
        isAr ? `حذف الطبيب «${doc.nameAr}»؟` : `Delete "${doc.nameEn}"?`,
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await deleteDoctorAction(doc.id);
      if (!res.ok) {
        toast.error(res.error ?? "Delete failed");
        return;
      }
      toast.success(isAr ? "تم حذف الطبيب" : "Doctor deleted");
    });
  };

  const handleRemoveTimeOff = (id: number) => {
    startTransition(async () => {
      const res = await deleteDoctorTimeOffAction(id);
      if (!res.ok) {
        toast.error(res.error ?? "Failed");
        return;
      }
      toast.success(isAr ? "تمت إزالة يوم الإجازة" : "Leave date removed");
    });
  };

  const currency = {
    symbolAr: settings.currencySymbolAr,
    symbolEn: settings.currencySymbolEn,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">
            {isAr
              ? "الأطباء وجداول الدوام والإجازات"
              : "Doctors, Schedules & Leave"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAr
              ? "خصّص ساعات العمل ومدة الكشف لكل طبيب وأضف أيام الإجازات الاستثنائية بسهولة"
              : "Configure custom hours, slot durations, fees, portraits, and leave dates per specialist"}
          </p>
        </div>

        <Button onClick={openCreate} className="rounded-xl font-semibold">
          <Plus className="h-4 w-4" />
          <span>{isAr ? "إضافة طبيب جديد" : "Add Specialist"}</span>
        </Button>
      </div>

      {/* Doctors Table */}
      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{isAr ? "الطبيب" : "Specialist"}</TableHead>
                  <TableHead>
                    {isAr ? "الدوام ومدة الكشف" : "Schedule & Duration"}
                  </TableHead>
                  <TableHead>{isAr ? "الرسوم" : "Fees"}</TableHead>
                  <TableHead>
                    {isAr ? "الإجازات القادمة" : "Time-Off"}
                  </TableHead>
                  <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                  <TableHead className="text-end">
                    {isAr ? "إجراءات" : "Actions"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialDoctors.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-border bg-slate-100">
                          <Image
                            src={
                              doc.avatarUrl ||
                              "/images/doctor_dental_female_1795703716458.jpg"
                            }
                            alt={doc.nameEn}
                            fill
                            sizes="44px"
                            className="object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-bold text-foreground">
                            {isAr ? doc.nameAr : doc.nameEn}
                          </p>
                          <p className="text-xs text-primary">
                            {isAr ? doc.specialtyAr : doc.specialtyEn}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="text-xs">
                      <p className="font-mono-tabular font-semibold text-foreground">
                        {formatTimeSlot(doc.workStartTime, locale)} –{" "}
                        {formatTimeSlot(doc.workEndTime, locale)}
                      </p>
                      <p className="text-muted-foreground">
                        {doc.slotDurationMinutes}{" "}
                        {isAr ? "دقيقة / كشف" : "min / slot"} ·{" "}
                        {doc.availableDays.length}{" "}
                        {isAr ? "أيام/أسبوع" : "days/wk"}
                      </p>
                    </TableCell>

                    <TableCell className="text-xs">
                      <p className="font-mono-tabular font-bold text-foreground">
                        {formatFee(doc.consultationFee, currency, locale)}
                      </p>
                      <p className="text-muted-foreground">
                        {isAr ? "مراجعة" : "Follow-up"}:{" "}
                        {formatFee(doc.followUpFee, currency, locale)}
                      </p>
                    </TableCell>

                    <TableCell>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setTimeOffDoctorId(doc.id)}
                        className="h-7 rounded-lg text-xs"
                      >
                        <CalendarOff className="h-3.5 w-3.5 text-amber-600" />
                        <span>
                          {doc.timeOffs.length} {isAr ? "إجازات" : "dates"}
                        </span>
                      </Button>
                    </TableCell>

                    <TableCell>
                      <Badge variant={doc.isActive ? "default" : "secondary"}>
                        {doc.isActive
                          ? isAr
                            ? "نشط"
                            : "Active"
                          : isAr
                            ? "مؤرشف"
                            : "Archived"}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-end">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEdit(doc)}
                          aria-label="Edit doctor"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isPending}
                          onClick={() => handleDeleteDoctor(doc)}
                          aria-label="Delete doctor"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Doctor Upsert Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-bold text-foreground">
                {form.id
                  ? isAr
                    ? "تعديل ملف الطبيب وجدول عمله"
                    : "Edit Doctor & Schedule"
                  : isAr
                    ? "إضافة طبيب جديد"
                    : "Add New Specialist"}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={closeModalAndCleanup}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form action={saveDoctorFormAction} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>{isAr ? "الاسم بالعربية" : "Arabic Name"}</Label>
                  <Input
                    required
                    value={form.nameAr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, nameAr: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{isAr ? "الاسم بالإنجليزية" : "English Name"}</Label>
                  <Input
                    required
                    dir="ltr"
                    value={form.nameEn}
                    onChange={(e) => {
                      const nameEn = e.target.value;
                      setForm((p) => ({
                        ...p,
                        nameEn,
                        slug: p.id
                          ? p.slug
                          : nameEn
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, "-")
                              .replace(/(^-|-$)/g, ""),
                      }));
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Slug (URL)</Label>
                  <Input
                    required
                    dir="ltr"
                    value={form.slug}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, slug: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{isAr ? "التخصص (عربي)" : "Specialty (AR)"}</Label>
                  <Input
                    required
                    value={form.specialtyAr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, specialtyAr: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{isAr ? "التخصص (إنجليزي)" : "Specialty (EN)"}</Label>
                  <Input
                    required
                    dir="ltr"
                    value={form.specialtyEn}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, specialtyEn: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{isAr ? "النبذة التعريفية (عربي)" : "Bio (AR)"}</Label>
                  <textarea
                    required
                    rows={2}
                    value={form.bioAr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bioAr: e.target.value }))
                    }
                    className="w-full rounded-xl border border-input bg-background p-3 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    {isAr ? "النبذة التعريفية (إنجليزي)" : "Bio (EN)"}
                  </Label>
                  <textarea
                    required
                    dir="ltr"
                    rows={2}
                    value={form.bioEn}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bioEn: e.target.value }))
                    }
                    className="w-full rounded-xl border border-input bg-background p-3 text-sm"
                  />
                </div>
              </div>

              {/* Fees + Schedule + Slot Duration */}
              <div className="rounded-2xl border border-border bg-slate-50/70 p-4 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  {isAr
                    ? "الرسوم والدوام المرن ومدة الكشف"
                    : "Fees, Flexible Hours & Consultation Duration"}
                </p>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-xs">
                      {isAr ? "سعر الكشف الجديد" : "New Visit Fee"}
                    </Label>
                    <Input
                      type="number"
                      min={1}
                      dir="ltr"
                      required
                      value={form.consultationFee}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          consultationFee: e.target.value,
                        }))
                      }
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">
                      {isAr ? "سعر المراجعة" : "Follow-Up Fee"}
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      dir="ltr"
                      required
                      value={form.followUpFee}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, followUpFee: e.target.value }))
                      }
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">
                      {isAr ? "مدة الكشف (دقيقة)" : "Slot Duration (min)"}
                    </Label>
                    <select
                      value={form.slotDurationMinutes}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          slotDurationMinutes: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-input bg-white px-3 text-sm"
                    >
                      {ALLOWED_SLOT_DURATIONS.map((m) => (
                        <option key={m} value={m}>
                          {m} {isAr ? "دقيقة" : "minutes"}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="space-y-1">
                    <Label className="text-xs">
                      {isAr ? "بداية الدوام" : "Work Start"}
                    </Label>
                    <Input
                      type="time"
                      dir="ltr"
                      required
                      value={form.workStartTime}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          workStartTime: e.target.value,
                        }))
                      }
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">
                      {isAr ? "نهاية الدوام" : "Work End"}
                    </Label>
                    <Input
                      type="time"
                      dir="ltr"
                      required
                      value={form.workEndTime}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, workEndTime: e.target.value }))
                      }
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">
                      {isAr ? "بداية الاستراحة (اختياري)" : "Break Start"}
                    </Label>
                    <Input
                      type="time"
                      dir="ltr"
                      value={form.breakStartTime}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          breakStartTime: e.target.value,
                        }))
                      }
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">
                      {isAr ? "نهاية الاستراحة (اختياري)" : "Break End"}
                    </Label>
                    <Input
                      type="time"
                      dir="ltr"
                      value={form.breakEndTime}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, breakEndTime: e.target.value }))
                      }
                      className="bg-white"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {isAr ? "أيام العمل الأسبوعية" : "Working Days"}
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAY_LABELS[locale].map((label, idx) => {
                      const active = form.availableDays.includes(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleDay(idx)}
                          className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                            active
                              ? "border-primary bg-primary text-white"
                              : "border-border bg-white text-slate-600"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Avatar Upload (Vercel Blob) or Preset */}
              <div className="space-y-2.5">
                <Label>{isAr ? "صورة الطبيب" : "Doctor Portrait"}</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative h-14 w-14 overflow-hidden rounded-xl border border-border bg-slate-100">
                    <Image
                      src={form.avatarUrl}
                      alt="Preview"
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </div>

                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUploading}
                    onClick={() => fileRef.current?.click()}
                    className="rounded-xl"
                  >
                    {isUploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 text-primary" />
                    )}
                    <span>
                      {isAr ? "رفع صورة من جهازك" : "Upload Custom Portrait"}
                    </span>
                  </Button>

                  <div className="flex items-center gap-1.5">
                    {PRESET_AVATARS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            avatarUrl: preset.url,
                            avatarBlobKey: null,
                          }))
                        }
                        className={`relative h-10 w-10 cursor-pointer overflow-hidden rounded-lg border-2 ${
                          form.avatarUrl === preset.url
                            ? "border-primary"
                            : "border-slate-200"
                        }`}
                      >
                        <Image
                          src={preset.url}
                          alt={preset.label}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isActive: e.target.checked }))
                    }
                  />
                  <span>
                    {isAr
                      ? "نشط ومتاح للحجز في بوابة المرضى"
                      : "Active & visible for booking"}
                  </span>
                </label>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={closeModalAndCleanup}
                  >
                    {isAr ? "إلغاء" : "Cancel"}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSavingDoctor || form.availableDays.length === 0}
                    className="rounded-xl"
                  >
                    {isSavingDoctor && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    <span>{isAr ? "حفظ الطبيب" : "Save Doctor"}</span>
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Time-Off / Leave Modal */}
      {timeOffDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  {isAr
                    ? "إجازات وأيام إغلاق الطبيب"
                    : "Doctor Time-Off & Leave Dates"}
                </h2>
                <p className="text-xs text-primary">
                  {isAr ? timeOffDoctor.nameAr : timeOffDoctor.nameEn}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setTimeOffDoctorId(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form action={addTimeOffFormAction} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">{isAr ? "التاريخ" : "Date"}</Label>
                  <DatePicker
                    name="offDate"
                    value={offDateDraft}
                    onChange={setOffDateDraft}
                    locale={locale}
                    placeholder={isAr ? "اختر يوم الإجازة" : "Pick leave date"}
                    className="w-full"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">
                    {isAr ? "السبب (عربي)" : "Reason (AR)"}
                  </Label>
                  <Input name="reasonAr" defaultValue="إجازة الطبيب" required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">
                    {isAr ? "السبب (إنجليزي)" : "Reason (EN)"}
                  </Label>
                  <Input
                    name="reasonEn"
                    dir="ltr"
                    defaultValue="Doctor Leave"
                    required
                  />
                </div>
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={isAddingTimeOff}
                className="rounded-xl"
              >
                {isAddingTimeOff && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>{isAr ? "إغلاق هذا اليوم للطبيب" : "Block Date"}</span>
              </Button>
            </form>

            <div className="mt-5 space-y-2 border-t border-border pt-4">
              {timeOffDoctor.timeOffs.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  {isAr
                    ? "لا توجد أيام إجازة مسجلة لهذا الطبيب."
                    : "No blocked leave dates for this doctor."}
                </p>
              ) : (
                timeOffDoctor.timeOffs.map((off) => (
                  <div
                    key={off.id}
                    className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs"
                  >
                    <div>
                      <span
                        dir="ltr"
                        className="inline-block font-mono-tabular font-bold text-amber-900"
                      >
                        {off.offDate}
                      </span>{" "}
                      — {isAr ? off.reasonAr : off.reasonEn}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={isPending}
                      onClick={() => handleRemoveTimeOff(off.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
