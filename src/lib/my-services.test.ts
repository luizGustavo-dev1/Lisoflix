import { describe, expect, it } from "vitest";
import { parseServiceIds, serializeServiceIds } from "./my-services";

describe("parseServiceIds", () => {
  it("reads a saved list", () => {
    expect(parseServiceIds("[8,337,307]")).toEqual([8, 337, 307]);
  });

  it("treats missing or broken storage as nothing saved", () => {
    expect(parseServiceIds(null)).toEqual([]);
    expect(parseServiceIds("")).toEqual([]);
    expect(parseServiceIds("{not json")).toEqual([]);
    expect(parseServiceIds('{"ids":[8]}')).toEqual([]);
  });

  it("keeps only unique positive integers", () => {
    expect(parseServiceIds('[8, "337", -1, 8, 2.5, null, 119]')).toEqual([8, 119]);
  });

  it("caps the list so a tampered value cannot grow without bound", () => {
    const many = JSON.stringify(Array.from({ length: 500 }, (_, index) => index + 1));
    expect(parseServiceIds(many)).toHaveLength(60);
  });
});

describe("serializeServiceIds", () => {
  it("writes a clean list", () => {
    expect(serializeServiceIds([8, 8, 0, 337])).toBe("[8,337]");
  });
});
