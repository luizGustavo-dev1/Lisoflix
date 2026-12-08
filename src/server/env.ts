import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  TMDB_READ_ACCESS_TOKEN: z
    .string({ error: "TMDB_READ_ACCESS_TOKEN is missing. Copy .env.example to .env.local and fill it in." })
    .min(1, "TMDB_READ_ACCESS_TOKEN is empty."),
  TMDB_API_BASE_URL: z.url().default("https://api.themoviedb.org/3"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

/**
 * Validated server-side environment.
 *
 * Read lazily (not at import time) so that `next build` and tooling that
 * merely import this module do not fail when the token is absent; the error
 * surfaces on the first request that actually needs TMDB.
 */
export function getServerEnv(): ServerEnv {
  if (cached) return cached;

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `- ${issue.message}`).join("\n");
    throw new Error(`Invalid server environment:\n${details}`);
  }

  cached = parsed.data;
  return cached;
}
