import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Live TMDB contract tests: no MSW, real network. See src/server/tmdb/tmdb.contract.ts. */
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      "server-only": fileURLToPath(new URL("./src/test/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.contract.ts"],
    testTimeout: 20_000,
  },
});
