import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a production build that talks to a local
 * mock of the TMDB API (e2e/mock-tmdb.mjs): no network, no real token,
 * same results every time. The Radar uses its own empty local database.
 */
const PORT = 3100;
const MOCK_PORT = 4010;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // The first navigations hit a cold server; give them room on slow CI machines.
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "pt-BR",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: `node e2e/mock-tmdb.mjs ${MOCK_PORT}`,
      url: `http://localhost:${MOCK_PORT}/3/genre/movie/list`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run build && npm run start -- -p ${PORT}`,
      url: `http://localhost:${PORT}/pt`,
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
      env: {
        TMDB_READ_ACCESS_TOKEN: "e2e-not-a-real-token",
        TMDB_API_BASE_URL: `http://localhost:${MOCK_PORT}/3`,
        PGLITE_DATA_DIR: ".data/e2e",
        NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
