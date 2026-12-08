import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import type {
  Genre,
  MediaType,
  Page,
  Provider,
  Region,
  RegionCode,
  TitleDetails,
  TitleSummary,
} from "@/domain/catalog";
import { getTmdb, TmdbHttpError, type DiscoverOptions } from "@/server/tmdb";

/**
 * Cached read model of the catalog.
 *
 * Both Server Components and the public `/api/v1` call these functions, so a
 * page render and an API request for the same data share one cache entry and
 * one upstream TMDB call. Lifetimes follow how often each kind of data changes
 * upstream. Arguments must be serialisable: they form the cache key.
 */

export async function getRegions(language: string): Promise<Region[]> {
  "use cache";
  cacheLife("weeks");
  cacheTag("tmdb", "tmdb:regions");
  return getTmdb().regions(language);
}

export async function getGenres(mediaType: MediaType, language: string): Promise<Genre[]> {
  "use cache";
  cacheLife("weeks");
  cacheTag("tmdb", "tmdb:genres");
  return getTmdb().genres(mediaType, language);
}

/**
 * Streaming services in a region, merged across movies and TV (TMDB lists
 * them separately) and ordered by regional prominence.
 */
export async function getProviders(region: RegionCode, language: string): Promise<Provider[]> {
  "use cache";
  cacheLife("days");
  cacheTag("tmdb", "tmdb:providers", `tmdb:providers:${region}`);

  const tmdb = getTmdb();
  const [movie, tv] = await Promise.all([
    tmdb.providers("movie", region, language),
    tmdb.providers("tv", region, language),
  ]);

  const merged = new Map<number, Provider>();
  for (const provider of [...movie, ...tv]) {
    const existing = merged.get(provider.id);
    if (!existing || provider.priority < existing.priority) merged.set(provider.id, provider);
  }
  return [...merged.values()].sort((a, b) => a.priority - b.priority);
}

export async function discoverTitles(options: DiscoverOptions): Promise<Page<TitleSummary>> {
  "use cache";
  cacheLife("hours");
  cacheTag("tmdb", "tmdb:discover", `tmdb:discover:${options.region}`);
  return getTmdb().discover(options);
}

export async function searchTitles(query: string, page: number, language: string): Promise<Page<TitleSummary>> {
  "use cache";
  cacheLife("hours");
  cacheTag("tmdb", "tmdb:search");
  return getTmdb().search(query, { page, language });
}

/**
 * Returns null for unknown titles instead of throwing: errors lose their class
 * when they cross a `use cache` boundary, and a "not found" is a cacheable
 * answer anyway (briefly, so a title added upstream shows up soon).
 */
export async function getTitleDetails(
  mediaType: MediaType,
  id: number,
  region: RegionCode,
  language: string,
): Promise<TitleDetails | null> {
  "use cache";
  cacheTag("tmdb", `tmdb:title:${mediaType}:${id}`);
  try {
    const details = await getTmdb().details(mediaType, id, { region, language });
    cacheLife("hours");
    return details;
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof TmdbHttpError && error.isNotFound) {
      cacheLife("minutes");
      return null;
    }
    throw error;
  }
}
