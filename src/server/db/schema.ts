import { date, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";
import { MEDIA_TYPES } from "@/domain/catalog";

/**
 * Radar storage: one row per title per service, plus one row per daily
 * snapshot run.
 *
 * A title "arrives" when a run sees it for the first time on a service, and
 * "leaves" only after two consecutive complete runs without it, so a single
 * flaky upstream page can never invent a departure.
 */

export const SYNC_STATUSES = ["running", "complete", "partial"] as const;
export type SyncStatus = (typeof SYNC_STATUSES)[number];

/** Progress of a run, so one cut short by a timeout resumes where it stopped. */
export interface SyncCursor {
  /** Index into the run's task list. */
  task: number;
  /** Next page to fetch for that task. */
  page: number;
}

export const syncRuns = pgTable("sync_runs", {
  id: serial("id").primaryKey(),
  /** Calendar day in São Paulo the run belongs to; one run per day. */
  day: date("day", { mode: "string" }).notNull().unique(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  status: text("status", { enum: SYNC_STATUSES }).notNull().default("running"),
  cursor: jsonb("cursor").$type<SyncCursor>().notNull().default({ task: 0, page: 1 }),
  /** Service and media type pairs the run covers, e.g. "8:movie". */
  tasks: jsonb("tasks").$type<string[]>().notNull(),
  titlesSeen: integer("titles_seen").notNull().default(0),
});

export const catalogEntries = pgTable(
  "catalog_entries",
  {
    providerId: integer("provider_id").notNull(),
    mediaType: text("media_type", { enum: MEDIA_TYPES }).notNull(),
    tmdbId: integer("tmdb_id").notNull(),
    /** Portuguese title, as shown in Brazil. */
    title: text("title").notNull(),
    originalTitle: text("original_title").notNull(),
    posterPath: text("poster_path"),
    year: integer("year"),
    firstSeenRun: integer("first_seen_run").notNull(),
    firstSeenOn: date("first_seen_on", { mode: "string" }).notNull(),
    lastSeenRun: integer("last_seen_run").notNull(),
    lastSeenOn: date("last_seen_on", { mode: "string" }).notNull(),
    /** Day the departure was confirmed; null while the title is on the service. */
    departedOn: date("departed_on", { mode: "string" }),
  },
  (table) => [
    primaryKey({ columns: [table.providerId, table.mediaType, table.tmdbId] }),
    index("catalog_entries_first_seen_on_idx").on(table.firstSeenOn),
    index("catalog_entries_departed_on_idx").on(table.departedOn),
    index("catalog_entries_last_seen_run_idx").on(table.lastSeenRun),
  ],
);

export type CatalogEntry = typeof catalogEntries.$inferSelect;
export type SyncRun = typeof syncRuns.$inferSelect;
