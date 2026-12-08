import type { z } from "zod";
import { TmdbHttpError, TmdbNetworkError, TmdbSchemaError } from "./errors";
import { errorBodySchema } from "./schemas";

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

export interface TmdbClientOptions {
  /** TMDB "API Read Access Token" (v4 bearer token). */
  token: string;
  baseUrl?: string;
  /** Per-attempt timeout. */
  timeoutMs?: number;
  /** Retries on 429 / 5xx / network errors. 0 disables retrying. */
  maxRetries?: number;
  /** Injectable for tests. */
  fetch?: typeof globalThis.fetch;
  /** Injectable for tests, so retries do not actually wait. */
  sleep?: (ms: number) => Promise<void>;
}

export interface TmdbClient {
  get<S extends z.ZodType>(path: string, schema: S, params?: QueryParams): Promise<z.output<S>>;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 10_000;

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Minimal, dependency-free TMDB HTTP client.
 *
 * Responsibilities, and nothing else:
 * - auth header and query string building
 * - per-attempt timeout
 * - bounded retries with exponential backoff, honouring `Retry-After`
 * - runtime validation of every response against a Zod schema
 * - typed errors that never contain the token
 *
 * Caching is intentionally NOT done here; it belongs to the layer that knows
 * how fresh each kind of data needs to be (see the API layer).
 */
export function createTmdbClient(options: TmdbClientOptions): TmdbClient {
  const {
    token,
    baseUrl = "https://api.themoviedb.org/3",
    timeoutMs = 8_000,
    maxRetries = 2,
    // Resolved per call, not captured here: instrumentation (tracing, MSW in
    // tests) may patch globalThis.fetch after this client is created.
    fetch: fetchImpl = (input, init) => globalThis.fetch(input, init),
    sleep = defaultSleep,
  } = options;

  const root = baseUrl.replace(/\/+$/, "");

  function buildUrl(path: string, params: QueryParams = {}) {
    const url = new URL(root + (path.startsWith("/") ? path : `/${path}`));
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  function backoffMs(attempt: number, response?: Response) {
    const retryAfter = response?.headers.get("retry-after");
    if (retryAfter) {
      const seconds = Number(retryAfter);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
      }
    }
    // 250ms, 500ms, 1s… plus jitter so parallel callers do not retry in lockstep.
    return 250 * 2 ** attempt + Math.floor(Math.random() * 100);
  }

  async function toHttpError(path: string, response: Response) {
    let body: z.output<typeof errorBodySchema> = {};
    try {
      const parsed = errorBodySchema.safeParse(await response.json());
      if (parsed.success) body = parsed.data;
    } catch {
      // Non-JSON error body (e.g. an HTML page from a proxy). Status is enough.
    }
    return new TmdbHttpError(path, response.status, body.status_code ?? null, body.status_message ?? null);
  }

  async function get<S extends z.ZodType>(path: string, schema: S, params?: QueryParams) {
    const url = buildUrl(path, params);

    for (let attempt = 0; ; attempt++) {
      const canRetry = attempt < maxRetries;
      let response: Response;

      try {
        response = await fetchImpl(url, {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (cause) {
        const timedOut = cause instanceof DOMException && cause.name === "TimeoutError";
        if (canRetry) {
          await sleep(backoffMs(attempt));
          continue;
        }
        throw new TmdbNetworkError(path, timedOut, cause);
      }

      if (!response.ok) {
        if (canRetry && RETRYABLE_STATUS.has(response.status)) {
          await sleep(backoffMs(attempt, response));
          continue;
        }
        throw await toHttpError(path, response);
      }

      let json: unknown;
      try {
        json = await response.json();
      } catch (cause) {
        throw new TmdbSchemaError(path, [
          { code: "custom", message: `Response is not valid JSON: ${String(cause)}`, path: [], input: undefined },
        ]);
      }

      const parsed = schema.safeParse(json);
      if (!parsed.success) throw new TmdbSchemaError(path, parsed.error.issues);
      return parsed.data;
    }
  }

  return { get };
}
