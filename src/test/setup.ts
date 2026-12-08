import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./msw/server";

// Any request without a handler fails the test: no accidental real network calls.
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
