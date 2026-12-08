/**
 * Domain model for the catalog.
 *
 * These types are what the rest of the app (API routes, UI) talks in. They
 * are deliberately decoupled from TMDB's wire format: TMDB uses different field names for movies and TV shows,
 * snake_case, empty strings for missing dates, etc. The mapping lives in
 * `src/server/tmdb/mappers.ts`, so a change on TMDB's side touches one file.
 */

export const MEDIA_TYPES = ["movie", "tv"] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

/** How a title is offered by a provider (TMDB/JustWatch terminology). */
export const MONETIZATION_TYPES = ["flatrate", "free", "ads", "rent", "buy"] as const;
export type MonetizationType = (typeof MONETIZATION_TYPES)[number];

export const SORT_OPTIONS = ["popularity", "rating", "newest"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

/** ISO 3166-1 alpha-2 country code, e.g. "BR", "US". */
export type RegionCode = string;

export interface TitleSummary {
  id: number;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  overview: string;
  /** ISO date (YYYY-MM-DD) or null when TMDB has no date. */
  releaseDate: string | null;
  year: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  /** 0–10 average user score. */
  rating: number;
  voteCount: number;
  genreIds: number[];
  popularity: number;
}

export interface Page<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  items: T[];
}

export interface Provider {
  id: number;
  name: string;
  logoPath: string | null;
  /** Lower means more prominent in the given region. */
  priority: number;
}

export interface Region {
  code: RegionCode;
  englishName: string;
  nativeName: string;
}

export interface Genre {
  id: number;
  name: string;
}

export interface Person {
  id: number;
  name: string;
}

export interface CastMember extends Person {
  character: string | null;
  profilePath: string | null;
}

export interface Trailer {
  /** YouTube video key. */
  key: string;
  name: string;
}

export interface TitleDetails extends TitleSummary {
  tagline: string | null;
  genres: Genre[];
  runtimeMinutes: number | null;
  /** TV only. */
  seasons: number | null;
  /** Age rating for the requested region, e.g. "14" (BR) or "PG-13" (US). */
  certification: string | null;
  /** Directors for movies, creators for TV shows. */
  creators: Person[];
  cast: CastMember[];
  trailer: Trailer | null;
  availability: Availability;
  /** Countries where the title is included in a subscription, free or with ads. */
  streamingRegions: RegionCode[];
  recommendations: TitleSummary[];
}

/** Where a single title can be watched in a single region. */
export interface Availability {
  region: RegionCode;
  /** JustWatch deep link for this title/region, when available. */
  link: string | null;
  offers: Record<MonetizationType, Provider[]>;
}
