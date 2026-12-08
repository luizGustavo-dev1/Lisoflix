import type { Provider } from "./catalog";

/**
 * The major subscription services, in display order.
 *
 * TMDB's own "display priority" ranks small niche services above Disney+ or
 * Max in many countries, and mixes subscriptions with rental stores and
 * add-on channels. For the home page rows and the explore shortcuts we use
 * this curated list instead, intersected with what each country offers.
 * Ids verified against TMDB for BR, US, PT and GB.
 */
export const FEATURED_PROVIDER_IDS = [
  8, // Netflix
  119, // Amazon Prime Video (most regions)
  9, // Amazon Prime Video (US, GB…)
  337, // Disney Plus
  1899, // HBO Max
  350, // Apple TV
  531, // Paramount Plus
  2303, // Paramount Plus Premium
  15, // Hulu
  386, // Peacock Premium
  307, // Globoplay
  1773, // SkyShowtime
  39, // Now TV
  283, // Crunchyroll
  11, // MUBI
  167, // Claro video
] as const;

/** Featured services available in a region, in curated order. */
export function featuredProviders(available: Provider[]): Provider[] {
  const byId = new Map(available.map((provider) => [provider.id, provider]));
  return FEATURED_PROVIDER_IDS.flatMap((id) => byId.get(id) ?? []);
}

/** Entries TMDB lists as providers that are not services a viewer can pick (e.g. JustWatch's own test channel). */
const NOT_A_SERVICE = /justwatch/i;

/** Every provider, featured ones first (curated order), then the rest by regional priority. */
export function orderProviders(available: Provider[]): Provider[] {
  const featured = featuredProviders(available);
  const featuredIds = new Set(featured.map((provider) => provider.id));
  const rest = available.filter((provider) => !featuredIds.has(provider.id) && !NOT_A_SERVICE.test(provider.name));
  return [...featured, ...rest];
}
