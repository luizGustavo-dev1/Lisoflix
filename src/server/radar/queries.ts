import { and, asc, count, desc, gte, isNotNull, isNull, ne, sql } from "drizzle-orm";
import type { RadarSnapshot, RadarTitle } from "@/domain/radar";
import type { Db } from "@/server/db";
import { catalogEntries, syncRuns } from "@/server/db/schema";

const MAX_ITEMS = 500;

function minusDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function toRadarTitle(row: typeof catalogEntries.$inferSelect, date: string): RadarTitle {
  return {
    id: row.tmdbId,
    mediaType: row.mediaType,
    providerId: row.providerId,
    title: row.title,
    originalTitle: row.originalTitle,
    posterPath: row.posterPath,
    year: row.year,
    date,
  };
}

/** What arrived and left in the `days` days up to the latest finished snapshot. */
export async function readRadar(db: Db, days = 7): Promise<RadarSnapshot> {
  const finished = ne(syncRuns.status, "running");
  const [[lastRun], [firstRun]] = await Promise.all([
    db.select().from(syncRuns).where(finished).orderBy(desc(syncRuns.id)).limit(1),
    db.select({ day: syncRuns.day }).from(syncRuns).where(finished).orderBy(asc(syncRuns.id)).limit(1),
  ]);

  if (!lastRun) {
    return { lastRun: null, since: null, trackingSince: null, arrivals: [], departures: [], tracked: [] };
  }

  const since = minusDays(lastRun.day, days - 1);

  // A service's first snapshot is its baseline: those titles were already there.
  const notBaseline = sql`${catalogEntries.firstSeenRun} > (
    select min(b.first_seen_run) from ${catalogEntries} b
    where b.provider_id = ${catalogEntries.providerId} and b.media_type = ${catalogEntries.mediaType}
  )`;

  const [arrivals, departures, tracked] = await Promise.all([
    db
      .select()
      .from(catalogEntries)
      .where(and(gte(catalogEntries.firstSeenOn, since), isNull(catalogEntries.departedOn), notBaseline))
      .orderBy(desc(catalogEntries.firstSeenOn), catalogEntries.title)
      .limit(MAX_ITEMS),
    db
      .select()
      .from(catalogEntries)
      .where(and(isNotNull(catalogEntries.departedOn), gte(catalogEntries.departedOn, since)))
      .orderBy(desc(catalogEntries.departedOn), catalogEntries.title)
      .limit(MAX_ITEMS),
    db
      .select({ providerId: catalogEntries.providerId, titles: count() })
      .from(catalogEntries)
      .where(isNull(catalogEntries.departedOn))
      .groupBy(catalogEntries.providerId),
  ]);

  return {
    lastRun: {
      day: lastRun.day,
      finishedAt: lastRun.finishedAt?.toISOString() ?? null,
      complete: lastRun.status === "complete",
    },
    since,
    trackingSince: firstRun?.day ?? lastRun.day,
    arrivals: arrivals.map((row) => toRadarTitle(row, row.firstSeenOn)),
    departures: departures.map((row) => toRadarTitle(row, row.departedOn!)),
    tracked: tracked.map((row) => ({ providerId: row.providerId, titles: Number(row.titles) })),
  };
}
