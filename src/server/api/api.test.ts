import { describe, expect, it } from "vitest";
import { TmdbHttpError, TmdbNetworkError } from "@/server/tmdb/errors";
import { parseQuery, toProblemResponse, ValidationError } from "./http";
import { buildOpenApiDocument } from "./openapi";
import { discoverQuery, searchQuery, titleParams } from "./schemas";

const url = (query: string) => new URL(`https://lisoflix.test/api?${query}`);

describe("query schemas", () => {
  it("parses a full discover query", () => {
    expect(
      parseQuery(
        discoverQuery,
        url(
          "type=tv&region=br&providers=8,%20119&monetization=flatrate,rent&genres=18&sort=rating&minRating=7.5&yearFrom=2010&yearTo=2020&page=3&language=pt-BR",
        ),
      ),
    ).toEqual({
      type: "tv",
      region: "BR",
      providers: [8, 119],
      monetization: ["flatrate", "rent"],
      genres: [18],
      sort: "rating",
      minRating: 7.5,
      yearFrom: 2010,
      yearTo: 2020,
      page: 3,
      language: "pt-BR",
    });
  });

  it("applies defaults", () => {
    expect(parseQuery(discoverQuery, url("type=movie&region=US"))).toEqual({
      type: "movie",
      region: "US",
      sort: "popularity",
      page: 1,
      language: "en-US",
    });
  });

  it.each([
    ["unknown type", "type=film&region=BR", "type"],
    ["bad region", "type=movie&region=BRA", "region"],
    ["page beyond TMDB limit", "type=movie&region=BR&page=501", "page"],
    ["inverted year range", "type=movie&region=BR&yearFrom=2020&yearTo=2010", "yearFrom"],
    ["unknown monetization", "type=movie&region=BR&monetization=pirate", "monetization.0"],
    ["non-numeric provider", "type=movie&region=BR&providers=netflix", "providers.0"],
  ])("rejects %s", (_label, query, path) => {
    try {
      parseQuery(discoverQuery, url(query));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).issues.map((issue) => issue.path.join("."))).toContain(path);
    }
  });

  it("trims search queries and rejects blank ones", () => {
    expect(parseQuery(searchQuery, url("q=%20%20duna%20")).q).toBe("duna");
    expect(() => parseQuery(searchQuery, url("q=%20%20"))).toThrow(ValidationError);
  });

  it("merges path params into the title query", () => {
    expect(parseQuery(titleParams, url("region=br"), { type: "movie", id: "438631" })).toMatchObject({
      type: "movie",
      id: 438631,
      region: "BR",
    });
  });
});

describe("toProblemResponse", () => {
  async function body(response: Response) {
    return { ...(await response.json()), status: response.status, contentType: response.headers.get("content-type") };
  }

  it("turns validation errors into 400 with per-field errors", async () => {
    const error = (() => {
      try {
        parseQuery(discoverQuery, url("type=movie&region=brazil"));
      } catch (e) {
        return e;
      }
    })();
    const result = await body(toProblemResponse(error));
    expect(result).toMatchObject({ status: 400, contentType: "application/problem+json" });
    expect(result.errors).toEqual([expect.objectContaining({ path: "region" })]);
  });

  it.each([
    ["TMDB 404", new TmdbHttpError("/x", 404, 34, "not found"), 404],
    ["TMDB 401 (bad token) is hidden as 502", new TmdbHttpError("/x", 401, 7, "Invalid API key"), 502],
    ["TMDB 503", new TmdbHttpError("/x", 503, null, null), 503],
    ["network failure", new TmdbNetworkError("/x", true, new Error("timeout")), 503],
    ["unknown error", new Error("boom"), 500],
  ])("maps %s", async (_label, error, status) => {
    const result = await body(toProblemResponse(error));
    expect(result.status).toBe(status);
    expect(JSON.stringify(result)).not.toMatch(/Invalid API key|boom|timeout/);
  });

  it("classifies errors that lost their class crossing a cache boundary", async () => {
    const recreated = Object.assign(new Error("TMDB 404 on /movie/1"), { name: "TmdbHttpError", status: 404 });
    expect((await body(toProblemResponse(recreated))).status).toBe(404);

    const withoutStatus = Object.assign(new Error("network"), { name: "TmdbNetworkError" });
    expect((await body(toProblemResponse(withoutStatus))).status).toBe(503);
  });
});

describe("OpenAPI document", () => {
  const doc = buildOpenApiDocument();

  it("documents every public endpoint", () => {
    expect(Object.keys(doc.paths).sort()).toEqual([
      "/api/v1/discover",
      "/api/v1/genres",
      "/api/v1/providers",
      "/api/v1/radar",
      "/api/v1/regions",
      "/api/v1/search",
      "/api/v1/titles/{type}/{id}",
    ]);
  });

  it("derives parameters from the validation schemas", () => {
    const params = doc.paths["/api/v1/discover"].get.parameters;
    const byName = Object.fromEntries(params.map((param) => [param.name, param]));
    expect(byName.type).toMatchObject({ in: "query", required: true, schema: { enum: ["movie", "tv"] } });
    expect(byName.page).toMatchObject({ required: false, schema: { default: 1, maximum: 500 } });
    expect(byName.providers.description).toMatch(/ANY/);
  });

  it("splits title path and query parameters", () => {
    const params = doc.paths["/api/v1/titles/{type}/{id}"].get.parameters;
    expect(params.filter((param) => param.in === "path").map((param) => param.name)).toEqual(["type", "id"]);
    expect(params.filter((param) => param.in === "query").map((param) => param.name)).toEqual(["region", "language"]);
  });

  it("resolves every $ref to a component", () => {
    const refs = [...JSON.stringify(doc).matchAll(/"\$ref":"#\/components\/schemas\/(\w+)"/g)].map((match) => match[1]);
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) expect(doc.components.schemas).toHaveProperty(ref!);
  });
});
