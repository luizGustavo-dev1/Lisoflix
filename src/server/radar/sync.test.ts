import { sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Page, TitleSummary } from "@/domain/catalog";
import { createTestDb, type Db } from "@/server/db";
import { catalogEntries, syncRuns } from "@/server/db/schema";
import { readRadar } from "./queries";
import { radarDay, runSync, taskKey, type RadarTask } from "./sync";

const NETFLIX_MOVIES = taskKey({ providerId: 8, mediaType: "movie" });
const TASKS = [NETFLIX_MOVIES];

function title(id: number): TitleSummary {
  return {
    id,
    mediaType: "movie",
    title: `Filme ${id}`,
    originalTitle: `Movie ${id}`,
    overview: "",
    releaseDate: "2020-01-01",
    year: 2020,
    posterPath: `/p${id}.jpg`,
    backdropPath: null,
    rating: 7,
    voteCount: 100,
    genreIds: [],
    popularity: 1,
  };
}

/** A fake TMDB catalog that pages `ids` 20 at a time. */
function catalog(ids: number[], calls: string[] = []) {
  return async (task: RadarTask, page: number): Promise<Page<TitleSummary>> => {
    calls.push(`${taskKey(task)}#${page}`);
    const totalPages = Math.ceil(ids.length / 20);
    return {
      page,
      totalPages,
      totalResults: ids.length,
      items: ids.slice((page - 1) * 20, page * 20).map(title),
    };
  };
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
const day = (n: number) => () => new Date(Date.UTC(2026, 11, n, 12));

let db: Db;

// Starting PGlite takes a few seconds: one database per file, emptied before each test.
beforeAll(async () => {
  db = await createTestDb();
}, 60_000);

beforeEach(async () => {
  await db.execute(sql`truncate catalog_entries, sync_runs restart identity`);
});

async function entry(id: number) {
  const rows = await db.select().from(catalogEntries);
  return rows.find((row) => row.tmdbId === id);
}

describe("radarDay", () => {
  it("uses Brazil's calendar day", () => {
    // 01:00 UTC on the 2nd is still the 1st in São Paulo (UTC-3).
    expect(radarDay(new Date(Date.UTC(2026, 11, 2, 1)))).toBe("2026-12-01");
  });
});

describe("runSync", () => {
  it("records a baseline snapshot without calling it arrivals", async () => {
    const result = await runSync({ db, fetchPage: catalog(range(1, 45)), now: day(1), tasks: TASKS });

    expect(result).toMatchObject({ status: "complete", done: true, pagesFetched: 3, titlesSeen: 45, arrivals: 0 });
    expect(await db.select().from(catalogEntries)).toHaveLength(45);
  });

  it("reports titles that show up on a later day as arrivals", async () => {
    await runSync({ db, fetchPage: catalog(range(1, 10)), now: day(1), tasks: TASKS });
    const result = await runSync({ db, fetchPage: catalog(range(1, 12)), now: day(2), tasks: TASKS });

    expect(result.arrivals).toBe(2);
    expect(await entry(12)).toMatchObject({ firstSeenOn: "2026-12-02", departedOn: null });
    expect(await entry(1)).toMatchObject({ firstSeenOn: "2026-12-01", lastSeenOn: "2026-12-02" });
  });

  it("only confirms a departure after two complete runs without the title", async () => {
    await runSync({ db, fetchPage: catalog(range(1, 10)), now: day(1), tasks: TASKS });

    const missingOnce = await runSync({ db, fetchPage: catalog(range(2, 10)), now: day(2), tasks: TASKS });
    expect(missingOnce.departures).toBe(0);
    expect((await entry(1))?.departedOn).toBeNull();

    const missingTwice = await runSync({ db, fetchPage: catalog(range(2, 10)), now: day(3), tasks: TASKS });
    expect(missingTwice.departures).toBe(1);
    expect((await entry(1))?.departedOn).toBe("2026-12-03");
  });

  it("forgives a title that misses a single day", async () => {
    await runSync({ db, fetchPage: catalog(range(1, 10)), now: day(1), tasks: TASKS });
    await runSync({ db, fetchPage: catalog(range(2, 10)), now: day(2), tasks: TASKS });
    const back = await runSync({ db, fetchPage: catalog(range(1, 10)), now: day(3), tasks: TASKS });

    expect(back).toMatchObject({ departures: 0, arrivals: 0 });
    expect(await entry(1)).toMatchObject({ firstSeenOn: "2026-12-01", departedOn: null });
  });

  it("treats a title that returns after leaving as a new arrival", async () => {
    await runSync({ db, fetchPage: catalog(range(1, 5)), now: day(1), tasks: TASKS });
    await runSync({ db, fetchPage: catalog(range(2, 5)), now: day(2), tasks: TASKS });
    await runSync({ db, fetchPage: catalog(range(2, 5)), now: day(3), tasks: TASKS });
    const back = await runSync({ db, fetchPage: catalog(range(1, 5)), now: day(4), tasks: TASKS });

    expect(back.arrivals).toBe(1);
    expect(await entry(1)).toMatchObject({ firstSeenOn: "2026-12-04", departedOn: null });
  });

  it("resumes a run cut short by the time budget, without refetching pages", async () => {
    const calls: string[] = [];
    let clock = 0;
    const now = () => new Date(Date.UTC(2026, 11, 1, 12) + clock);
    const fetchPage = catalog(range(1, 200), calls);
    const slow = async (task: RadarTask, page: number) => {
      clock += 1_000;
      return fetchPage(task, page);
    };

    const first = await runSync({ db, fetchPage: slow, now, budgetMs: 2_500, concurrency: 2, tasks: TASKS });
    expect(first.done).toBe(false);
    const [saved] = await db.select().from(syncRuns);
    expect(saved?.status).toBe("running");

    clock = 0;
    const second = await runSync({ db, fetchPage: slow, now, budgetMs: 60_000, concurrency: 2, tasks: TASKS });
    expect(second).toMatchObject({ done: true, status: "complete", titlesSeen: 200 });
    // 10 pages in total, each fetched exactly once across both invocations.
    expect(calls).toHaveLength(10);
    expect(new Set(calls).size).toBe(10);
  });

  it("does nothing once today's run has finished", async () => {
    await runSync({ db, fetchPage: catalog(range(1, 5)), now: day(1), tasks: TASKS });
    const again = await runSync({ db, fetchPage: catalog(range(1, 5)), now: day(1), tasks: TASKS });
    expect(again).toMatchObject({ status: "skipped", pagesFetched: 0 });
  });

  it("never declares departures from a truncated snapshot", async () => {
    await runSync({ db, fetchPage: catalog(range(1, 10)), now: day(1), tasks: TASKS });
    const truncated = async (task: RadarTask, page: number) => ({
      ...(await catalog(range(5, 10))(task, page)),
      totalResults: 20_000,
    });
    await runSync({ db, fetchPage: truncated, now: day(2), tasks: TASKS });
    const third = await runSync({ db, fetchPage: truncated, now: day(3), tasks: TASKS });

    expect(third).toMatchObject({ status: "partial", departures: 0 });
    expect((await entry(1))?.departedOn).toBeNull();
  });
});

describe("readRadar", () => {
  it("is empty until the first snapshot finishes", async () => {
    expect(await readRadar(db)).toEqual({
      lastRun: null,
      since: null,
      trackingSince: null,
      arrivals: [],
      departures: [],
      tracked: [],
    });
  });

  it("lists arrivals and confirmed departures of the last 7 days, newest first", async () => {
    await runSync({ db, fetchPage: catalog(range(1, 10)), now: day(1), tasks: TASKS });
    await runSync({ db, fetchPage: catalog(range(2, 11)), now: day(2), tasks: TASKS });
    await runSync({ db, fetchPage: catalog(range(2, 12)), now: day(3), tasks: TASKS });

    const radar = await readRadar(db);

    expect(radar.lastRun).toMatchObject({ day: "2026-12-03", complete: true });
    expect(radar.since).toBe("2026-11-27");
    expect(radar.trackingSince).toBe("2026-12-01");
    expect(radar.arrivals.map((item) => [item.id, item.date])).toEqual([
      [12, "2026-12-03"],
      [11, "2026-12-02"],
    ]);
    expect(radar.departures).toEqual([expect.objectContaining({ id: 1, title: "Filme 1", date: "2026-12-03" })]);
    expect(radar.tracked).toEqual([{ providerId: 8, titles: 11 }]);
  });

  it("leaves changes older than the window out", async () => {
    await runSync({ db, fetchPage: catalog(range(1, 5)), now: day(1), tasks: TASKS });
    await runSync({ db, fetchPage: catalog(range(1, 6)), now: day(2), tasks: TASKS });
    await runSync({ db, fetchPage: catalog(range(1, 6)), now: day(20), tasks: TASKS });

    expect((await readRadar(db)).arrivals).toEqual([]);
  });
});
