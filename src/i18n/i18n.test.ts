import { describe, expect, it } from "vitest";
import { negotiateLocale } from "./config";
import en from "./dictionaries/en";
import pt from "./dictionaries/pt";
import { format, plural } from "./format";
import { resolveLocalizedPath } from "./routing";

describe("negotiateLocale", () => {
  it.each([
    [null, "pt"],
    ["", "pt"],
    ["pt-BR,pt;q=0.9,en;q=0.8", "pt"],
    ["en-GB,en;q=0.9,pt;q=0.8", "en"],
    ["fr-FR,fr;q=0.9,en;q=0.5", "en"],
    ["de", "pt"],
    ["pt;q=0.2,en;q=0.7", "en"],
    ["en;q=0", "pt"],
  ])("%s → %s", (header, expected) => {
    expect(negotiateLocale(header)).toBe(expected);
  });
});

describe("resolveLocalizedPath", () => {
  it("leaves localised paths alone", () => {
    expect(resolveLocalizedPath("/pt")).toBeNull();
    expect(resolveLocalizedPath("/en/title/movie/1")).toBeNull();
  });

  it("prefixes the language from Accept-Language", () => {
    expect(resolveLocalizedPath("/", { acceptLanguage: "pt-BR" })).toBe("/pt");
    expect(resolveLocalizedPath("/explore", { acceptLanguage: "en-US" })).toBe("/en/explore");
  });

  it("falls back to Portuguese", () => {
    expect(resolveLocalizedPath("/", {})).toBe("/pt");
    expect(resolveLocalizedPath("/radar", { acceptLanguage: "de" })).toBe("/pt/radar");
  });
});

describe("format helpers", () => {
  it("fills placeholders and keeps unknown ones", () => {
    expect(format("Popular on {provider} in {country}", { provider: "Netflix" })).toBe(
      "Popular on Netflix in {country}",
    );
  });

  it("pluralises with Intl rules", () => {
    expect(plural(en.explore.results, 0, "en-US")).toBe("No titles");
    expect(plural(en.explore.results, 1, "en-US")).toBe("1 title");
    expect(plural(pt.explore.results, 1234, "pt-BR")).toBe("1.234 títulos");
  });
});

describe("dictionaries", () => {
  function keys(value: unknown, prefix = ""): string[] {
    if (typeof value !== "object" || value === null) return [prefix];
    return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
  }

  it("have the same keys in every locale", () => {
    expect(keys(pt).sort()).toEqual(keys(en).sort());
  });

  it("keep the same placeholders in every locale", () => {
    const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    const get = (dict: unknown, path: string) =>
      path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], dict) as string;

    for (const path of keys(en)) {
      expect(placeholders(get(pt, path)), path).toEqual(placeholders(get(en, path)));
    }
  });
});
