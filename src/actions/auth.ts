"use server";

import { cookies, headers } from "next/headers";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { routing, type AppLocale } from "@/i18n/routing";

export interface LoginActionState {
  ok?: boolean;
  error?: string;
  redirectUrl?: string;
}

export interface LogoutActionState {
  ok?: boolean;
  error?: string;
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
  redirectTo: z.string().optional(),
  locale: z.string().optional(),
});

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const rawLocale = String(formData.get("locale") ?? "ar");
  const locale: AppLocale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : "ar";
  const isAr = locale === "ar";

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    redirectTo: formData.get("redirectTo") ?? undefined,
    locale,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: isAr
        ? "يرجى إدخال بريد إلكتروني وكلمة مرور صحيحة"
        : "Please enter a valid email and password",
    };
  }

  // Open-redirect guard: reject protocol-relative "//evil.com" paths!
  const target =
    parsed.data.redirectTo &&
    parsed.data.redirectTo.startsWith("/") &&
    !parsed.data.redirectTo.startsWith("//")
      ? parsed.data.redirectTo
      : "/admin";

  try {
    const res = await auth.api.signInEmail({
      body: {
        email: parsed.data.email,
        password: parsed.data.password,
      },
      headers: await headers(),
    });

    const role = (res.user as { role?: string }).role;
    if (role !== "admin" && role !== "staff") {
      await auth.api.signOut({ headers: await headers() }).catch(() => {});
      return {
        ok: false,
        error: isAr
          ? "هذا الحساب لا يملك صلاحية الدخول لبوابة العيادة"
          : "This account does not have clinic staff permissions",
      };
    }
  } catch {
    return {
      ok: false,
      error: isAr
        ? "البريد الإلكتروني أو كلمة المرور غير صحيحة"
        : "Invalid email or password",
    };
  }

  return {
    ok: true,
    redirectUrl: `/${locale}${target}`,
  };
}

export async function logoutAction(): Promise<LogoutActionState> {
  try {
    await auth.api.signOut({
      headers: await headers(),
    });
  } catch {
    // Still clear cookies below even if session already expired
  }

  const cookieStore = await cookies();
  cookieStore.delete("better-auth.session_token");
  cookieStore.delete("__Secure-better-auth.session_token");
  cookieStore.delete("better-auth.session_data");
  cookieStore.delete("__Secure-better-auth.session_data");

  return { ok: true };
}
