import "server-only";
import { getServerEnv } from "@/server/env";
import { createTmdbApi, type TmdbApi } from "./api";
import { createTmdbClient } from "./client";

export type { DiscoverOptions, TmdbApi } from "./api";
export { TmdbError, TmdbHttpError, TmdbNetworkError, TmdbSchemaError } from "./errors";

let instance: TmdbApi | undefined;

/** Shared TMDB API instance for server code. The token never leaves the server. */
export function getTmdb(): TmdbApi {
  if (!instance) {
    const env = getServerEnv();
    instance = createTmdbApi(createTmdbClient({ token: env.TMDB_READ_ACCESS_TOKEN, baseUrl: env.TMDB_API_BASE_URL }));
  }
  return instance;
}
