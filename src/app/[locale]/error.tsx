"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";

export default function GlobalLocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useLocale();
  const isAr = locale === "ar";

  useEffect(() => {
    console.error("Unhandled Application Error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-16">
      <Card className="w-full max-w-md p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          {isAr ? "حدث خطأ غير متوقع" : "Something Went Wrong"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {isAr
            ? "تعذر إتمام العملية حالياً. قد يكون هناك انقطاع مؤقت في الاتصال بقاعدة البيانات."
            : "We could not complete your request right now. There may be a temporary connection issue."}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button type="button" onClick={() => reset()}>
            <RotateCcw className="h-4 w-4" />
            <span>{isAr ? "إعادة المحاولة" : "Try Again"}</span>
          </Button>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {isAr ? "الصفحة الرئيسية" : "Home Page"}
          </Link>
        </div>
      </Card>
    </div>
  );
}
