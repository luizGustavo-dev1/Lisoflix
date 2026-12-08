import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import sharp from "sharp";
import { accentFromDominant } from "@/lib/color";
import { TMDB_IMAGE_BASE } from "@/lib/tmdb-image-loader";

const FALLBACK = "#ffc04d";

/**
 * Accent colour derived from a poster, used to tint the title page.
 * Downloads the smallest TMDB rendition (w92, ~5 KB) and lets sharp compute
 * the dominant colour. A poster never changes colour, so it is cached for as
 * long as possible; any failure degrades to the brand amber.
 */
export async function getPosterTint(posterPath: string | null): Promise<string> {
  "use cache";
  cacheLife("max");
  cacheTag("poster-tint");

  if (!posterPath) return FALLBACK;
  try {
    const response = await fetch(`${TMDB_IMAGE_BASE}/w92${posterPath}`, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return FALLBACK;
    const { dominant } = await sharp(Buffer.from(await response.arrayBuffer())).stats();
    return accentFromDominant(dominant, FALLBACK);
  } catch {
    return FALLBACK;
  }
}
