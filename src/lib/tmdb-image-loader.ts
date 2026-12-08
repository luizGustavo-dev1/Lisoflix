/**
 * next/image loader for TMDB images.
 *
 * TMDB's CDN already serves pre-resized images, so instead of re-optimising
 * them on our server we map each requested width to the closest TMDB size
 * that is at least as wide. `src` is a TMDB path such as "/abc123.jpg".
 */

export const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

const TMDB_WIDTHS = [92, 154, 185, 342, 500, 780, 1280] as const;

export function tmdbSizeFor(width: number): string {
  const size = TMDB_WIDTHS.find((candidate) => candidate >= width);
  return size ? `w${size}` : "original";
}

export default function tmdbImageLoader({ src, width }: { src: string; width: number }): string {
  if (/^https?:\/\//.test(src)) return src;
  return `${TMDB_IMAGE_BASE}/${tmdbSizeFor(width)}${src.startsWith("/") ? src : `/${src}`}`;
}
