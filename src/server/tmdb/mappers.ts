import {
  MONETIZATION_TYPES,
  type Availability,
  type CastMember,
  type Page,
  type Provider,
  type RegionCode,
  type TitleDetails,
  type TitleSummary,
  type Trailer,
} from "@/domain/catalog";
import type {
  TmdbMovieDetails,
  TmdbMovieSummary,
  TmdbProvider,
  TmdbRegionOffers,
  TmdbTvDetails,
  TmdbTvSummary,
} from "./schemas";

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

type TmdbVideo = TmdbMovieDetails["videos"]["results"][number];

/**
 * Picks the most relevant YouTube trailer: official trailers in the UI
 * language first, then any trailer, then teasers. Returns null rather than a
 * random clip (featurettes, bloopers) when nothing fits.
 */
export function pickTrailer(videos: TmdbVideo[], language: string | undefined): Trailer | null {
  const lang = language?.split("-")[0];
  const score = (video: TmdbVideo) =>
    (video.type === "Trailer" ? 4 : 0) + (video.official ? 2 : 0) + (lang && video.iso_639_1 === lang ? 1 : 0);

  const best = videos
    .filter((video) => video.site === "YouTube" && (video.type === "Trailer" || video.type === "Teaser"))
    .sort((a, b) => score(b) - score(a))[0];

  return best ? { key: best.key, name: best.name } : null;
}

/** Theatrical (3) and digital (4) releases carry the most meaningful rating. */
const PREFERRED_RELEASE_TYPES = [3, 4, 5, 6, 2, 1];

export function movieCertification(details: TmdbMovieDetails, region: RegionCode): string | null {
  const release = details.release_dates.results.find((entry) => entry.iso_3166_1 === region);
  const rated = release?.release_dates.filter((date) => date.certification.trim() !== "") ?? [];
  rated.sort((a, b) => PREFERRED_RELEASE_TYPES.indexOf(a.type) - PREFERRED_RELEASE_TYPES.indexOf(b.type));
  return rated[0]?.certification.trim() ?? null;
}

export function tvCertification(details: TmdbTvDetails, region: RegionCode): string | null {
  const rating = details.content_ratings.results.find((entry) => entry.iso_3166_1 === region)?.rating.trim();
  return rating || null;
}

const MAX_CAST = 12;
const MAX_RECOMMENDATIONS = 12;

function mapCast(details: TmdbMovieDetails | TmdbTvDetails): CastMember[] {
  return [...details.credits.cast]
    .sort((a, b) => a.order - b.order)
    .slice(0, MAX_CAST)
    .map((member) => ({
      id: member.id,
      name: member.name,
      character: member.character?.trim() || null,
      profilePath: member.profile_path ?? null,
    }));
}

function sharedDetails(details: TmdbMovieDetails | TmdbTvDetails, region: RegionCode, language?: string) {
  return {
    tagline: details.tagline?.trim() || null,
    genres: details.genres,
    cast: mapCast(details),
    trailer: pickTrailer(details.videos.results, language),
    availability: mapAvailability(region, details["watch/providers"].results[region]),
    streamingRegions: Object.entries(details["watch/providers"].results)
      .filter(([, offers]) => offers.flatrate.length + offers.free.length + offers.ads.length > 0)
      .map(([code]) => code)
      .sort(),
  };
}

export function mapMovieDetails(details: TmdbMovieDetails, region: RegionCode, language?: string): TitleDetails {
  return {
    ...mapMovie(details),
    ...sharedDetails(details, region, language),
    genreIds: details.genres.map((genre) => genre.id),
    runtimeMinutes: details.runtime || null,
    seasons: null,
    certification: movieCertification(details, region),
    creators: details.credits.crew.filter((member) => member.job === "Director").map(({ id, name }) => ({ id, name })),
    recommendations: (details.recommendations?.results ?? []).slice(0, MAX_RECOMMENDATIONS).map(mapMovie),
  };
}

export function mapTvDetails(details: TmdbTvDetails, region: RegionCode, language?: string): TitleDetails {
  return {
    ...mapTv(details),
    ...sharedDetails(details, region, language),
    genreIds: details.genres.map((genre) => genre.id),
    runtimeMinutes: details.episode_run_time[0] ?? null,
    seasons: details.number_of_seasons ?? null,
    certification: tvCertification(details, region),
    creators: details.created_by.map(({ id, name }) => ({ id, name })),
    recommendations: (details.recommendations?.results ?? []).slice(0, MAX_RECOMMENDATIONS).map(mapTv),
  };
}

export function mapAvailability(region: RegionCode, offers: TmdbRegionOffers | undefined): Availability {
  const mapped = Object.fromEntries(
    MONETIZATION_TYPES.map((type) => [type, (offers?.[type] ?? []).map(mapProvider).sort(byPriority)]),
  ) as Availability["offers"];

  return { region, link: offers?.link ?? null, offers: mapped };
}
