import { http, HttpResponse } from "msw";
import {
  duneWatchProviders,
  movieDiscoverPage,
  movieProvidersBR,
  multiSearchPage,
  regions,
  tvDiscoverPage,
} from "./fixtures";

export const TEST_TMDB_BASE_URL = "https://tmdb.test/3";
export const TEST_TMDB_TOKEN = "test-token-do-not-leak";

const url = (path: string) => `${TEST_TMDB_BASE_URL}${path}`;

/** Happy-path handlers mirroring the TMDB endpoints the app uses. */
export const handlers = [
  http.get(url("/discover/movie"), () => HttpResponse.json(movieDiscoverPage)),
  http.get(url("/discover/tv"), () => HttpResponse.json(tvDiscoverPage)),
  http.get(url("/search/multi"), () => HttpResponse.json(multiSearchPage)),
  // Must precede the `:mediaType` route below, which would also match "regions".
  http.get(url("/watch/providers/regions"), () => HttpResponse.json(regions)),
  http.get(url("/watch/providers/:mediaType"), () => HttpResponse.json(movieProvidersBR)),
  http.get(url("/movie/438631/watch/providers"), () => HttpResponse.json(duneWatchProviders)),
];

export { url as tmdbUrl };
