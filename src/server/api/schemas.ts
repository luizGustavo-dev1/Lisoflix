import { z } from "zod";
import {
  MEDIA_TYPES,
  MONETIZATION_TYPES,
  SORT_OPTIONS,
  type Availability,
  type Genre,
  type Page,
  type Provider,
  type Region,
  type TitleDetails,
  type TitleSummary,
} from "@/domain/catalog";
import type { RadarSnapshot, RadarTitle } from "@/domain/radar";
import { LANGUAGES } from "@/i18n/config";
import { TMDB_MAX_PAGE } from "@/server/tmdb/mappers";

/**
 * Single source of truth for the public API contract.
 *
 * Request schemas validate incoming queries; response schemas exist to
 * generate the OpenAPI document, and `satisfies` checks below make the build
 * fail if they ever drift from the domain types the handlers actually return.
 */

/* ------------------------------- Requests -------------------------------- */

const language = z.enum(LANGUAGES).default("en-US").meta({ description: "Language for titles and overviews." });

const region = z
  .string()
  .regex(/^[A-Za-z]{2}$/, "Must be an ISO 3166-1 alpha-2 country code")
  .transform((value) => value.toUpperCase())
  .default("BR")
  .meta({
    description: "ISO 3166-1 alpha-2 country code. Defaults to Brazil, the catalog the site covers.",
    examples: ["BR"],
  });

const mediaType = z.enum(MEDIA_TYPES).meta({ description: "`movie` or `tv`." });

const page = z.coerce
  .number()
  .int()
  .min(1)
  .max(TMDB_MAX_PAGE)
  .default(1)
  .meta({ description: `Page number (1–${TMDB_MAX_PAGE}).` });

/** Comma-separated list, e.g. `8,119`. */
function csv<T extends z.ZodType>(item: T, description: string) {
  return z
    .string()
    .transform((value) =>
      value
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean),
    )
    .pipe(z.array(item).max(20) as unknown as z.ZodType<z.output<T>[], string[]>)
    .optional()
    .meta({ description });
}

const year = z.coerce.number().int().min(1870).max(2100);

export const regionsQuery = z.object({ language });

export const providersQuery = z.object({ region, language });

export const genresQuery = z.object({ type: mediaType, language });

export const discoverQuery = z
  .object({
    type: mediaType,
    region,
    providers: csv(z.coerce.number().int().positive(), "Provider ids, comma-separated. Matches ANY of them."),
    monetization: csv(z.enum(MONETIZATION_TYPES), "Offer types, comma-separated. Defaults to all."),
    genres: csv(z.coerce.number().int().positive(), "Genre ids, comma-separated. Matches ALL of them."),
    sort: z.enum(SORT_OPTIONS).default("popularity"),
    minRating: z.coerce.number().min(0).max(10).optional().meta({ description: "Minimum average score (0–10)." }),
    yearFrom: year.optional(),
    yearTo: year.optional(),
    page,
    language,
  })
  .refine((query) => !query.yearFrom || !query.yearTo || query.yearFrom <= query.yearTo, {
    message: "yearFrom must be less than or equal to yearTo",
    path: ["yearFrom"],
  });

export const searchQuery = z.object({
  q: z.string().trim().min(1, "Query must not be empty").max(100).meta({ description: "Free-text query." }),
  page,
  language,
});

export const titleParams = z.object({
  type: mediaType,
  id: z.coerce.number().int().positive().meta({ description: "TMDB id." }),
  region,
  language,
});

/* ------------------------------- Responses ------------------------------- */

export const ProviderSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    logoPath: z.string().nullable(),
    priority: z.number().int(),
  })
  .meta({ id: "Provider" }) satisfies z.ZodType<Provider>;

export const RegionSchema = z
  .object({ code: z.string(), englishName: z.string(), nativeName: z.string() })
  .meta({ id: "Region" }) satisfies z.ZodType<Region>;

export const GenreSchema = z
  .object({ id: z.number().int(), name: z.string() })
  .meta({ id: "Genre" }) satisfies z.ZodType<Genre>;

export const TitleSummarySchema = z
  .object({
    id: z.number().int(),
    mediaType: z.enum(MEDIA_TYPES),
    title: z.string(),
    originalTitle: z.string(),
    overview: z.string(),
    releaseDate: z.iso.date().nullable(),
    year: z.number().int().nullable(),
    posterPath: z.string().nullable().meta({ description: "Append to https://image.tmdb.org/t/p/{size}" }),
    backdropPath: z.string().nullable(),
    rating: z.number(),
    voteCount: z.number().int(),
    genreIds: z.array(z.number().int()),
    popularity: z.number(),
  })
  .meta({ id: "TitleSummary" }) satisfies z.ZodType<TitleSummary>;

export const AvailabilitySchema = z
  .object({
    region: z.string(),
    link: z.string().nullable().meta({ description: "JustWatch page for this title and region." }),
    offers: z.object({
      flatrate: z.array(ProviderSchema),
      free: z.array(ProviderSchema),
      ads: z.array(ProviderSchema),
      rent: z.array(ProviderSchema),
      buy: z.array(ProviderSchema),
    }),
  })
  .meta({ id: "Availability" }) satisfies z.ZodType<Availability>;

const PersonSchema = z.object({ id: z.number().int(), name: z.string() });

export const TitleDetailsSchema = TitleSummarySchema.extend({
  tagline: z.string().nullable(),
  genres: z.array(GenreSchema),
  runtimeMinutes: z.number().int().nullable(),
  seasons: z.number().int().nullable(),
  certification: z.string().nullable(),
  creators: z.array(PersonSchema),
  cast: z.array(PersonSchema.extend({ character: z.string().nullable(), profilePath: z.string().nullable() })),
  trailer: z.object({ key: z.string().meta({ description: "YouTube video key." }), name: z.string() }).nullable(),
  availability: AvailabilitySchema,
  streamingRegions: z
    .array(z.string())
    .meta({ description: "Countries where it streams (subscription, free or ads)." }),
  recommendations: z.array(TitleSummarySchema),
}).meta({ id: "TitleDetails" }) satisfies z.ZodType<TitleDetails>;

export const TitlePageSchema = z
  .object({
    page: z.number().int(),
    totalPages: z.number().int(),
    totalResults: z.number().int(),
    items: z.array(TitleSummarySchema),
  })
  .meta({ id: "TitlePage" }) satisfies z.ZodType<Page<TitleSummary>>;

export const ProblemSchema = z
  .object({
    type: z.string(),
    title: z.string(),
    status: z.number().int(),
    detail: z.string().optional(),
    errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  })
  .meta({ id: "Problem", description: "RFC 9457 problem details." });

export const RadarTitleSchema = z
  .object({
    id: z.number().int().meta({ description: "TMDB id." }),
    mediaType: z.enum(MEDIA_TYPES),
    providerId: z.number().int(),
    title: z.string().meta({ description: "Title as shown in Brazil." }),
    originalTitle: z.string(),
    posterPath: z.string().nullable(),
    year: z.number().int().nullable(),
    date: z.string().meta({ description: "Day of the change (YYYY-MM-DD, São Paulo time)." }),
  })
  .meta({ id: "RadarTitle" }) satisfies z.ZodType<RadarTitle>;

export const RadarSnapshotSchema = z
  .object({
    lastRun: z
      .object({ day: z.string(), finishedAt: z.string().nullable(), complete: z.boolean() })
      .nullable()
      .meta({ description: "Latest finished daily snapshot; null until the first one finishes." }),
    since: z.string().nullable().meta({ description: "First day of the 7-day window." }),
    trackingSince: z.string().nullable().meta({ description: "Day of the first finished snapshot." }),
    arrivals: z.array(RadarTitleSchema),
    departures: z.array(RadarTitleSchema).meta({
      description: "Only titles missing from two consecutive complete snapshots.",
    }),
    tracked: z.array(z.object({ providerId: z.number().int(), titles: z.number().int() })),
  })
  .meta({ id: "RadarSnapshot" }) satisfies z.ZodType<RadarSnapshot>;
