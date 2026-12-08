import type { MediaType, MonetizationType, SortOption } from "@/domain/catalog";

/**
 * Typed builders for internal URLs. Every page lives under `/[lang]`,
 * passed in as `base` (e.g. "/pt").
 */

export interface ExploreFilters {
  type?: MediaType;
  providers?: number[];
  monetization?: MonetizationType[];
  genres?: number[];
  sort?: SortOption;
  minRating?: number;
  yearFrom?: number;
  yearTo?: number;
}

export function exploreSearchParams(filters: ExploreFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.type && filters.type !== "movie") params.set("type", filters.type);
  if (filters.providers?.length) params.set("providers", filters.providers.join(","));
  if (filters.monetization?.length) params.set("monetization", filters.monetization.join(","));
  if (filters.genres?.length) params.set("genres", filters.genres.join(","));
  if (filters.sort && filters.sort !== "popularity") params.set("sort", filters.sort);
  if (filters.minRating) params.set("minRating", String(filters.minRating));
  if (filters.yearFrom) params.set("yearFrom", String(filters.yearFrom));
  if (filters.yearTo) params.set("yearTo", String(filters.yearTo));
  return params;
}

export const routes = {
  home: (base: string) => base,
  explore: (base: string, filters: ExploreFilters = {}) => {
    const query = exploreSearchParams(filters).toString();
    return `${base}/explore${query ? `?${query}` : ""}`;
  },
  title: (base: string, mediaType: MediaType, id: number) => `${base}/title/${mediaType}/${id}`,
  search: (base: string, query?: string) => `${base}/search${query ? `?q=${encodeURIComponent(query)}` : ""}`,
  radar: (base: string) => `${base}/radar`,
  /** Same page in another locale: swaps the first path segment. */
  switchLocale: (pathname: string, search: string, locale: string) => {
    const rest = pathname.split("/").filter(Boolean).slice(1);
    return `/${[locale, ...rest].join("/")}${search}`;
  },
};
