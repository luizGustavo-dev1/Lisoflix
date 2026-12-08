import type { MediaType } from "./catalog";

/** A title that arrived on, or left, a streaming service in Brazil. */
export interface RadarTitle {
  id: number;
  mediaType: MediaType;
  providerId: number;
  title: string;
  originalTitle: string;
  posterPath: string | null;
  year: number | null;
  /** Day of the change (YYYY-MM-DD). */
  date: string;
}

export interface RadarSnapshot {
  /** Latest finished snapshot, or null while the first one is still running. */
  lastRun: { day: string; finishedAt: string | null; complete: boolean } | null;
  /** First day of the window shown (inclusive). */
  since: string | null;
  /** Day of the very first finished snapshot. */
  trackingSince: string | null;
  arrivals: RadarTitle[];
  departures: RadarTitle[];
  /** Titles currently on each tracked service. */
  tracked: { providerId: number; titles: number }[];
}
