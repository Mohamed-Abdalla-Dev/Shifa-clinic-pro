import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { Cairo, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { routing } from "@/i18n/routing";
import "../globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://shifa-clinic-pro.vercel.app";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "عيادة الشفاء الذكية | Shifa Smart Clinic",
    template: "%s | Shifa Smart Clinic",
  },
  description:
    "Smart bilingual medical clinic booking platform with real-time slot locking, QR tickets, WhatsApp reminders, and reception queue management.",
  openGraph: {
    type: "website",
    siteName: "Shifa Smart Clinic",
    images: [{ url: "/images/hero_clinic_lobby_1795703715863.jpg" }],
  },
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const messages = await getMessages();
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${jakarta.variable} ${cairo.variable} antialiased`}
    >
      <body className="flex min-h-screen flex-col bg-background text-foreground">
        <NextIntlClientProvider messages={messages}>
          {children}
          <Toaster
            position={dir === "rtl" ? "top-left" : "top-right"}
            richColors
          />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
