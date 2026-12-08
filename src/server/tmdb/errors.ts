import type { z } from "zod";

/**
 * Error hierarchy for the TMDB integration.
 *
 * Callers (API routes) can branch on the concrete class to decide the HTTP
 * status they expose, without ever leaking upstream details or credentials.
 */
export abstract class TmdbError extends Error {
  abstract readonly kind: "http" | "network" | "schema";

  constructor(
    message: string,
    /** TMDB path that failed, e.g. "/discover/movie". Never includes the token. */
    readonly path: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** TMDB answered with a non-2xx status. */
export class TmdbHttpError extends TmdbError {
  readonly kind = "http";

  constructor(
    path: string,
    readonly status: number,
    /** TMDB's own error code (`status_code` in the body), when present. */
    readonly tmdbCode: number | null,
    tmdbMessage: string | null,
  ) {
    super(`TMDB ${status} on ${path}${tmdbMessage ? `: ${tmdbMessage}` : ""}`, path);
  }

  get isNotFound() {
    return this.status === 404;
  }

  get isAuthError() {
    return this.status === 401;
  }
}

/** The request never produced a response: DNS, connection reset, timeout… */
export class TmdbNetworkError extends TmdbError {
  readonly kind = "network";

  constructor(
    path: string,
    readonly timedOut: boolean,
    cause: unknown,
  ) {
    super(timedOut ? `TMDB request to ${path} timed out` : `TMDB request to ${path} failed`, path, {
      cause,
    });
  }
}

/** TMDB answered 2xx but the payload does not match our contract. */
export class TmdbSchemaError extends TmdbError {
  readonly kind = "schema";

  constructor(
    path: string,
    readonly issues: z.core.$ZodIssue[],
  ) {
    super(`Unexpected TMDB payload on ${path} (${issues.length} issue(s))`, path);
  }
}
