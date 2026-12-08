import {
  MONETIZATION_TYPES,
  type Availability,
  type Page,
  type Provider,
  type RegionCode,
  type TitleSummary,
} from "@/domain/catalog";
import type { TmdbMovieSummary, TmdbProvider, TmdbRegionOffers, TmdbTvSummary } from "./schemas";

/**
 * TMDB's /discover endpoints refuse `page > 500`, yet `total_pages` can be
 * much larger. Clamping here keeps "load more" honest in the UI.
 */
export const TMDB_MAX_PAGE = 500;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** TMDB uses "" for unknown dates; normalise to null and validate shape. */
function normaliseDate(value: string | null | undefined): string | null {
  return value && ISO_DATE.test(value) ? value : null;
}

function yearOf(date: string | null): number | null {
  return date ? Number(date.slice(0, 4)) : null;
}

export function mapMovie(movie: TmdbMovieSummary): TitleSummary {
  const releaseDate = normaliseDate(movie.release_date);
  return {
    id: movie.id,
    mediaType: "movie",
    title: movie.title,
    originalTitle: movie.original_title,
    overview: movie.overview,
    releaseDate,
    year: yearOf(releaseDate),
    posterPath: movie.poster_path ?? null,
    backdropPath: movie.backdrop_path ?? null,
    rating: movie.vote_average,
    voteCount: movie.vote_count,
    genreIds: movie.genre_ids,
    popularity: movie.popularity,
  };
}

export function mapTv(show: TmdbTvSummary): TitleSummary {
  const releaseDate = normaliseDate(show.first_air_date);
  return {
    id: show.id,
    mediaType: "tv",
    title: show.name,
    originalTitle: show.original_name,
    overview: show.overview,
    releaseDate,
    year: yearOf(releaseDate),
    posterPath: show.poster_path ?? null,
    backdropPath: show.backdrop_path ?? null,
    rating: show.vote_average,
    voteCount: show.vote_count,
    genreIds: show.genre_ids,
    popularity: show.popularity,
  };
}

export function mapPage<In, Out>(
  raw: { page: number; total_pages: number; total_results: number; results: In[] },
  mapItem: (item: In) => Out | null,
): Page<Out> {
  return {
    page: raw.page,
    totalPages: Math.min(raw.total_pages, TMDB_MAX_PAGE),
    totalResults: raw.total_results,
    items: raw.results.map(mapItem).filter((item): item is Out => item !== null),
  };
}

export function mapProvider(provider: TmdbProvider): Provider {
  return {
    id: provider.provider_id,
    name: provider.provider_name,
    logoPath: provider.logo_path ?? null,
    priority: provider.display_priority,
  };
}

const byPriority = (a: Provider, b: Provider) => a.priority - b.priority;

export function mapAvailability(region: RegionCode, offers: TmdbRegionOffers | undefined): Availability {
  const mapped = Object.fromEntries(
    MONETIZATION_TYPES.map((type) => [type, (offers?.[type] ?? []).map(mapProvider).sort(byPriority)]),
  ) as Availability["offers"];

  return { region, link: offers?.link ?? null, offers: mapped };
}
