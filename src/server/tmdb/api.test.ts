import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { TEST_TMDB_BASE_URL, TEST_TMDB_TOKEN, tmdbUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { buildDiscoverParams, createTmdbApi, MIN_VOTES_FOR_RATING_SORT } from "./api";
import { createTmdbClient } from "./client";
import { TMDB_MAX_PAGE } from "./mappers";

const api = createTmdbApi(
  createTmdbClient({ token: TEST_TMDB_TOKEN, baseUrl: TEST_TMDB_BASE_URL, sleep: async () => {} }),
);

function captureQuery(path: string) {
  const captured: { params?: URLSearchParams } = {};
  server.use(
    http.get(tmdbUrl(path), ({ request }) => {
      captured.params = new URL(request.url).searchParams;
      return HttpResponse.json({ page: 1, total_pages: 1, total_results: 0, results: [] });
    }),
  );
  return captured;
}

describe("buildDiscoverParams", () => {
  it("applies sensible defaults", () => {
    expect(buildDiscoverParams({ mediaType: "movie", region: "BR" })).toMatchObject({
      watch_region: "BR",
      with_watch_monetization_types: "flatrate|free|ads|rent|buy",
      sort_by: "popularity.desc",
      include_adult: false,
      page: 1,
    });
  });

  it("ORs providers, ANDs genres and filters by year with the movie date field", () => {
    expect(
      buildDiscoverParams({
        mediaType: "movie",
        region: "US",
        providers: [8, 119],
        genres: [35, 10749],
        monetization: ["flatrate"],
        yearFrom: 2010,
        yearTo: 2019,
        minRating: 7,
      }),
    ).toMatchObject({
      with_watch_providers: "8|119",
      with_genres: "35,10749",
      with_watch_monetization_types: "flatrate",
      "primary_release_date.gte": "2010-01-01",
      "primary_release_date.lte": "2019-12-31",
      "vote_average.gte": 7,
    });
  });

  it("uses TV date fields for TV shows", () => {
    const params = buildDiscoverParams({ mediaType: "tv", region: "BR", sort: "newest", yearFrom: 2020 });
    expect(params).toMatchObject({ sort_by: "first_air_date.desc", "first_air_date.gte": "2020-01-01" });
    expect(params).not.toHaveProperty("primary_release_date.gte");
  });

  it("requires a minimum vote count when sorting by rating", () => {
    expect(buildDiscoverParams({ mediaType: "movie", region: "BR", sort: "rating" })).toMatchObject({
      sort_by: "vote_average.desc",
      "vote_count.gte": MIN_VOTES_FOR_RATING_SORT,
    });
    expect(buildDiscoverParams({ mediaType: "movie", region: "BR" })["vote_count.gte"]).toBeUndefined();
  });
});

describe("createTmdbApi", () => {
  describe("discover", () => {
    it("maps movies to the domain model", async () => {
      const page = await api.discover({ mediaType: "movie", region: "BR" });

      expect(page.items[0]).toEqual({
        id: 438631,
        mediaType: "movie",
        title: "Duna",
        originalTitle: "Dune",
        overview: "Paul Atreides leads nomadic tribes in a battle to control the desert planet Arrakis.",
        releaseDate: "2021-09-15",
        year: 2021,
        posterPath: "/poster-1.jpg",
        backdropPath: "/backdrop-1.jpg",
        rating: 7.8,
        voteCount: 12_345,
        genreIds: [878, 12],
        popularity: 210.5,
      });
    });

    it("normalises missing dates and images to null", async () => {
      const page = await api.discover({ mediaType: "movie", region: "BR" });

      expect(page.items[1]).toMatchObject({ releaseDate: null, year: null, posterPath: null, backdropPath: null });
    });

    it("drops malformed items instead of failing the page", async () => {
      const page = await api.discover({ mediaType: "movie", region: "BR" });

      expect(page.items).toHaveLength(2);
    });

    it(`clamps totalPages to TMDB's hard limit of ${TMDB_MAX_PAGE}`, async () => {
      const page = await api.discover({ mediaType: "movie", region: "BR" });

      expect(page).toMatchObject({ page: 1, totalPages: TMDB_MAX_PAGE, totalResults: 16_231 });
    });

    it("maps TV shows through /discover/tv", async () => {
      const page = await api.discover({ mediaType: "tv", region: "BR", page: 2 });

      expect(page).toMatchObject({ page: 2, totalPages: 3 });
      expect(page.items[0]).toMatchObject({
        id: 1396,
        mediaType: "tv",
        title: "Breaking Bad",
        releaseDate: "2008-01-20",
        year: 2008,
      });
    });

    it("sends the built params to TMDB", async () => {
      const captured = captureQuery("/discover/tv");

      await api.discover({ mediaType: "tv", region: "AR", providers: [8], language: "es-AR" });

      expect(captured.params?.get("watch_region")).toBe("AR");
      expect(captured.params?.get("with_watch_providers")).toBe("8");
      expect(captured.params?.get("language")).toBe("es-AR");
    });
  });

  describe("search", () => {
    it("returns movies and TV shows, leaving people out", async () => {
      const page = await api.search("bad");

      expect(page.items.map((item) => [item.mediaType, item.id])).toEqual([
        ["movie", 438631],
        ["tv", 1396],
      ]);
    });

    it("trims the query", async () => {
      const captured = captureQuery("/search/multi");

      await api.search("  duna  ");

      expect(captured.params?.get("query")).toBe("duna");
    });
  });

  it("lists providers most prominent first", async () => {
    const providers = await api.providers("movie", "BR");

    expect(providers.map((p) => p.name)).toEqual(["Netflix", "Max", "Amazon Prime Video"]);
    expect(providers[0]).toEqual({ id: 8, name: "Netflix", logoPath: "/netflix.jpg", priority: 1 });
  });

  it("lists regions alphabetically", async () => {
    const regions = await api.regions();

    expect(regions.map((r) => r.code)).toEqual(["AR", "BR", "US"]);
    expect(regions[1]).toEqual({ code: "BR", englishName: "Brazil", nativeName: "Brasil" });
  });

  describe("availability", () => {
    it("groups offers by monetization type, sorted by prominence", async () => {
      const availability = await api.availability("movie", 438631, "BR");

      expect(availability.region).toBe("BR");
      expect(availability.link).toContain("locale=BR");
      expect(availability.offers.flatrate.map((p) => p.name)).toEqual(["Netflix", "Max"]);
      expect(availability.offers.rent.map((p) => p.name)).toEqual(["Apple TV"]);
      expect(availability.offers.buy).toEqual([]);
    });

    it("returns empty offers when the title is not available in the region", async () => {
      const availability = await api.availability("movie", 438631, "JP");

      expect(availability).toEqual({
        region: "JP",
        link: null,
        offers: { flatrate: [], free: [], ads: [], rent: [], buy: [] },
      });
    });
  });
});
