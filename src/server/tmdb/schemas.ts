import { z } from "zod";

/**
 * Zod schemas for the subset of TMDB's wire format we consume.
 *
 * Only the fields we use are declared; unknown keys are stripped. Fields that
 * TMDB sometimes omits or nulls get defaults, so the mappers never have to
 * guess.
 */

/**
 * An array that drops (and reports) malformed items instead of failing the
 * whole response. One broken title should not blank out a page of 20.
 */
function lenientArray<T extends z.ZodType>(item: T) {
  return z.array(z.unknown()).transform((values) => {
    const parsed: z.output<T>[] = [];
    let dropped = 0;
    for (const value of values) {
      const result = item.safeParse(value);
      if (result.success) parsed.push(result.data);
      else dropped++;
    }
    if (dropped > 0 && process.env.NODE_ENV !== "test") {
      console.warn(`[tmdb] dropped ${dropped} malformed list item(s)`);
    }
    return parsed;
  });
}

const movieSummary = z.object({
  id: z.number().int(),
  title: z.string(),
  original_title: z.string(),
  overview: z.string().default(""),
  release_date: z.string().nullish(),
  poster_path: z.string().nullish(),
  backdrop_path: z.string().nullish(),
  vote_average: z.number().default(0),
  vote_count: z.number().int().default(0),
  genre_ids: z.array(z.number().int()).default([]),
  popularity: z.number().default(0),
});

const tvSummary = z.object({
  id: z.number().int(),
  name: z.string(),
  original_name: z.string(),
  overview: z.string().default(""),
  first_air_date: z.string().nullish(),
  poster_path: z.string().nullish(),
  backdrop_path: z.string().nullish(),
  vote_average: z.number().default(0),
  vote_count: z.number().int().default(0),
  genre_ids: z.array(z.number().int()).default([]),
  popularity: z.number().default(0),
});

export type TmdbMovieSummary = z.output<typeof movieSummary>;
export type TmdbTvSummary = z.output<typeof tvSummary>;

function paginated<T extends z.ZodType>(item: T) {
  return z.object({
    page: z.number().int(),
    total_pages: z.number().int(),
    total_results: z.number().int(),
    results: lenientArray(item),
  });
}

export const movieListSchema = paginated(movieSummary);
export const tvListSchema = paginated(tvSummary);

/** /search/multi mixes movies, TV shows and people, tagged by `media_type`. */
export const multiSearchSchema = paginated(
  z.discriminatedUnion("media_type", [
    movieSummary.extend({ media_type: z.literal("movie") }),
    tvSummary.extend({ media_type: z.literal("tv") }),
    z.object({ media_type: z.literal("person"), id: z.number().int() }),
  ]),
);

const provider = z.object({
  provider_id: z.number().int(),
  provider_name: z.string(),
  logo_path: z.string().nullish(),
  display_priority: z.number().int().default(Number.MAX_SAFE_INTEGER),
});

export type TmdbProvider = z.output<typeof provider>;

export const providerListSchema = z.object({
  results: lenientArray(provider),
});

export const regionListSchema = z.object({
  results: lenientArray(
    z.object({
      iso_3166_1: z.string().length(2),
      english_name: z.string(),
      native_name: z.string(),
    }),
  ),
});

const offers = z.array(provider).default([]);

export const titleProvidersSchema = z.object({
  id: z.number().int(),
  results: z.record(
    z.string(),
    z.object({
      link: z.string().nullish(),
      flatrate: offers,
      free: offers,
      ads: offers,
      rent: offers,
      buy: offers,
    }),
  ),
});

export type TmdbRegionOffers = z.output<typeof titleProvidersSchema>["results"][string];

/** Error body TMDB returns on failures, e.g. `{ status_code: 7, status_message: "Invalid API key" }`. */
export const errorBodySchema = z.object({
  status_code: z.number().int().optional(),
  status_message: z.string().optional(),
});
