import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import type { RadarSnapshot } from "@/domain/radar";
import { getDb } from "@/server/db";
import { getTmdb } from "@/server/tmdb";
import { readRadar } from "./queries";
import { RADAR_REGION, runSync, type SyncResult } from "./sync";

export const RADAR_CACHE_TAG = "radar";

/**
 * The latest Radar, cached until the next snapshot invalidates it.
 * Returns null when the database is unreachable, so the page can say so
 * instead of failing.
 */
export async function getRadar(): Promise<RadarSnapshot | null> {
  "use cache";
  cacheTag(RADAR_CACHE_TAG);
  try {
    const snapshot = await readRadar(await getDb());
    cacheLife("hours");
    return snapshot;
  } catch (error) {
    unstable_rethrow(error);
    console.error("Radar unavailable", error);
    cacheLife("minutes");
    return null;
  }
}

/** Runs (or resumes) today's snapshot against TMDB. Titles are stored in Portuguese. */
export async function syncRadar(budgetMs?: number): Promise<SyncResult> {
  const tmdb = getTmdb();
  return runSync({
    db: await getDb(),
    budgetMs,
    fetchPage: (task, page) =>
      tmdb.catalogPage(task.mediaType, task.providerId, { region: RADAR_REGION, page, language: "pt-BR" }),
  });
}
