import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TitleDetails } from "@/domain/catalog";

vi.mock("@/server/catalog", () => ({
  discoverTitles: vi.fn(),
  searchTitles: vi.fn(),
  getTitleDetails: vi.fn(),
  getProviders: vi.fn(),
  getRegions: vi.fn(),
  getGenres: vi.fn(),
}));

const catalog = await import("@/server/catalog");
const discover = await import("./discover/route");
const title = await import("./titles/[type]/[id]/route");
const providers = await import("./providers/route");

const emptyPage = { page: 1, totalPages: 0, totalResults: 0, items: [] };

beforeEach(() => {
  vi.mocked(catalog.discoverTitles).mockResolvedValue(emptyPage);
});

describe("GET /api/v1/discover", () => {
  it("passes validated options to the catalog and sets CDN caching", async () => {
    const response = await discover.GET(
      new Request("https://lisoflix.test/api/v1/discover?type=movie&region=br&providers=8,337&page=2"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=3600");
    expect(catalog.discoverTitles).toHaveBeenCalledWith({
      mediaType: "movie",
      region: "BR",
      providers: [8, 337],
      sort: "popularity",
      page: 2,
      language: "en-US",
    });
    expect(await response.json()).toEqual(emptyPage);
  });

  it("rejects invalid input without calling the catalog", async () => {
    const response = await discover.GET(new Request("https://lisoflix.test/api/v1/discover?type=movie&region=brazil"));

    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(catalog.discoverTitles).not.toHaveBeenCalled();
  });

  it("defaults to the Brazilian catalog", async () => {
    vi.mocked(catalog.discoverTitles).mockResolvedValue({ page: 1, totalPages: 0, totalResults: 0, items: [] });
    await discover.GET(new Request("https://lisoflix.test/api/v1/discover?type=movie"));
    expect(catalog.discoverTitles).toHaveBeenCalledWith(expect.objectContaining({ region: "BR" }));
  });

  it("hides internal failures behind a 500 problem", async () => {
    vi.mocked(catalog.discoverTitles).mockRejectedValue(new Error("database password is hunter2"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await discover.GET(new Request("https://lisoflix.test/api/v1/discover?type=tv&region=US"));

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("hunter2");
  });
});

describe("GET /api/v1/titles/{type}/{id}", () => {
  const context = (type: string, id: string) => ({ params: Promise.resolve({ type, id }) });

  it("returns details", async () => {
    vi.mocked(catalog.getTitleDetails).mockResolvedValue({ id: 1, title: "Duna" } as TitleDetails);

    const response = await title.GET(
      new Request("https://lisoflix.test/api/v1/titles/movie/1?region=BR&language=pt-BR"),
      context("movie", "1"),
    );

    expect(response.status).toBe(200);
    expect(catalog.getTitleDetails).toHaveBeenCalledWith("movie", 1, "BR", "pt-BR");
  });

  it("returns 404 for unknown titles", async () => {
    vi.mocked(catalog.getTitleDetails).mockResolvedValue(null);

    const response = await title.GET(
      new Request("https://lisoflix.test/api/v1/titles/tv/9?region=BR"),
      context("tv", "9"),
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
  });

  it("validates path params", async () => {
    const response = await title.GET(
      new Request("https://lisoflix.test/api/v1/titles/book/abc?region=BR"),
      context("book", "abc"),
    );

    expect(response.status).toBe(400);
    expect(catalog.getTitleDetails).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/providers", () => {
  it("caches reference data for longer", async () => {
    vi.mocked(catalog.getProviders).mockResolvedValue([]);

    const response = await providers.GET(new Request("https://lisoflix.test/api/v1/providers?region=PT"));

    expect(response.headers.get("cache-control")).toContain("s-maxage=86400");
    expect(catalog.getProviders).toHaveBeenCalledWith("PT", "en-US");
  });
});
