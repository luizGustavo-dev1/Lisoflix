import { getRegions } from "@/server/catalog";
import { json, parseQuery, withErrors } from "@/server/api/http";
import { regionsQuery } from "@/server/api/schemas";

/** Countries with streaming availability data. */
export const GET = withErrors(async (request: Request) => {
  const { language } = parseQuery(regionsQuery, new URL(request.url));
  return json(await getRegions(language), "days");
});
