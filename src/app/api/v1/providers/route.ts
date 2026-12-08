import { getProviders } from "@/server/catalog";
import { json, parseQuery, withErrors } from "@/server/api/http";
import { providersQuery } from "@/server/api/schemas";

/** Streaming services available in a region, most prominent first. */
export const GET = withErrors(async (request: Request) => {
  const { region, language } = parseQuery(providersQuery, new URL(request.url));
  return json(await getProviders(region, language), "days");
});
