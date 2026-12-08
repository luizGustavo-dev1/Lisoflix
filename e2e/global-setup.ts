import type { FullConfig } from "@playwright/test";

/**
 * Warms the server once before the tests run in parallel. Locally the Radar
 * database (PGlite) lives inside the server process, and opening it for the
 * first time blocks every other request for a few seconds; in production the
 * database is Neon over HTTP, so this only matters here.
 */
export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) return;
  for (const path of ["/api/v1/radar", "/pt/radar", "/pt/explore", "/pt/title/movie/438631"]) {
    const response = await fetch(new URL(path, baseURL));
    await response.arrayBuffer();
  }
}
