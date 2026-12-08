import { revalidateTag } from "next/cache";
import { RADAR_CACHE_TAG, syncRadar } from "@/server/radar";

/**
 * Daily Radar snapshot, triggered by a Vercel Schedule (see vercel.json).
 *
 * Several runs are scheduled each morning: the first does the work, a later
 * one resumes it if the time limit cut it short, and the rest are no-ops.
 */

export const maxDuration = 300;

/** Leave headroom under `maxDuration` to save progress before the platform stops us. */
const BUDGET_MS = 240_000;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  // Without a secret the route only works in local development.
  if (!secret) return process.env.NODE_ENV === "development";
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await syncRadar(BUDGET_MS);
  if (result.status !== "skipped") revalidateTag(RADAR_CACHE_TAG, "max");
  console.info("radar sync", JSON.stringify(result));
  return Response.json(result, { status: result.done ? 200 : 202, headers: { "Cache-Control": "no-store" } });
}
