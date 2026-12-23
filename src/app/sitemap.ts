import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { getActiveDoctors } from "@/data/clinic";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://shifa-clinic-pro.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPaths = ["", "/lookup"];
  let doctorPaths: string[] = [];

  try {
    const doctors = await getActiveDoctors();
    doctorPaths = doctors.map((d) => `/book/${d.slug}`);
  } catch {
    doctorPaths = [];
  }

  return [...staticPaths, ...doctorPaths].flatMap((path) =>
    routing.locales.map((locale) => ({
      url: `${SITE_URL}/${locale}${path}`,
      changeFrequency: "daily" as const,
      priority: path === "" ? 1 : 0.85,
    })),
  );
}
