"use client";

import { useState } from "react";
import { ar as arLocale, enUS } from "date-fns/locale";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import { addDaysToYMD } from "@/lib/slots";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

function ymdToDate(ymd: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return undefined;
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function dateToYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(ymd: string, locale: AppLocale): string {
  const dt = ymdToDate(ymd);
  if (!dt) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-LY" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(dt);
}

interface DatePickerProps {
  value: string; // "YYYY-MM-DD" or ""
  onChange: (nextYmd: string) => void;
  locale: AppLocale;
  placeholder?: string;
  name?: string;
  showStepButtons?: boolean;
  baseDateForStep?: string;
  className?: string;
}

export function DatePicker({
  value,
  onChange,
  locale,
  placeholder,
  name,
  showStepButtons = false,
  baseDateForStep,
  className = "",
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const isAr = locale === "ar";
  const selectedDate = ymdToDate(value);

  const handleStep = (delta: number) => {
    const anchor =
      /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? value
        : (baseDateForStep ?? dateToYmd(new Date()));
    onChange(addDaysToYMD(anchor, delta));
  };

  return (
    <div className={`inline-flex items-center gap-1 ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}

      {showStepButtons && (
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={() => handleStep(-1)}
          aria-label={isAr ? "اليوم السابق" : "Previous day"}
          title={isAr ? "اليوم السابق" : "Previous day"}
          className="h-9 w-8 shrink-0 rounded-lg"
        >
          {isAr ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </Button>
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              className="h-9 flex-1 justify-start gap-2 rounded-lg bg-white px-3 text-xs font-medium text-foreground hover:border-primary/60"
            >
              <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate tabular-nums">
                {value
                  ? formatDisplayDate(value, locale)
                  : (placeholder ?? (isAr ? "اختر التاريخ..." : "Pick a date..."))}
              </span>
            </Button>
          }
        />

        <PopoverContent align={isAr ? "end" : "start"} className="w-auto p-1">
          <Calendar
            mode="single"
            dir={isAr ? "rtl" : "ltr"}
            locale={isAr ? arLocale : enUS}
            captionLayout="dropdown"
            startMonth={new Date(2024, 0)}
            endMonth={new Date(2030, 11)}
            selected={selectedDate}
            defaultMonth={selectedDate ?? ymdToDate(baseDateForStep ?? "") ?? new Date()}
            onSelect={(day) => {
              if (!day) return;
              onChange(dateToYmd(day));
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>

      {showStepButtons && (
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={() => handleStep(1)}
          aria-label={isAr ? "اليوم التالي" : "Next day"}
          title={isAr ? "اليوم التالي" : "Next day"}
          className="h-9 w-8 shrink-0 rounded-lg"
        >
          {isAr ? (
            <ChevronLeft className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </Button>
      )}
    </div>
  );
}
