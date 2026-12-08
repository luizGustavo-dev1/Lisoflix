/**
 * Trimmed-down TMDB payloads, shaped like the real API (snake_case, extra
 * fields we ignore, the occasional empty date) so the tests exercise the
 * actual parsing path.
 */

export const movieDiscoverPage = {
  page: 1,
  total_pages: 812,
  total_results: 16_231,
  results: [
    {
      adult: false,
      backdrop_path: "/backdrop-1.jpg",
      genre_ids: [878, 12],
      id: 438631,
      original_language: "en",
      original_title: "Dune",
      overview: "Paul Atreides leads nomadic tribes in a battle to control the desert planet Arrakis.",
      popularity: 210.5,
      poster_path: "/poster-1.jpg",
      release_date: "2021-09-15",
      title: "Duna",
      video: false,
      vote_average: 7.8,
      vote_count: 12_345,
    },
    {
      adult: false,
      backdrop_path: null,
      genre_ids: [],
      id: 1_234_567,
      original_language: "pt",
      original_title: "Sem Data",
      overview: "",
      popularity: 1.2,
      poster_path: null,
      release_date: "",
      title: "Sem Data",
      video: false,
      vote_average: 0,
      vote_count: 0,
    },
    // Malformed: no id. Must be dropped, not break the page.
    { title: "Broken", original_title: "Broken" },
  ],
};

export const tvDiscoverPage = {
  page: 2,
  total_pages: 3,
  total_results: 55,
  results: [
    {
      backdrop_path: "/tv-backdrop.jpg",
      first_air_date: "2008-01-20",
      genre_ids: [18, 80],
      id: 1396,
      name: "Breaking Bad",
      origin_country: ["US"],
      original_language: "en",
      original_name: "Breaking Bad",
      overview: "A chemistry teacher turned meth producer.",
      popularity: 400.1,
      poster_path: "/tv-poster.jpg",
      vote_average: 8.9,
      vote_count: 15_000,
    },
  ],
};

export const multiSearchPage = {
  page: 1,
  total_pages: 1,
  total_results: 3,
  results: [
    { ...movieDiscoverPage.results[0], media_type: "movie" },
    { id: 17_419, media_type: "person", name: "Bryan Cranston", known_for_department: "Acting" },
    { ...tvDiscoverPage.results[0], media_type: "tv" },
  ],
};

export const movieProvidersBR = {
  results: [
    { display_priority: 5, logo_path: "/prime.jpg", provider_id: 119, provider_name: "Amazon Prime Video" },
    { display_priority: 1, logo_path: "/netflix.jpg", provider_id: 8, provider_name: "Netflix" },
    { display_priority: 3, logo_path: "/max.jpg", provider_id: 1899, provider_name: "Max" },
  ],
};

export const regions = {
  results: [
    { iso_3166_1: "US", english_name: "United States of America", native_name: "United States" },
    { iso_3166_1: "BR", english_name: "Brazil", native_name: "Brasil" },
    { iso_3166_1: "AR", english_name: "Argentina", native_name: "Argentina" },
  ],
};

export const duneWatchProviders = {
  id: 438631,
  results: {
    BR: {
      link: "https://www.themoviedb.org/movie/438631-dune/watch?locale=BR",
      flatrate: [
        { logo_path: "/max.jpg", provider_id: 1899, provider_name: "Max", display_priority: 3 },
        { logo_path: "/netflix.jpg", provider_id: 8, provider_name: "Netflix", display_priority: 1 },
      ],
      rent: [{ logo_path: "/apple.jpg", provider_id: 2, provider_name: "Apple TV", display_priority: 4 }],
    },
    US: {
      link: "https://www.themoviedb.org/movie/438631-dune/watch?locale=US",
      buy: [{ logo_path: "/apple.jpg", provider_id: 2, provider_name: "Apple TV", display_priority: 2 }],
    },
  },
};
