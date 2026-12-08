import { describe, expect, it } from "vitest";
import { activeFilterCount, discoverApiParams, isOnlyMine, parseExploreFilters, withOnlyMine } from "./explore-filters";
import { exploreSearchParams } from "./routes";

describe("parseExploreFilters", () => {
  it("defaults to popular movies with no filters", () => {
    expect(parseExploreFilters({})).toEqual({
      type: "movie",
      providers: [],
      monetization: [],
      genres: [],
      sort: "popularity",
      minRating: undefined,
      yearFrom: undefined,
      yearTo: undefined,
    });
  });

  it("reads every filter from search params", () => {
    const filters = parseExploreFilters(
      new URLSearchParams(
        "type=tv&providers=8,337&monetization=flatrate,free&genres=18&sort=rating&minRating=7&yearFrom=2010&yearTo=2019",
      ),
    );
    expect(filters).toEqual({
      type: "tv",
      providers: [8, 337],
      monetization: ["flatrate", "free"],
      genres: [18],
      sort: "rating",
      minRating: 7,
      yearFrom: 2010,
      yearTo: 2019,
    });
  });

  it("drops values it cannot read instead of failing", () => {
    const filters = parseExploreFilters({
      type: "book",
      providers: "8,abc,-1,8",
      monetization: "flatrate,stolen",
      sort: "random",
      minRating: "11",
      yearFrom: "1700",
    });
    expect(filters).toMatchObject({
      type: "movie",
      providers: [8],
      monetization: ["flatrate"],
      sort: "popularity",
      minRating: undefined,
      yearFrom: undefined,
    });
  });

  it("swaps an inverted year range and takes the first of repeated params", () => {
    expect(parseExploreFilters({ yearFrom: "2020", yearTo: "2000", genres: ["12", "18"] })).toMatchObject({
      yearFrom: 2000,
      yearTo: 2020,
      genres: [12],
    });
  });

  it("round-trips through the URL builder", () => {
    const filters = parseExploreFilters(
      new URLSearchParams("type=tv&providers=8&genres=18,35&minRating=8&yearFrom=2020"),
    );
    expect(parseExploreFilters(exploreSearchParams(filters))).toEqual(filters);
  });
});

describe("activeFilterCount", () => {
  it("counts each selected value, a rating and a year range", () => {
    expect(activeFilterCount({})).toBe(0);
    expect(activeFilterCount({ providers: [8, 337], genres: [18], minRating: 7, yearFrom: 2000, yearTo: 2009 })).toBe(
      5,
    );
  });
});

describe("discoverApiParams", () => {
  it("spells out the type and language for the API", () => {
    const params = discoverApiParams(parseExploreFilters({ providers: "8" }), "pt-BR");
    expect(Object.fromEntries(params)).toEqual({
      type: "movie",
      language: "pt-BR",
      providers: "8",
      sort: "popularity",
    });
  });
});

describe("only my services", () => {
  const mine = [8, 337];

  it("is active only when the services match the saved ones exactly", () => {
    expect(isOnlyMine({ providers: [337, 8] }, mine)).toBe(true);
    expect(isOnlyMine({ providers: [8] }, mine)).toBe(false);
    expect(isOnlyMine({ providers: [8, 337, 119] }, mine)).toBe(false);
    expect(isOnlyMine({ providers: [] }, [])).toBe(false);
  });

  it("filters to the saved services without rentals, and back", () => {
    const base = parseExploreFilters({ genres: "18" });
    const on = withOnlyMine(base, mine, true);
    expect(on).toMatchObject({ providers: [8, 337], monetization: ["flatrate", "free", "ads"], genres: [18] });
    expect(withOnlyMine(on, mine, false)).toMatchObject({ providers: [], monetization: [], genres: [18] });
  });
});
