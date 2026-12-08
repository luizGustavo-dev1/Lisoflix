/**
 * Colour helpers for poster-derived accents. Pure functions, unit-tested.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function rgbToHsl({ r, g, b }: Rgb): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

export function hslToRgb({ h, s, l }: { h: number; s: number; l: number }): Rgb {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
}

/** WCAG relative luminance. */
export function luminance({ r, g, b }: Rgb): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

/** The page background, `--color-ink`. */
export const INK: Rgb = { r: 0x0d, g: 0x0b, b: 0x09 };

/**
 * Turns a poster's dominant colour into an accent usable for text and
 * highlights on the dark background: keeps the hue, ensures enough
 * saturation to read as a colour, and lifts lightness until the contrast
 * with the background reaches WCAG AA for normal text (4.5:1).
 * Greys (very low saturation) fall back to the brand amber.
 */
export function accentFromDominant(dominant: Rgb, fallback = "#ffc04d"): string {
  const { h, s, l } = rgbToHsl(dominant);
  if (s < 0.12 || l < 0.04) return fallback;

  const saturation = Math.min(Math.max(s, 0.55), 0.85);
  let lightness = Math.max(l, 0.55);
  let color = hslToRgb({ h, s: saturation, l: lightness });
  while (contrastRatio(color, INK) < 4.5 && lightness < 0.95) {
    lightness += 0.02;
    color = hslToRgb({ h, s: saturation, l: lightness });
  }
  return toHex(color);
}
