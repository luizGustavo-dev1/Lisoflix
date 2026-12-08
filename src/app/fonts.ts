import { Big_Shoulders, Instrument_Sans, JetBrains_Mono } from "next/font/google";

/** Marquee lettering. The `opsz` axis lets us use its display cut at large sizes. */
export const bigShoulders = Big_Shoulders({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  variable: "--font-big-shoulders",
  display: "swap",
  // next/font has no metrics for this family; use a narrow system fallback instead.
  adjustFontFallback: false,
  fallback: ["Arial Narrow", "sans-serif-condensed", "sans-serif"],
});

export const instrumentSans = Instrument_Sans({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--font-instrument-sans",
  display: "swap",
});

/** Ticket serials and the split-flap Radar board. */
export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const fontVariables = `${bigShoulders.variable} ${instrumentSans.variable} ${jetbrainsMono.variable}`;
