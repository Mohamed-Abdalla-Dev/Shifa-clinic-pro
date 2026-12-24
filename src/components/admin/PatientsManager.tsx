"use client";

import { useActionState, useState } from "react";
import { useLocale } from "next-intl";
import { Eye, Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import type { ClinicSettings } from "@/db/schema";
import type { AdminPatientRow } from "@/data/admin";
import { updatePatientNotesAction } from "@/actions/admin";
import { APPOINTMENT_STATUS_META, formatFee } from "@/lib/format";
import { formatTimeSlot } from "@/lib/slots";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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

export function PatientsManager({
  initialPatients,
  settings,
}: {
  initialPatients: AdminPatientRow[];
  settings: ClinicSettings;
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [notesDraft, setNotesDraft] = useState("");

  const selectedPatient =
    selectedId !== null
      ? (initialPatients.find((p) => p.id === selectedId) ?? null)
      : null;

  const openPatient = (p: AdminPatientRow) => {
    setSelectedId(p.id);
    setNotesDraft(p.receptionNotes);
  };

  const [, saveNotesAction, isSaving] = useActionState(async () => {
    if (!selectedPatient) return null;
    const res = await updatePatientNotesAction({
      patientId: selectedPatient.id,
      receptionNotes: notesDraft,
    });
    if (!res.ok) {
      toast.error(res.error ?? "Failed to save notes");
      return { ok: false };
    }
    toast.success(isAr ? "تم حفظ ملاحظات ملف المريض" : "Patient notes saved");
    return { ok: true };
  }, null);

  const visible = initialPatients.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.fullName.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q) ||
      p.normalizedPhone.includes(q.replace(/\D/g, "") || "__none__")
    );
  });

  const currency = {
    symbolAr: settings.currencySymbolAr,
    symbolEn: settings.currencySymbolEn,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">
            {isAr ? "سجل المرضى وتاريخ الزيارات" : "Patients Directory"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAr
              ? "فهرس تلقائي لكل مريض برقم هاتفه يعرض زياراته ومعدل التزامه وملاحظات الاستقبال"
              : "Auto-indexed patient profiles with full visit history, attendance score, and notes"}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isAr ? "بحث بالاسم أو الهاتف..." : "Search name or phone..."
            }
            className="bg-white ps-9"
          />
        </div>
      </div>

      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardContent className="p-0">
          {visible.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              {isAr
                ? "لا توجد ملفات مرضى مطابقة."
                : "No matching patient records."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{isAr ? "اسم المريض" : "Patient"}</TableHead>
                    <TableHead>{isAr ? "الهاتف" : "Phone"}</TableHead>
                    <TableHead>{isAr ? "عدد الزيارات" : "Visits"}</TableHead>
                    <TableHead>{isAr ? "عدم حضور" : "No-Shows"}</TableHead>
                    <TableHead>{isAr ? "آخر موعد" : "Last Visit"}</TableHead>
                    <TableHead className="text-end">
                      {isAr ? "الملف" : "Profile"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((patient) => {
                    const noShows = patient.appointments.filter(
                      (a) => a.status === "no_show",
                    ).length;
                    const lastVisit = patient.appointments[0];

                    return (
                      <TableRow key={patient.id}>
                        <TableCell>
                          <p className="font-semibold text-foreground">
                            {patient.fullName}
                          </p>
                          {patient.receptionNotes && (
                            <p className="max-w-xs truncate text-xs text-muted-foreground">
                              {patient.receptionNotes}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <span
                            dir="ltr"
                            className="inline-block font-mono-tabular text-xs font-medium"
                          >
                            {patient.phone}
                          </span>
                        </TableCell>
                        <TableCell className="font-mono-tabular font-bold">
                          {patient.appointments.length}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              noShows > 0
                                ? "border-orange-200 bg-orange-50 text-orange-800"
                                : "border-emerald-200 bg-emerald-50 text-emerald-800"
                            }
                          >
                            {noShows}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {lastVisit ? (
                            <span
                              dir="ltr"
                              className="inline-block font-mono-tabular"
                            >
                              {lastVisit.appointmentDate}
                            </span>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell className="text-end">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openPatient(patient)}
                            className="h-8 rounded-lg text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>{isAr ? "عرض السجل" : "History"}</span>
                          </Button>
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

      {/* Patient History & Notes Modal */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {selectedPatient.fullName}
                </h2>
                <p className="text-xs text-muted-foreground">
                  <span dir="ltr" className="inline-block font-mono-tabular">
                    {selectedPatient.phone}
                  </span>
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

            <form action={saveNotesAction} className="mb-6 space-y-2.5">
              <Label className="text-xs font-bold">
                {isAr
                  ? "ملاحظات الاستقبال الدائمة عن المريض (حساسية، تفضيلات...)"
                  : "Persistent Reception Notes (Allergies, Preferences...)"}
              </Label>
              <textarea
                rows={2}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full rounded-xl border border-input bg-slate-50 p-3 text-sm"
              />
              <Button
                type="submit"
                size="sm"
                disabled={isSaving}
                className="rounded-xl"
              >
                {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isAr ? "حفظ الملاحظات" : "Save Notes"}</span>
              </Button>
            </form>

            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-foreground">
                {isAr
                  ? `سجل الزيارات (${selectedPatient.appointments.length})`
                  : `Visit History (${selectedPatient.appointments.length})`}
              </h3>
              {selectedPatient.appointments.map((appt) => (
                <div
                  key={appt.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-foreground">
                      {isAr
                        ? appt.doctorNameArSnapshot
                        : appt.doctorNameEnSnapshot}{" "}
                      <span className="font-normal text-muted-foreground">
                        (
                        {isAr
                          ? appt.specialtyArSnapshot
                          : appt.specialtyEnSnapshot}
                        )
                      </span>
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      <span
                        dir="ltr"
                        className="inline-block font-mono-tabular"
                      >
                        {appt.bookingRef}
                      </span>{" "}
                      ·{" "}
                      <span
                        dir="ltr"
                        className="inline-block font-mono-tabular"
                      >
                        {appt.appointmentDate}
                      </span>{" "}
                      · {formatTimeSlot(appt.timeSlot, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular font-bold">
                      {formatFee(appt.feeSnapshot, currency, locale)}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        APPOINTMENT_STATUS_META[appt.status].badgeClass
                      }
                    >
                      {APPOINTMENT_STATUS_META[appt.status][locale]}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
