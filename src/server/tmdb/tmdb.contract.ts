/**
 * Contract tests against the LIVE TMDB API.
 *
 * They verify that our Zod schemas still match what TMDB actually returns, so
 * upstream drift is caught here instead of in production. Not part of the
 * default suite (needs a token and network): run with `npm run test:contract`.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createTmdbApi, type TmdbApi } from "./api";
import { createTmdbClient } from "./client";

let api: TmdbApi;

beforeAll(() => {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) throw new Error("TMDB_READ_ACCESS_TOKEN is required for contract tests (put it in .env.local).");
  api = createTmdbApi(createTmdbClient({ token }));
});

// Long-lived, well-known titles.
const DUNE_2021 = 438631;
const BREAKING_BAD = 1396;

describe("TMDB contract", () => {
  it("discover movies in Brazil on subscription services", async () => {
    const page = await api.discover({
      mediaType: "movie",
      region: "BR",
      monetization: ["flatrate"],
      language: "pt-BR",
    });
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.totalPages).toBeGreaterThan(1);
    expect(page.items[0]).toMatchObject({ mediaType: "movie", id: expect.any(Number), title: expect.any(String) });
  });

  it("discover TV shows in the US", async () => {
    const page = await api.discover({ mediaType: "tv", region: "US", sort: "rating" });
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.every((item) => item.voteCount >= 200)).toBe(true);
  });

  it("search", async () => {
    const page = await api.search("breaking bad", { language: "pt-BR" });
    expect(page.items.some((item) => item.id === BREAKING_BAD && item.mediaType === "tv")).toBe(true);
  });

  it("providers and regions", async () => {
    const [providers, regions] = await Promise.all([api.providers("movie", "BR", "pt-BR"), api.regions("pt-BR")]);
    expect(providers.length).toBeGreaterThan(5);
    expect(regions.some((region) => region.code === "BR")).toBe(true);
  });

  it("genres", async () => {
    const genres = await api.genres("movie", "pt-BR");
    expect(genres.length).toBeGreaterThan(10);
  });

  it("movie details with every appended resource", async () => {
    const details = await api.details("movie", DUNE_2021, { region: "BR", language: "pt-BR" });
    expect(details).toMatchObject({ id: DUNE_2021, mediaType: "movie", year: 2021 });
    expect(details.runtimeMinutes).toBeGreaterThan(100);
    expect(details.genres.length).toBeGreaterThan(0);
    expect(details.cast.length).toBeGreaterThan(0);
    expect(details.creators.map((person) => person.name)).toContain("Denis Villeneuve");
    expect(details.trailer).not.toBeNull();
    expect(details.recommendations.length).toBeGreaterThan(0);
  });

  it("TV details with every appended resource", async () => {
    const details = await api.details("tv", BREAKING_BAD, { region: "US", language: "en-US" });
    expect(details).toMatchObject({ id: BREAKING_BAD, mediaType: "tv", seasons: 5 });
    expect(details.creators.map((person) => person.name)).toContain("Vince Gilligan");
    expect(details.certification).toBeTruthy();
  });
});
