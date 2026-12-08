import { notFound } from "next/navigation";
import { lang } from "next/root-params";
import en from "./dictionaries/en";
import pt from "./dictionaries/pt";
import { INTL_LOCALE, isLocale, REGION, TMDB_LANGUAGE, type Locale } from "./config";

/**
 * Server-side access to the current locale, read from the root route param
 * (`/[lang]/…`) so no component needs it as a prop.
 */

const dictionaries = { en, pt } as const;

export interface RequestContext {
  locale: Locale;
  /** Uppercase ISO code, as TMDB expects. Always Brazil. */
  region: string;
  language: (typeof TMDB_LANGUAGE)[Locale];
  intlLocale: string;
  /** URL prefix for internal links, e.g. "/pt". */
  base: string;
}

export async function getRequestContext(): Promise<RequestContext> {
  const locale = await lang();
  if (!isLocale(locale)) notFound();

  return {
    locale,
    region: REGION,
    language: TMDB_LANGUAGE[locale],
    intlLocale: INTL_LOCALE[locale],
    base: `/${locale}`,
  };
}

export async function getDictionary() {
  const { locale } = await getRequestContext();
  return dictionaries[locale];
}
