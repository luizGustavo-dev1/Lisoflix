import { z } from "zod";
import {
  AvailabilitySchema,
  discoverQuery,
  GenreSchema,
  genresQuery,
  ProblemSchema,
  ProviderSchema,
  providersQuery,
  RadarSnapshotSchema,
  RadarTitleSchema,
  RegionSchema,
  regionsQuery,
  searchQuery,
  TitleDetailsSchema,
  titleParams,
  TitlePageSchema,
  TitleSummarySchema,
} from "./schemas";

/**
 * Builds the OpenAPI 3.1 document from the same Zod schemas the handlers use
 * to validate requests, so documentation cannot drift from behaviour.
 */

type JsonSchema = Record<string, unknown>;

const COMPONENTS = [
  ProviderSchema,
  RegionSchema,
  GenreSchema,
  TitleSummarySchema,
  AvailabilitySchema,
  TitleDetailsSchema,
  TitlePageSchema,
  RadarTitleSchema,
  RadarSnapshotSchema,
  ProblemSchema,
];

const ref = (id: string) => ({ $ref: `#/components/schemas/${id}` });

function toSchema(schema: z.ZodType): JsonSchema {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { io: "output", unrepresentable: "any" }) as JsonSchema;
  return rest;
}

function componentSchemas() {
  const registry = z.registry<{ id: string }>();
  for (const schema of COMPONENTS) {
    const id = z.globalRegistry.get(schema)?.id;
    if (!id) throw new Error("Every component schema needs a meta id");
    registry.add(schema, { id });
  }
  const { schemas } = z.toJSONSchema(registry, {
    io: "output",
    unrepresentable: "any",
    uri: (id) => `#/components/schemas/${id}`,
  });
  return Object.fromEntries(
    Object.entries(schemas).map(([id, schema]) => {
      const { $schema: _ignored, ...rest } = schema as JsonSchema;
      return [id, rest];
    }),
  );
}

/** Turns a Zod object (or refined object) into OpenAPI parameters. */
function parameters(schema: z.ZodType, location: "query" | "path", only?: string[]) {
  const json = toSchema(schema) as { properties?: Record<string, JsonSchema>; required?: string[] };
  return Object.entries(json.properties ?? {})
    .filter(([name]) => !only || only.includes(name))
    .map(([name, property]) => {
      const { description, ...propertySchema } = property;
      return {
        name,
        in: location,
        required: location === "path" || (json.required?.includes(name) && propertySchema.default === undefined),
        ...(description ? { description } : {}),
        schema: propertySchema,
      };
    });
}

const problemResponses = {
  "400": { description: "Invalid parameters", content: { "application/problem+json": { schema: ref("Problem") } } },
  "503": {
    description: "Catalog provider unavailable",
    content: { "application/problem+json": { schema: ref("Problem") } },
  },
};

function ok(description: string, schema: JsonSchema) {
  return { "200": { description, content: { "application/json": { schema } } }, ...problemResponses };
}

export function buildOpenApiDocument(serverUrl?: string) {
  const titlePathOnly = ["type", "id"];
  const titleQueryOnly = ["region", "language"];

  return {
    openapi: "3.1.0",
    info: {
      title: "Lisoflix API",
      version: "1.0.0",
      description:
        "Movies and TV shows available on streaming services in Brazil, and what arrived and left each day. " +
        "Data from TMDB (https://www.themoviedb.org) and JustWatch. " +
        "This product uses the TMDB API but is not endorsed or certified by TMDB.",
    },
    servers: serverUrl ? [{ url: serverUrl }] : undefined,
    tags: [{ name: "Catalog" }, { name: "Radar" }, { name: "Reference data" }],
    paths: {
      "/api/v1/discover": {
        get: {
          tags: ["Catalog"],
          summary: "Discover titles on streaming",
          parameters: parameters(discoverQuery, "query"),
          responses: ok("A page of titles", ref("TitlePage")),
        },
      },
      "/api/v1/search": {
        get: {
          tags: ["Catalog"],
          summary: "Search movies and TV shows",
          parameters: parameters(searchQuery, "query"),
          responses: ok("A page of titles", ref("TitlePage")),
        },
      },
      "/api/v1/titles/{type}/{id}": {
        get: {
          tags: ["Catalog"],
          summary: "Title details and where to watch it",
          parameters: [
            ...parameters(titleParams, "path", titlePathOnly),
            ...parameters(titleParams, "query", titleQueryOnly),
          ],
          responses: {
            ...ok("Title details", ref("TitleDetails")),
            "404": {
              description: "Unknown title",
              content: { "application/problem+json": { schema: ref("Problem") } },
            },
          },
        },
      },
      "/api/v1/radar": {
        get: {
          tags: ["Radar"],
          summary: "What arrived and left on the big services in Brazil, last 7 days",
          description:
            "Built from a daily snapshot of each service's subscription catalog. " +
            "A title counts as gone only after two consecutive complete snapshots without it.",
          responses: ok("The latest Radar", ref("RadarSnapshot")),
        },
      },
      "/api/v1/providers": {
        get: {
          tags: ["Reference data"],
          summary: "Streaming services in a region",
          parameters: parameters(providersQuery, "query"),
          responses: ok("Providers, most prominent first", { type: "array", items: ref("Provider") }),
        },
      },
      "/api/v1/regions": {
        get: {
          tags: ["Reference data"],
          summary: "Countries with availability data",
          parameters: parameters(regionsQuery, "query"),
          responses: ok("Regions", { type: "array", items: ref("Region") }),
        },
      },
      "/api/v1/genres": {
        get: {
          tags: ["Reference data"],
          summary: "Genres",
          parameters: parameters(genresQuery, "query"),
          responses: ok("Genres", { type: "array", items: ref("Genre") }),
        },
      },
    },
    components: { schemas: componentSchemas() },
  };
}
