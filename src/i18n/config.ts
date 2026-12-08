/**
 * Locale configuration. Dependency-free so it can run in `proxy.ts`,
 * Server Components and Client Components alike.
 */

export const LOCALES = ["pt", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "pt";

/** TMDB `language` parameter for each UI locale. */
export const TMDB_LANGUAGE = { pt: "pt-BR", en: "en-US" } as const satisfies Record<Locale, string>;
export const LANGUAGES = Object.values(TMDB_LANGUAGE) as [(typeof TMDB_LANGUAGE)[Locale], ...string[]];
export type Language = (typeof TMDB_LANGUAGE)[Locale];

/** BCP 47 tag used for Intl formatting. */
export const INTL_LOCALE: Record<Locale, string> = { pt: "pt-BR", en: "en-US" };

/**
 * Lisoflix covers the Brazilian streaming catalog: every movie and show
 * available in Brazil, Brazilian or not. The UI language is independent.
 */
export const REGION = "BR";

/** Every locale is pre-rendered at build time. */
export const PRERENDERED = LOCALES.map((lang) => ({ lang }));

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/**
 * Picks the best supported locale from an `Accept-Language` header,
 * honouring q-values (e.g. "en-GB,en;q=0.9,pt;q=0.8").
 */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;

  const ranked = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((param) => param.trim()).find((param) => param.startsWith("q="));
      return { base: tag.toLowerCase().split("-")[0] ?? "", q: q ? Number(q.slice(2)) : 1, index };
    })
    .filter((entry) => entry.base && Number.isFinite(entry.q) && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);

  return ranked.map((entry) => entry.base).find(isLocale) ?? DEFAULT_LOCALE;
}
