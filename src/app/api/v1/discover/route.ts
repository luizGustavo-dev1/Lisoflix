import { discoverTitles } from "@/server/catalog";
import { json, parseQuery, withErrors } from "@/server/api/http";
import { discoverQuery } from "@/server/api/schemas";

/** Titles available on streaming in a region, filtered and sorted. */
export const GET = withErrors(async (request: Request) => {
  const { type, ...options } = parseQuery(discoverQuery, new URL(request.url));
  return json(await discoverTitles({ mediaType: type, ...options }), "hours");
});
