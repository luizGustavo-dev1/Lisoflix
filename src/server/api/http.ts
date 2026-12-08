import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { TmdbError, TmdbHttpError, TmdbNetworkError, TmdbSchemaError } from "@/server/tmdb";

/**
 * HTTP plumbing shared by every `/api/v1` route: query validation, JSON
 * responses with CDN cache headers, and RFC 9457 problem responses.
 */

export const CACHE = {
  /** Catalog listings: fresh for an hour at the edge, served stale for a day while revalidating. */
  hours: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
  /** Reference data (regions, genres, providers). */
  days: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  none: "no-store",
} as const;

export type CachePolicy = keyof typeof CACHE;

export function json(data: unknown, cache: CachePolicy, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", CACHE[cache]);
  return Response.json(data, { ...init, headers });
}

export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  errors?: { path: string; message: string }[];
}

export function problem(status: number, title: string, extra: Omit<Problem, "type" | "title" | "status"> = {}) {
  const body: Problem = { type: "about:blank", title, status, ...extra };
  return Response.json(body, {
    status,
    headers: { "Content-Type": "application/problem+json", "Cache-Control": CACHE.none },
  });
}

export class ValidationError extends Error {
  constructor(readonly issues: z.core.$ZodIssue[]) {
    super("Invalid request");
  }
}

/** Parses `URLSearchParams` (and optional path params) with a Zod object schema. */
export function parseQuery<S extends z.ZodType>(schema: S, url: URL, extra: Record<string, string> = {}): z.output<S> {
  const input = { ...Object.fromEntries(url.searchParams), ...extra };
  const result = schema.safeParse(input);
  if (!result.success) throw new ValidationError(result.error.issues);
  return result.data;
}

/**
 * Maps any error to a safe HTTP problem. Upstream details (TMDB messages,
 * stack traces) are logged server-side, never sent to the client.
 */
export function toProblemResponse(error: unknown) {
  if (error instanceof ValidationError) {
    return problem(400, "Invalid request parameters", {
      errors: error.issues.map((issue) => ({ path: issue.path.join(".") || "(root)", message: issue.message })),
    });
  }

  console.error("[api]", error);

  // Errors thrown inside a `use cache` function are re-created when they
  // cross the cache boundary: the class is lost but `name` survives. So
  // classify by name, and only trust fields like `status` when present.
  const name = error instanceof Error ? error.name : "";
  const status = (error as { status?: unknown }).status;

  if (error instanceof TmdbNetworkError || name === TmdbNetworkError.name) {
    return problem(503, "Catalog provider unavailable", { detail: "Try again in a moment." });
  }
  if (error instanceof TmdbHttpError || name === TmdbHttpError.name) {
    if (status === 404) return problem(404, "Not found");
    if (typeof status === "number" && status >= 500) {
      return problem(503, "Catalog provider unavailable", { detail: "Try again in a moment." });
    }
    return problem(502, "Catalog provider error");
  }
  if (error instanceof TmdbError || name === TmdbSchemaError.name) {
    return problem(502, "Catalog provider error");
  }
  return problem(500, "Internal server error");
}

/** Wraps a route handler so every failure becomes a problem response. */
export function withErrors<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      // Let Next.js control-flow errors (prerender interruption, notFound…) through.
      unstable_rethrow(error);
      return toProblemResponse(error);
    }
  };
}
