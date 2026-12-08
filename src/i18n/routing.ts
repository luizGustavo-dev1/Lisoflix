import { isLocale, negotiateLocale } from "./config";

export interface RoutingSignals {
  acceptLanguage?: string | null;
}

/**
 * Where a request without a `/[lang]` prefix should go. Returns null when the
 * path is already localised.
 *
 *   /             → /pt          (Accept-Language pt)
 *   /explore?x=1  → /en/explore  (Accept-Language en)
 *   /pt/radar     → null
 */
export function resolveLocalizedPath(pathname: string, signals: RoutingSignals = {}): string | null {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] && isLocale(segments[0])) return null;
  const locale = negotiateLocale(signals.acceptLanguage);
  return `/${[locale, ...segments].join("/")}`;
}
