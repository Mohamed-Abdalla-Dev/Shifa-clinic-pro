"use client";

import { useActionState } from "react";
import { useLocale } from "next-intl";
import { AlertCircle, Loader2, Lock, Mail, Stethoscope } from "lucide-react";
import { loginAction, type LoginActionState } from "@/actions/auth";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: LoginActionState = {};

export function LoginForm({ redirectTo = "/admin" }: { redirectTo?: string }) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";

  const [state, formAction, isPending] = useActionState(
    async (
      prevState: LoginActionState,
      formData: FormData,
    ): Promise<LoginActionState> => {
      const result = await loginAction(prevState, formData);
      if (result.ok && result.redirectUrl) {
        window.location.assign(result.redirectUrl);
      }
      return result;
    },
    initialState,
  );

  const isRedirecting = Boolean(state.ok);

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-white p-8 shadow-sm">
      <div className="mb-7 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-white shadow-sm">
          <Stethoscope className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-foreground">
          {isAr
            ? "بوابة الاستقبال وإدارة العيادة"
            : "Clinic Staff & Reception Sign In"}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {isAr
            ? "أدخل بيانات حساب العيادة لإدارة المواعيد والطابور والأطباء"
            : "Sign in to manage daily queue, bookings, doctors, and patients"}
        </p>
      </div>

      <form action={formAction} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="redirectTo" value={redirectTo} />

        <div className="space-y-1.5">
          <Label htmlFor="login-email">
            {isAr ? "البريد الإلكتروني" : "Email Address"}
          </Label>
          <div className="relative" dir="ltr">
            <Mail className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="admin@shifa.clinic"
              className="ps-9"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="login-password">
            {isAr ? "كلمة المرور" : "Password"}
          </Label>
          <div className="relative" dir="ltr">
            <Lock className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="login-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="ps-9"
            />
          </div>
        </div>

        {state.error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{state.error}</span>
          </div>
        )}

        <Button
          type="submit"
          disabled={isPending || isRedirecting}
          className="mt-2 h-11 w-full rounded-xl font-semibold"
        >
          {isPending || isRedirecting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{isAr ? "جاري الدخول..." : "Signing in..."}</span>
            </>
          ) : (
            <span>{isAr ? "تسجيل الدخول" : "Sign In"}</span>
          )}
        </Button>
      </form>

      <div className="mt-6 text-center">
        <Link
          href="/"
          className="text-xs font-medium text-muted-foreground transition hover:text-primary"
        >
          {isAr ? "← العودة إلى صفحة حجز المرضى" : "← Back to Patient Portal"}
        </Link>
      </div>
    </div>
  );
}
