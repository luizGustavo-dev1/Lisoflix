import { describe, expect, it } from "vitest";
import { accentFromDominant, contrastRatio, hslToRgb, INK, rgbToHsl, toHex } from "./color";

const hexToRgb = (hex: string) => ({
  r: parseInt(hex.slice(1, 3), 16),
  g: parseInt(hex.slice(3, 5), 16),
  b: parseInt(hex.slice(5, 7), 16),
});

describe("colour conversion", () => {
  it.each([
    { r: 255, g: 0, b: 0 },
    { r: 18, g: 120, b: 200 },
    { r: 240, g: 154, b: 46 },
  ])("round-trips %o through HSL", (rgb) => {
    const back = hslToRgb(rgbToHsl(rgb));
    for (const channel of ["r", "g", "b"] as const)
      expect(Math.abs(back[channel] - rgb[channel])).toBeLessThanOrEqual(1);
  });

  it("formats hex", () => {
    expect(toHex({ r: 13, g: 11, b: 9 })).toBe("#0d0b09");
  });
});

describe("accentFromDominant", () => {
  it.each([
    ["deep navy poster", { r: 10, g: 20, b: 60 }],
    ["dark red poster", { r: 90, g: 10, b: 10 }],
    ["muddy green poster", { r: 60, g: 80, b: 40 }],
    ["already bright yellow", { r: 250, g: 220, b: 40 }],
  ])("keeps the hue but is readable on the background: %s", (_label, dominant) => {
    const accent = accentFromDominant(dominant);
    expect(contrastRatio(hexToRgb(accent), INK)).toBeGreaterThanOrEqual(4.5);

    const hueIn = rgbToHsl(dominant).h;
    const hueOut = rgbToHsl(hexToRgb(accent)).h;
    const distance = Math.min(Math.abs(hueIn - hueOut), 360 - Math.abs(hueIn - hueOut));
    expect(distance).toBeLessThan(6);
  });

  it("falls back to the brand colour for greys and near-black", () => {
    expect(accentFromDominant({ r: 128, g: 128, b: 130 })).toBe("#ffc04d");
    expect(accentFromDominant({ r: 5, g: 4, b: 6 })).toBe("#ffc04d");
  });
});

describe("design tokens", () => {
  it.each([
    ["paper", "#f5ecd7"],
    ["paper-dim", "#cfc4ad"],
    ["muted", "#9d907e"],
    ["bulb", "#ffc04d"],
    ["teal", "#48c9b7"],
    ["coral", "#ff7a66"],
  ])("%s text meets WCAG AA (4.5:1) on ink", (_name, hex) => {
    expect(contrastRatio(hexToRgb(hex), INK)).toBeGreaterThanOrEqual(4.5);
  });
});
