import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // TMDB serves pre-sized images; see src/lib/tmdb-image-loader.ts.
    loader: "custom",
    loaderFile: "./src/lib/tmdb-image-loader.ts",
  },
  // PGlite (local database) loads WebAssembly at runtime: keep it out of the bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  // Database migrations are read from disk on first connection.
  outputFileTracingIncludes: {
    "/**": ["./drizzle/**/*"],
  },
  experimental: {
    globalNotFound: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
