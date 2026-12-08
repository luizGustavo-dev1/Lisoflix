import { getTitleDetails } from "@/server/catalog";
import { json, parseQuery, problem, withErrors } from "@/server/api/http";
import { titleParams } from "@/server/api/schemas";

/** Full details of one title, with availability for the requested region. */
export const GET = withErrors(async (request: Request, context: RouteContext<"/api/v1/titles/[type]/[id]">) => {
  const { type, id, region, language } = parseQuery(titleParams, new URL(request.url), await context.params);
  const details = await getTitleDetails(type, id, region, language);
  return details ? json(details, "hours") : problem(404, "Title not found");
});
