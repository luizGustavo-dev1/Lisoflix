import type { MetadataRoute } from "next";
import { LOCALES } from "@/i18n/config";
import { SITE_URL } from "@/lib/site-url";

/** The browsable sections, in every language. Title pages are reached through them. */
const SECTIONS = [
  { path: "", changeFrequency: "daily", priority: 1 },
  { path: "/explore", changeFrequency: "daily", priority: 0.8 },
  { path: "/radar", changeFrequency: "daily", priority: 0.8 },
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return SECTIONS.flatMap((section) =>
    LOCALES.map((locale) => ({
      url: `${SITE_URL}/${locale}${section.path}`,
      changeFrequency: section.changeFrequency,
      priority: section.priority,
      alternates: {
        languages: Object.fromEntries(LOCALES.map((other) => [other, `${SITE_URL}/${other}${section.path}`])),
      },
    })),
  );
}
