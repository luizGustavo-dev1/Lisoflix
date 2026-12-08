import { describe, expect, it } from "vitest";
import { mapMovieDetails, mapTvDetails, pickTrailer } from "./mappers";
import { movieDetailsSchema, tvDetailsSchema } from "./schemas";

const video = (overrides: Record<string, unknown>) => ({
  key: "k",
  name: "Video",
  site: "YouTube",
  type: "Trailer",
  official: false,
  iso_639_1: "en",
  ...overrides,
});

describe("pickTrailer", () => {
  it("prefers official trailers in the UI language", () => {
    const videos = [
      video({ key: "en-official", official: true, iso_639_1: "en" }),
      video({ key: "pt-unofficial", iso_639_1: "pt" }),
      video({ key: "pt-official", official: true, iso_639_1: "pt" }),
    ];
    expect(pickTrailer(videos, "pt-BR")?.key).toBe("pt-official");
  });

  it("prefers any trailer over a teaser", () => {
    const videos = [
      video({ key: "teaser", type: "Teaser", official: true, iso_639_1: "pt" }),
      video({ key: "trailer" }),
    ];
    expect(pickTrailer(videos, "pt-BR")?.key).toBe("trailer");
  });

  it("ignores non-YouTube videos and featurettes", () => {
    const videos = [video({ key: "vimeo", site: "Vimeo" }), video({ key: "bts", type: "Featurette" })];
    expect(pickTrailer(videos, "en-US")).toBeNull();
  });
});

const baseMovie = {
  id: 1,
  title: "Filme",
  original_title: "Movie",
  release_date: "2020-05-01",
  runtime: 0,
  genres: [{ id: 18, name: "Drama" }],
  credits: {
    cast: [
      { id: 2, name: "Second", character: "B", order: 1 },
      { id: 1, name: "First", character: "  ", order: 0 },
    ],
    crew: [
      { id: 9, name: "Director Person", job: "Director" },
      { id: 10, name: "Writer Person", job: "Screenplay" },
    ],
  },
  release_dates: {
    results: [
      {
        iso_3166_1: "BR",
        release_dates: [
          { certification: "", type: 3 },
          { certification: "16", type: 4 },
          { certification: "14", type: 1 },
        ],
      },
    ],
  },
  "watch/providers": {
    results: { BR: { flatrate: [{ provider_id: 8, provider_name: "Netflix", display_priority: 1 }] } },
  },
};

describe("mapMovieDetails", () => {
  const details = mapMovieDetails(movieDetailsSchema.parse(baseMovie), "BR", "pt-BR");

  it("orders cast by billing and blanks empty character names", () => {
    expect(details.cast.map((member) => [member.name, member.character])).toEqual([
      ["First", null],
      ["Second", "B"],
    ]);
  });

  it("takes directors as creators", () => {
    expect(details.creators).toEqual([{ id: 9, name: "Director Person" }]);
  });

  it("uses the most meaningful non-empty certification for the region", () => {
    expect(details.certification).toBe("16");
    expect(mapMovieDetails(movieDetailsSchema.parse(baseMovie), "US").certification).toBeNull();
  });

  it("normalises a zero runtime to null and derives genre ids", () => {
    expect(details.runtimeMinutes).toBeNull();
    expect(details.genreIds).toEqual([18]);
  });

  it("includes regional availability", () => {
    expect(details.availability.offers.flatrate.map((provider) => provider.name)).toEqual(["Netflix"]);
  });

  it("survives a payload without any appended resources", () => {
    const bare = mapMovieDetails(movieDetailsSchema.parse({ id: 3, title: "T", original_title: "T" }), "BR");
    expect(bare).toMatchObject({ cast: [], creators: [], trailer: null, certification: null, recommendations: [] });
  });
});

describe("mapTvDetails", () => {
  it("maps seasons, creators, episode runtime and content rating", () => {
    const details = mapTvDetails(
      tvDetailsSchema.parse({
        id: 5,
        name: "Série",
        original_name: "Show",
        number_of_seasons: 3,
        episode_run_time: [42, 45],
        created_by: [{ id: 7, name: "Creator" }],
        content_ratings: { results: [{ iso_3166_1: "BR", rating: "12" }] },
      }),
      "BR",
    );
    expect(details).toMatchObject({
      mediaType: "tv",
      seasons: 3,
      runtimeMinutes: 42,
      certification: "12",
      creators: [{ id: 7, name: "Creator" }],
    });
  });
});
