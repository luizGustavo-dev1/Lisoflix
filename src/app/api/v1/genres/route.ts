import { getGenres } from "@/server/catalog";
import { json, parseQuery, withErrors } from "@/server/api/http";
import { genresQuery } from "@/server/api/schemas";

/** Genres for movies or TV shows. */
export const GET = withErrors(async (request: Request) => {
  const { type, language } = parseQuery(genresQuery, new URL(request.url));
  return json(await getGenres(type, language), "days");
});
