import { connection } from "next/server";
import { json, problem, withErrors } from "@/server/api/http";
import { getRadar } from "@/server/radar";

/** What arrived and left on the tracked services in Brazil over the last 7 days. */
export const GET = withErrors(async () => {
  // The snapshot lives in the database: read it per request (cached by tag), never at build time.
  await connection();
  const radar = await getRadar();
  if (!radar) return problem(503, "Radar unavailable", { detail: "The snapshot database cannot be reached." });
  return json(radar, "hours");
});
