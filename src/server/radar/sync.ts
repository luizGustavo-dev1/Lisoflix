import { and, count, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { MEDIA_TYPES, type MediaType, type Page, type TitleSummary } from "@/domain/catalog";
import { TMDB_MAX_PAGE } from "@/server/tmdb/mappers";
import type { Db } from "@/server/db";
import { catalogEntries, syncRuns, type SyncCursor, type SyncStatus } from "@/server/db/schema";

/**
 * The daily Radar snapshot.
 *
 * Each run pages through the subscription catalog of every tracked service
 * in Brazil and upserts what it sees. Work is split into tasks (one per
 * service and media type) and the cursor is saved after every batch, so a
 * run cut short by the function time limit resumes on the next invocation.
 * Departures are only computed when a run completes.
 */

/** Netflix, Prime Video, Disney+, HBO Max, Apple TV, Paramount+, Globoplay, Crunchyroll, MUBI. */
export const RADAR_PROVIDER_IDS = [8, 119, 337, 1899, 350, 531, 307, 283, 11] as const;
export const RADAR_REGION = "BR";
export const RADAR_TIME_ZONE = "America/Sao_Paulo";

const PAGE_SIZE = 20;
const INSERT_CHUNK = 500;

export interface RadarTask {
  providerId: number;
  mediaType: MediaType;
}

export function taskKey(task: RadarTask): string {
  return `${task.providerId}:${task.mediaType}`;
}

export function parseTaskKey(key: string): RadarTask {
  const [providerId, mediaType] = key.split(":");
  if (!(MEDIA_TYPES as readonly string[]).includes(mediaType ?? "")) throw new Error(`Bad task key ${key}`);
  return { providerId: Number(providerId), mediaType: mediaType as MediaType };
}

export function defaultTasks(providerIds: readonly number[] = RADAR_PROVIDER_IDS): string[] {
  return providerIds.flatMap((providerId) => MEDIA_TYPES.map((mediaType) => taskKey({ providerId, mediaType })));
}

/** YYYY-MM-DD in Brazil's time zone, so "today" matches what visitors expect. */
export function radarDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: RADAR_TIME_ZONE }).format(date);
}

export interface SyncOptions {
  db: Db;
  fetchPage: (task: RadarTask, page: number) => Promise<Page<TitleSummary>>;
  now?: () => Date;
  /** Stop starting new batches after this long; the next invocation resumes. */
  budgetMs?: number;
  /** Pages fetched in parallel. */
  concurrency?: number;
  tasks?: string[];
}

export interface SyncResult {
  runId: number;
  day: string;
  /** "skipped" when today's run had already finished. */
  status: SyncStatus | "skipped";
  done: boolean;
  pagesFetched: number;
  titlesSeen: number;
  arrivals: number;
  departures: number;
}

interface RunCursor extends SyncCursor {
  /** Set when a catalog was larger than TMDB lets us page through. */
  truncated?: boolean;
}

/** Finds today's run, or starts one. */
async function openRun(db: Db, day: string, tasks: string[]) {
  await db.insert(syncRuns).values({ day, tasks }).onConflictDoNothing({ target: syncRuns.day });
  const [run] = await db.select().from(syncRuns).where(eq(syncRuns.day, day));
  if (!run) throw new Error(`Could not open the sync run for ${day}`);
  return run;
}

function dedupe(items: TitleSummary[]): TitleSummary[] {
  return [...new Map(items.map((item) => [`${item.mediaType}-${item.id}`, item])).values()];
}

/** Records titles as seen today; a title that had left comes back as a new arrival. */
async function upsertSeen(db: Db, task: RadarTask, items: TitleSummary[], runId: number, day: string) {
  const rows = dedupe(items).map((item) => ({
    providerId: task.providerId,
    mediaType: task.mediaType,
    tmdbId: item.id,
    title: item.title,
    originalTitle: item.originalTitle,
    posterPath: item.posterPath,
    year: item.year,
    firstSeenRun: runId,
    firstSeenOn: day,
    lastSeenRun: runId,
    lastSeenOn: day,
  }));

  for (let start = 0; start < rows.length; start += INSERT_CHUNK) {
    await db
      .insert(catalogEntries)
      .values(rows.slice(start, start + INSERT_CHUNK))
      .onConflictDoUpdate({
        target: [catalogEntries.providerId, catalogEntries.mediaType, catalogEntries.tmdbId],
        set: {
          title: sql`excluded.title`,
          originalTitle: sql`excluded.original_title`,
          posterPath: sql`excluded.poster_path`,
          year: sql`excluded.year`,
          firstSeenRun: sql`case when ${catalogEntries.departedOn} is null then ${catalogEntries.firstSeenRun} else excluded.first_seen_run end`,
          firstSeenOn: sql`case when ${catalogEntries.departedOn} is null then ${catalogEntries.firstSeenOn} else excluded.first_seen_on end`,
          lastSeenRun: sql`excluded.last_seen_run`,
          lastSeenOn: sql`excluded.last_seen_on`,
          departedOn: null,
        },
      });
  }
  return rows.length;
}

/**
 * Marks as departed every title missing from this run and the previous
 * complete one. Returns how many left.
 */
async function confirmDepartures(db: Db, runId: number, day: string, tasks: string[]): Promise<number> {
  const [previous] = await db
    .select({ id: syncRuns.id })
    .from(syncRuns)
    .where(and(eq(syncRuns.status, "complete"), lt(syncRuns.id, runId)))
    .orderBy(desc(syncRuns.id))
    .limit(1);
  if (!previous) return 0;

  const providerIds = [...new Set(tasks.map((key) => parseTaskKey(key).providerId))];
  const departed = await db
    .update(catalogEntries)
    .set({ departedOn: day })
    .where(
      and(
        isNull(catalogEntries.departedOn),
        lt(catalogEntries.lastSeenRun, previous.id),
        inArray(catalogEntries.providerId, providerIds),
      ),
    )
    .returning({ id: catalogEntries.tmdbId });
  return departed.length;
}

async function countArrivals(db: Db, runId: number): Promise<number> {
  // Titles first seen by this run, on services that already had an earlier
  // snapshot (the very first snapshot of a service is a baseline, not news).
  const [row] = await db
    .select({ total: count() })
    .from(catalogEntries)
    .where(
      and(
        eq(catalogEntries.firstSeenRun, runId),
        sql`exists (
          select 1 from ${catalogEntries} b
          where b.provider_id = ${catalogEntries.providerId}
            and b.media_type = ${catalogEntries.mediaType}
            and b.first_seen_run < ${runId}
        )`,
      ),
    );
  return Number(row?.total ?? 0);
}

export async function runSync(options: SyncOptions): Promise<SyncResult> {
  const { db, fetchPage, now = () => new Date(), budgetMs = 240_000, concurrency = 8 } = options;
  const startedAt = now().getTime();
  const day = radarDay(now());
  const run = await openRun(db, day, options.tasks ?? defaultTasks());

  const result: SyncResult = {
    runId: run.id,
    day,
    status: run.status,
    done: run.status !== "running",
    pagesFetched: 0,
    titlesSeen: run.titlesSeen,
    arrivals: 0,
    departures: 0,
  };
  if (run.status !== "running") return { ...result, status: "skipped" };

  const cursor: RunCursor = { ...run.cursor };
  const outOfTime = () => now().getTime() - startedAt > budgetMs;
  const save = () => db.update(syncRuns).set({ cursor, titlesSeen: result.titlesSeen }).where(eq(syncRuns.id, run.id));

  while (cursor.task < run.tasks.length) {
    const task = parseTaskKey(run.tasks[cursor.task]!);
    let totalPages = Infinity;

    while (cursor.page <= totalPages) {
      if (outOfTime()) {
        await save();
        return result;
      }
      // The first request of a task tells us how many pages there are.
      const batchSize = Number.isFinite(totalPages) ? concurrency : 1;
      const pages = Array.from({ length: batchSize }, (_, index) => cursor.page + index).filter(
        (page) => page <= totalPages,
      );
      const responses = await Promise.all(pages.map((page) => fetchPage(task, page)));
      result.pagesFetched += responses.length;

      const first = responses[0];
      if (first) {
        totalPages = first.totalPages;
        if (first.totalResults > TMDB_MAX_PAGE * PAGE_SIZE) cursor.truncated = true;
      }
      result.titlesSeen += await upsertSeen(
        db,
        task,
        responses.flatMap((response) => response.items),
        run.id,
        day,
      );
      cursor.page = Math.max(...pages) + 1;
      await save();
    }

    cursor.task += 1;
    cursor.page = 1;
    await save();
  }

  // A run that could not see whole catalogs must not declare anything gone.
  const status: SyncStatus = cursor.truncated ? "partial" : "complete";
  result.departures = status === "complete" ? await confirmDepartures(db, run.id, day, run.tasks) : 0;
  result.arrivals = await countArrivals(db, run.id);

  await db
    .update(syncRuns)
    .set({ status, finishedAt: now(), cursor, titlesSeen: result.titlesSeen })
    .where(eq(syncRuns.id, run.id));

  return { ...result, status, done: true };
}
