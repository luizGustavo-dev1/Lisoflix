import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // TMDB serves pre-sized images; see src/lib/tmdb-image-loader.ts.
    loader: "custom",
    loaderFile: "./src/lib/tmdb-image-loader.ts",
    // Exactly the widths TMDB serves, so srcset never asks for a size the
    // loader has to round up (e.g. 384 → w500), which wastes bandwidth.
    imageSizes: [92, 154, 185, 342],
    deviceSizes: [500, 780, 1280],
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
