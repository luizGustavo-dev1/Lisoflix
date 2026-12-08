import type {
  Availability,
  Genre,
  MediaType,
  MonetizationType,
  Page,
  Provider,
  Region,
  RegionCode,
  SortOption,
  TitleDetails,
  TitleSummary,
} from "@/domain/catalog";
import type { QueryParams, TmdbClient } from "./client";
import { mapAvailability, mapMovie, mapMovieDetails, mapPage, mapProvider, mapTv, mapTvDetails } from "./mappers";
import {
  genreListSchema,
  movieDetailsSchema,
  movieListSchema,
  multiSearchSchema,
  providerListSchema,
  regionListSchema,
  titleProvidersSchema,
  tvDetailsSchema,
  tvListSchema,
} from "./schemas";

export interface DiscoverOptions {
  mediaType: MediaType;
  region: RegionCode;
  /** Provider ids; a title matches if it is on ANY of them. */
  providers?: number[];
  /** Defaults to every monetization type. */
  monetization?: MonetizationType[];
  /** Genre ids; a title must have ALL of them. */
  genres?: number[];
  sort?: SortOption;
  minRating?: number;
  yearFrom?: number;
  yearTo?: number;
  page?: number;
  /** BCP 47 tag used by TMDB for titles and overviews, e.g. "pt-BR". */
  language?: string;
}

/**
 * Minimum votes when sorting by rating; otherwise a title with a single 10/10
 * vote would top every list.
 */
export const MIN_VOTES_FOR_RATING_SORT = 200;

/** TMDB names the date fields differently for movies and TV. */
const DATE_FIELD: Record<MediaType, string> = {
  movie: "primary_release_date",
  tv: "first_air_date",
};

export function buildDiscoverParams(options: DiscoverOptions): QueryParams {
  const { mediaType, sort = "popularity" } = options;
  const dateField = DATE_FIELD[mediaType];

  const sortBy: Record<SortOption, string> = {
    popularity: "popularity.desc",
    rating: "vote_average.desc",
    newest: `${dateField}.desc`,
  };

  return {
    watch_region: options.region,
    with_watch_providers: options.providers?.join("|"),
    with_watch_monetization_types: (options.monetization ?? ["flatrate", "free", "ads", "rent", "buy"]).join("|"),
    with_genres: options.genres?.join(","),
    sort_by: sortBy[sort],
    "vote_average.gte": options.minRating,
    "vote_count.gte": sort === "rating" ? MIN_VOTES_FOR_RATING_SORT : undefined,
    [`${dateField}.gte`]: options.yearFrom ? `${options.yearFrom}-01-01` : undefined,
    [`${dateField}.lte`]: options.yearTo ? `${options.yearTo}-12-31` : undefined,
    include_adult: false,
    page: options.page ?? 1,
    language: options.language,
  };
}

/**
 * Typed, domain-level access to the TMDB endpoints the app uses.
 * Every function returns domain types from `@/domain/catalog`, never TMDB shapes.
 */
export function createTmdbApi(client: TmdbClient) {
  return {
    async discover(options: DiscoverOptions): Promise<Page<TitleSummary>> {
      const params = buildDiscoverParams(options);
      if (options.mediaType === "movie") {
        return mapPage(await client.get("/discover/movie", movieListSchema, params), mapMovie);
      }
      return mapPage(await client.get("/discover/tv", tvListSchema, params), mapTv);
    },

    /**
     * One page of a service's subscription catalog, for the Radar snapshot.
     * Sorted by original title rather than popularity: popularity shifts
     * while we page through thousands of titles, which would skip some.
     */
    async catalogPage(
      mediaType: MediaType,
      providerId: number,
      options: { region: RegionCode; page: number; language?: string },
    ): Promise<Page<TitleSummary>> {
      const params = {
        ...buildDiscoverParams({ mediaType, providers: [providerId], monetization: ["flatrate"], ...options }),
        sort_by: mediaType === "movie" ? "original_title.asc" : "original_name.asc",
      };
      if (mediaType === "movie") {
        return mapPage(await client.get("/discover/movie", movieListSchema, params), mapMovie);
      }
      return mapPage(await client.get("/discover/tv", tvListSchema, params), mapTv);
    },

    /** Movies and TV shows matching a free-text query; people are left out. */
    async search(query: string, options: { page?: number; language?: string } = {}): Promise<Page<TitleSummary>> {
      const raw = await client.get("/search/multi", multiSearchSchema, {
        query: query.trim(),
        page: options.page ?? 1,
        language: options.language,
        include_adult: false,
      });
      return mapPage(raw, (item) => {
        if (item.media_type === "movie") return mapMovie(item);
        if (item.media_type === "tv") return mapTv(item);
        return null;
      });
    },

    /** Streaming services available for a media type in a region, most prominent first. */
    async providers(mediaType: MediaType, region: RegionCode, language?: string): Promise<Provider[]> {
      const raw = await client.get(`/watch/providers/${mediaType}`, providerListSchema, {
        watch_region: region,
        language,
      });
      return raw.results.map(mapProvider).sort((a, b) => a.priority - b.priority);
    },

    /** Countries where TMDB has watch-provider data, sorted by English name. */
    async regions(language?: string): Promise<Region[]> {
      const raw = await client.get("/watch/providers/regions", regionListSchema, { language });
      return raw.results
        .map((region) => ({
          code: region.iso_3166_1,
          englishName: region.english_name,
          nativeName: region.native_name,
        }))
        .sort((a, b) => a.englishName.localeCompare(b.englishName));
    },

    /**
     * Full details for one title in one region: credits, trailer, age rating,
     * availability and recommendations, fetched in a single TMDB request.
     */
    async details(
      mediaType: MediaType,
      id: number,
      options: { region: RegionCode; language?: string },
    ): Promise<TitleDetails> {
      const { region, language } = options;
      const videoLanguages = [...new Set([language?.split("-")[0], "en"].filter(Boolean)), "null"].join(",");
      const common = { language, include_video_language: videoLanguages };

      if (mediaType === "movie") {
        const raw = await client.get(`/movie/${id}`, movieDetailsSchema, {
          ...common,
          append_to_response: "credits,videos,recommendations,watch/providers,release_dates",
        });
        return mapMovieDetails(raw, region, language);
      }

      const raw = await client.get(`/tv/${id}`, tvDetailsSchema, {
        ...common,
        append_to_response: "credits,videos,recommendations,watch/providers,content_ratings",
      });
      return mapTvDetails(raw, region, language);
    },

    async genres(mediaType: MediaType, language?: string): Promise<Genre[]> {
      const raw = await client.get(`/genre/${mediaType}/list`, genreListSchema, { language });
      return raw.genres;
    },

    /** Where one title can be watched in one region. Empty offers when it is not available there. */
    async availability(mediaType: MediaType, id: number, region: RegionCode): Promise<Availability> {
      const raw = await client.get(`/${mediaType}/${id}/watch/providers`, titleProvidersSchema);
      return mapAvailability(region, raw.results[region]);
    },
  };
}

export type TmdbApi = ReturnType<typeof createTmdbApi>;
