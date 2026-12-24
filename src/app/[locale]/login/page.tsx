import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type AppLocale } from "@/i18n/routing";
import { redirect } from "@/i18n/navigation";
import { getServerSession } from "@/lib/auth-guard";
import { LoginForm } from "@/components/auth/LoginForm";
import { Skeleton } from "@/components/ui/skeleton";

async function LoginContent({
  locale,
  searchParams,
}: {
  locale: AppLocale;
  searchParams: Promise<{ redirect?: string }>;
}) {
  const [sp, session] = await Promise.all([searchParams, getServerSession()]);
  const safeRedirect =
    sp.redirect && sp.redirect.startsWith("/") && !sp.redirect.startsWith("//")
      ? sp.redirect
      : "/admin";

  const role = session?.user.role;
  if (session && (role === "admin" || role === "staff")) {
    redirect({ href: safeRedirect, locale });
  }

  return <LoginForm redirectTo={safeRedirect} />;
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <Suspense
        fallback={
          <Skeleton className="h-[420px] w-full max-w-md rounded-2xl" />
        }
      >
        <LoginContent locale={locale} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
