import "server-only";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * Database access for the Radar.
 *
 * Production uses Neon's serverless Postgres over HTTP (`DATABASE_URL`).
 * Locally, without a URL, it falls back to PGlite, Postgres compiled to
 * WebAssembly, stored in `.data/` — so the project runs with no setup.
 * Both speak the same SQL, and migrations run once per process on first use.
 */

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");
// Overridable so end-to-end tests run against their own, empty database.
const LOCAL_DATA_DIR = process.env.PGLITE_DATA_DIR ?? path.join(process.cwd(), ".data", "pglite");

let instance: Promise<Db> | undefined;

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;

  if (url) {
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    const { migrate } = await import("drizzle-orm/neon-http/migrator");
    const db = drizzle(neon(url), { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS });
    return db as unknown as Db;
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await mkdir(LOCAL_DATA_DIR, { recursive: true });
  const db = drizzle(new PGlite(LOCAL_DATA_DIR), { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return db as unknown as Db;
}

export function getDb(): Promise<Db> {
  instance ??= connect().catch((error: unknown) => {
    // Let the next call retry instead of caching the failure forever.
    instance = undefined;
    throw error;
  });
  return instance;
}

/** A fresh in-memory database with the schema applied, for tests. */
export async function createTestDb(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return db as unknown as Db;
}

export { schema };
