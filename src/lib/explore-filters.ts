import { MEDIA_TYPES, MONETIZATION_TYPES, SORT_OPTIONS, type MediaType } from "@/domain/catalog";
import type { ExploreFilters } from "./routes";

/**
 * Explore filters live in the URL so every view can be shared. Parsing is
 * lenient on purpose: a hand-edited or outdated link drops the values it
 * cannot read instead of failing the whole page.
 */

type RawParams = Record<string, string | string[] | undefined> | URLSearchParams;

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

function read(params: RawParams, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

function oneOf<T extends string>(options: readonly T[], value: string | undefined): T | undefined {
  return (options as readonly string[]).includes(value ?? "") ? (value as T) : undefined;
}

function ids(value: string | undefined): number[] {
  const parsed = (value ?? "")
    .split(",")
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);
  return [...new Set(parsed)];
}

function year(value: string | undefined): number | undefined {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= MIN_YEAR && parsed <= MAX_YEAR ? parsed : undefined;
}

export interface ParsedExploreFilters extends ExploreFilters {
  type: MediaType;
}

export function parseExploreFilters(params: RawParams): ParsedExploreFilters {
  const monetization = (read(params, "monetization") ?? "")
    .split(",")
    .filter((value): value is (typeof MONETIZATION_TYPES)[number] => oneOf(MONETIZATION_TYPES, value) !== undefined);
  const minRating = Number(read(params, "minRating"));
  let yearFrom = year(read(params, "yearFrom"));
  let yearTo = year(read(params, "yearTo"));
  if (yearFrom && yearTo && yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom];

  return {
    type: oneOf(MEDIA_TYPES, read(params, "type")) ?? "movie",
    providers: ids(read(params, "providers")),
    monetization: [...new Set(monetization)],
    genres: ids(read(params, "genres")),
    sort: oneOf(SORT_OPTIONS, read(params, "sort")) ?? "popularity",
    minRating: Number.isFinite(minRating) && minRating > 0 && minRating <= 10 ? minRating : undefined,
    yearFrom,
    yearTo,
  };
}

/** How many filters differ from the defaults (shown on the mobile button). */
export function activeFilterCount(filters: ExploreFilters): number {
  return (
    (filters.providers?.length ?? 0) +
    (filters.monetization?.length ?? 0) +
    (filters.genres?.length ?? 0) +
    (filters.minRating ? 1 : 0) +
    (filters.yearFrom || filters.yearTo ? 1 : 0)
  );
}

/** Query string for `/api/v1/discover`, which needs the type and language explicit. Paging is added by the caller. */
export function discoverApiParams(filters: ParsedExploreFilters, language: string): URLSearchParams {
  const params = new URLSearchParams({ type: filters.type, language });
  if (filters.providers?.length) params.set("providers", filters.providers.join(","));
  if (filters.monetization?.length) params.set("monetization", filters.monetization.join(","));
  if (filters.genres?.length) params.set("genres", filters.genres.join(","));
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.minRating) params.set("minRating", String(filters.minRating));
  if (filters.yearFrom) params.set("yearFrom", String(filters.yearFrom));
  if (filters.yearTo) params.set("yearTo", String(filters.yearTo));
  return params;
}

/** Access types a subscriber can watch without paying extra. */
export const INCLUDED_MONETIZATION = ["flatrate", "free", "ads"] as const;

/** Whether the filters show exactly the visitor's services. */
export function isOnlyMine(filters: ExploreFilters, myServiceIds: number[]): boolean {
  const providers = filters.providers ?? [];
  return (
    myServiceIds.length > 0 &&
    providers.length === myServiceIds.length &&
    myServiceIds.every((id) => providers.includes(id))
  );
}

/**
 * Turns "only my services" on (their catalogs, without rentals or purchases)
 * or off (back to every service and access type).
 */
export function withOnlyMine<T extends ExploreFilters>(filters: T, myServiceIds: number[], on: boolean): T {
  return on
    ? { ...filters, providers: [...myServiceIds], monetization: [...INCLUDED_MONETIZATION] }
    : { ...filters, providers: [], monetization: [] };
}
