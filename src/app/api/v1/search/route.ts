import { searchTitles } from "@/server/catalog";
import { json, parseQuery, withErrors } from "@/server/api/http";
import { searchQuery } from "@/server/api/schemas";

/** Free-text search across movies and TV shows. */
export const GET = withErrors(async (request: Request) => {
  const { q, page, language } = parseQuery(searchQuery, new URL(request.url));
  return json(await searchTitles(q, page, language), "hours");
});
