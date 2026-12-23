import { notFound } from "next/navigation";
import { locale as getRootLocale } from "next/root-params";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing, type AppLocale } from "./routing";

/**
 * Next.js 16 native root-params locale resolution — ZERO deprecated `setRequestLocale`!
 */
export default getRequestConfig(async ({ locale }) => {
  let resolvedLocale: AppLocale;

  if (hasLocale(routing.locales, locale)) {
    resolvedLocale = locale;
  } else {
    const rootLocale = await getRootLocale();
    if (!hasLocale(routing.locales, rootLocale)) {
      notFound();
    }
    resolvedLocale = rootLocale;
  }

  return {
    locale: resolvedLocale,
    messages: (await import(`../../messages/${resolvedLocale}.json`)).default,
  };
});
