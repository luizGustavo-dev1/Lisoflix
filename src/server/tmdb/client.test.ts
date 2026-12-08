import { delay, http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { TEST_TMDB_BASE_URL, TEST_TMDB_TOKEN, tmdbUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { createTmdbClient, type TmdbClientOptions } from "./client";
import { TmdbHttpError, TmdbNetworkError, TmdbSchemaError } from "./errors";

const pingSchema = z.object({ ok: z.boolean() });

function makeClient(overrides: Partial<TmdbClientOptions> = {}) {
  const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
  const client = createTmdbClient({
    token: TEST_TMDB_TOKEN,
    baseUrl: TEST_TMDB_BASE_URL,
    sleep,
    ...overrides,
  });
  return { client, sleep };
}

/** Registers a handler that replies with each response in turn and counts calls. */
function sequence(path: string, responses: Array<() => Response | Promise<Response>>) {
  const calls = { count: 0 };
  server.use(
    http.get(tmdbUrl(path), () => {
      const respond = responses[Math.min(calls.count, responses.length - 1)];
      calls.count++;
      return respond();
    }),
  );
  return calls;
}

describe("createTmdbClient", () => {
  it("sends the bearer token and builds the query string, skipping empty values", async () => {
    let captured: Request | undefined;
    server.use(
      http.get(tmdbUrl("/ping"), ({ request }) => {
        captured = request;
        return HttpResponse.json({ ok: true });
      }),
    );

    const { client } = makeClient();
    const data = await client.get("/ping", pingSchema, {
      watch_region: "BR",
      page: 2,
      include_adult: false,
      language: undefined,
      with_genres: "",
      skip: null,
    });

    expect(data).toEqual({ ok: true });
    expect(captured?.headers.get("authorization")).toBe(`Bearer ${TEST_TMDB_TOKEN}`);
    expect(captured?.headers.get("accept")).toBe("application/json");

    const params = new URL(captured!.url).searchParams;
    expect(Object.fromEntries(params)).toEqual({ watch_region: "BR", page: "2", include_adult: "false" });
  });

  it("maps TMDB error bodies to TmdbHttpError and does not retry client errors", async () => {
    const calls = sequence("/ping", [
      () => HttpResponse.json({ success: false, status_code: 7, status_message: "Invalid API key" }, { status: 401 }),
    ]);

    const { client, sleep } = makeClient();
    const error = await client.get("/ping", pingSchema).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TmdbHttpError);
    expect(error).toMatchObject({ status: 401, tmdbCode: 7, path: "/ping", isAuthError: true });
    expect((error as Error).message).not.toContain(TEST_TMDB_TOKEN);
    expect(calls.count).toBe(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("tolerates non-JSON error bodies", async () => {
    sequence("/ping", [() => new HttpResponse("<html>Not Found</html>", { status: 404 })]);

    const error = await makeClient()
      .client.get("/ping", pingSchema)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TmdbHttpError);
    expect(error).toMatchObject({ status: 404, tmdbCode: null, isNotFound: true });
  });

  it("retries 429 honouring Retry-After, then succeeds", async () => {
    const calls = sequence("/ping", [
      () => new HttpResponse(null, { status: 429, headers: { "Retry-After": "2" } }),
      () => HttpResponse.json({ ok: true }),
    ]);

    const { client, sleep } = makeClient();
    await expect(client.get("/ping", pingSchema)).resolves.toEqual({ ok: true });

    expect(calls.count).toBe(2);
    expect(sleep).toHaveBeenCalledExactlyOnceWith(2000);
  });

  it("caps an absurd Retry-After", async () => {
    sequence("/ping", [
      () => new HttpResponse(null, { status: 429, headers: { "Retry-After": "3600" } }),
      () => HttpResponse.json({ ok: true }),
    ]);

    const { client, sleep } = makeClient();
    await client.get("/ping", pingSchema);

    expect(sleep).toHaveBeenCalledExactlyOnceWith(10_000);
  });

  it("gives up on persistent 5xx after maxRetries", async () => {
    const calls = sequence("/ping", [() => new HttpResponse(null, { status: 503 })]);

    const { client, sleep } = makeClient({ maxRetries: 2 });
    const error = await client.get("/ping", pingSchema).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TmdbHttpError);
    expect(error).toMatchObject({ status: 503 });
    expect(calls.count).toBe(3);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it("wraps network failures in TmdbNetworkError after retrying", async () => {
    const calls = sequence("/ping", [() => HttpResponse.error()]);

    const { client } = makeClient({ maxRetries: 1 });
    const error = await client.get("/ping", pingSchema).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TmdbNetworkError);
    expect(error).toMatchObject({ timedOut: false });
    expect(calls.count).toBe(2);
  });

  it("times out slow responses", async () => {
    server.use(
      http.get(tmdbUrl("/ping"), async () => {
        await delay(500);
        return HttpResponse.json({ ok: true });
      }),
    );

    const { client } = makeClient({ timeoutMs: 20, maxRetries: 0 });
    const error = await client.get("/ping", pingSchema).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TmdbNetworkError);
    expect(error).toMatchObject({ timedOut: true });
  });

  it("rejects payloads that break the contract", async () => {
    sequence("/ping", [() => HttpResponse.json({ ok: "yes" })]);

    const error = await makeClient()
      .client.get("/ping", pingSchema)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TmdbSchemaError);
    expect((error as TmdbSchemaError).issues[0]?.path).toEqual(["ok"]);
  });

  it("rejects non-JSON success bodies", async () => {
    sequence("/ping", [() => new HttpResponse("definitely not json", { status: 200 })]);

    const error = await makeClient()
      .client.get("/ping", pingSchema)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TmdbSchemaError);
  });
});
