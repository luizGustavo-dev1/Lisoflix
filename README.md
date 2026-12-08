<div align="center">

# LISOFLIX

**What's streaming in Brazil, and what just arrived or left.**

A full-stack catalog of every movie and TV show on Brazilian streaming services,
with a daily **Catalog Radar** that TMDB itself doesn't offer.

[![CI](https://github.com/luizGustavo-dev1/Lisoflix/actions/workflows/ci.yml/badge.svg)](https://github.com/luizGustavo-dev1/Lisoflix/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Tests](https://img.shields.io/badge/tests-121%20unit%20·%2023%20e2e-2ea44f)

**Live demo → [lisoflix-qukd.vercel.app](https://lisoflix-qukd.vercel.app)**

<img src="docs/media/demo.gif" alt="Browsing Lisoflix: the home page, Explore filtered to TV shows, and the Dune title page" width="800" />

</div>

## What it does

|                   |                                                                                                                                                                                    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**          | A featured title and rows of what's popular on each service.                                                                                                                       |
| **Explore**       | Every title streaming in Brazil, with filters for service, access type, genre, decade and rating. Filters live in the URL, so any view can be shared. Scrolling loads more titles. |
| **Title page**    | Where to watch it in Brazil (subscription, free, with ads, rent, buy), trailer, cast, similar titles. The page takes its accent colour from the poster.                            |
| **Catalog Radar** | Every day Lisoflix takes a snapshot of 9 services' catalogs and compares it with the day before: what **arrived** and what **left**.                                               |
| **My services**   | Pick the services you subscribe to and filter the whole catalog with one tap. Saved in the browser, no account needed.                                                             |
| **Search**        | Movies and shows as you type.                                                                                                                                                      |

Interface in Portuguese and English (`/pt`, `/en`). Works on phones as well as on desktop.

<table>
  <tr>
    <td><img src="docs/media/explore.webp" alt="Explore page with filters for TV shows, sorted by rating" /></td>
    <td><img src="docs/media/title.webp" alt="Dune title page, tinted with the poster's colour, with where to watch" /></td>
  </tr>
  <tr>
    <td><img src="docs/media/radar.webp" alt="Catalog Radar: 26,944 titles tracked across 9 services" /></td>
    <td><img src="docs/media/mobile.webp" alt="Home, Explore and title page on a phone" /></td>
  </tr>
</table>

## Why the Radar

TMDB tells you **where a title is today**. It doesn't tell you **what changed**. The Radar is the part of this project that is a data pipeline rather than an API client:

- **Daily snapshots.** A scheduled job walks the full subscription catalog of 9 services (≈27,000 titles) through TMDB's discover endpoint and stores each one in Postgres.
- **Resumable within the time limit.** Each run stops after 4 minutes and saves its cursor, and the next run continues from there. Pages are fetched 8 at a time to respect TMDB's rate limit.
- **No false departures.** A title only counts as gone after **two complete snapshots in a row** without it. A run that didn't finish is marked `partial` and never confirms a departure. The first snapshot of a service is a baseline, not 27,000 "arrivals".
- **Stable paging.** Catalogs are sorted by original title, so a title can't shift between pages while the job is running, which sorting by popularity would allow.
- **Calendar days in São Paulo time**, so a run at 1 a.m. counts toward the right day.

The rules are covered by 12 tests against a real in-memory Postgres (PGlite), including resume, truncation, return after departure and baseline.

> A fresh deployment shows a baseline first: arrivals and departures appear from the second daily snapshot on.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React 19 UI<br/>(Server Components + small client islands)"]
    LS[("localStorage<br/>my services")]
  end

  subgraph Vercel["Next.js 16 on Vercel"]
    Pages["Pages<br/>/pt · /en"]
    API["Public API<br/>/api/v1/* + OpenAPI"]
    Cache[["'use cache'<br/>minutes → weeks"]]
    Sync["/api/radar/sync<br/>(bearer-protected)"]
  end

  Schedule(["Vercel Schedule<br/>daily, São Paulo time"])
  TMDB[("TMDB API<br/>+ JustWatch data")]
  CDN[("TMDB image CDN")]
  DB[("Postgres (Neon)<br/>Drizzle ORM")]

  UI --> Pages
  UI -- infinite scroll --> API
  UI --- LS
  UI -- posters --> CDN
  Pages --> Cache
  API --> Cache
  Cache --> TMDB
  Pages -- Radar --> DB
  Schedule --> Sync
  Sync --> TMDB
  Sync --> DB
```

The TMDB token never leaves the server. Pages and the public API call the same cached functions, so a title fetched for one is free for the other.

## Technical decisions

| Decision                                          | Why                                                                                                                                                                                                                           |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Next.js 16 with Cache Components**              | Each page is a static shell served instantly, with live parts streamed in. Data is cached per function with explicit lifetimes: providers for weeks, catalogs for hours, the Radar until the next sync invalidates it by tag. |
| **A typed TMDB client, written for this project** | Timeouts, retries with backoff that respect `Retry-After`, and errors that can't leak the token. Every response is validated with **Zod**, so a malformed item is dropped instead of breaking a page.                         |
| **A public, documented API** (`/api/v1`)          | Zod schemas generate the **OpenAPI** spec; interactive docs live at `/api/docs`. Errors follow RFC 9457 (`application/problem+json`), and CDN cache headers are set per endpoint.                                             |
| **Postgres + Drizzle, PGlite locally**            | Versioned SQL migrations. In development and tests the database is embedded (PGlite), so `npm run dev` needs no Docker and tests run against real SQL.                                                                        |
| **Images straight from TMDB's CDN**               | No image proxy to pay for. A custom loader maps each requested width to the closest size TMDB already serves, and the `srcset` widths are set to exactly those sizes.                                                         |
| **State in the URL, not in a store**              | Filters are search params, parsed leniently, so a bad link degrades instead of failing. Optimistic UI keeps chips responsive while the server renders.                                                                        |
| **"My services" without an account**              | `useSyncExternalStore` over localStorage: no flash on hydration, stays in sync across tabs, and tampered values are sanitised.                                                                                                |
| **Small client bundle**                           | Most of the UI is Server Components. TanStack Query loads only where infinite scroll needs it, and rows below the fold skip rendering until they are scrolled near (`content-visibility`).                                    |
| **Identity: a street-cinema marquee**             | Condensed marquee type, ticket-shaped cards with a perforated stub, split-flap digits on the Radar, film grain. It doesn't look like a streaming-service clone, and it respects reduced motion.                               |

## Quality

- **121 unit and integration tests** (Vitest). TMDB is mocked with **MSW**, so tests never hit the network. A separate contract suite checks the real API's shape on demand.
- **23 end-to-end tests** (Playwright), on desktop and on a phone, against a **production build** wired to a local TMDB mock. They cover filters in the URL, infinite scroll, My services, search, trailer, 404 and language switching.
- **Accessibility**: every main page is scanned with **axe** for WCAG 2.2 AA in the e2e suite. Also: keyboard focus styles, skip link, labelled regions and dialogs, reduced motion.
- **CI** on every push: secret scan, lint, type check, formatting, unit tests, then build and end-to-end tests. The build in CI runs against the mock, so **CI needs no secrets**.
- **Lighthouse** (local production build): accessibility, best practices and SEO at 100. Performance 93–100 on desktop and 88–100 on simulated mobile, where the limit is the poster loading from TMDB's CDN on slow 4G.
- **Secrets**: the token lives only in `.env.local` / Vercel. `npm run check` fails if anything that looks like a credential is tracked.

## Run it locally

Requirements: Node.js 22+ and a free [TMDB API read access token](https://www.themoviedb.org/settings/api).

```bash
git clone https://github.com/luizGustavo-dev1/Lisoflix.git
cd Lisoflix
npm install
cp .env.example .env.local   # then paste your TMDB token into it
npm run dev                  # http://localhost:3000
```

No database setup is needed: the Radar uses an embedded Postgres in `.data/`. To take a snapshot locally:

```bash
curl -X POST http://localhost:3000/api/radar/sync
```

| Script                  | What it does                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run check`         | Secret scan, lint, types, formatting and unit tests: what CI runs first                           |
| `npm test`              | Unit and integration tests                                                                        |
| `npm run test:e2e`      | Builds the app against the TMDB mock and runs Playwright (`npx playwright install chromium` once) |
| `npm run test:contract` | Checks the real TMDB API still matches our schemas (needs the token)                              |

## Project structure

```
src/
  app/            routes: pages under [lang]/, the public API under api/v1/
  components/     UI, grouped by feature (explore, title, radar, my-services…)
  domain/         app-wide types, independent of TMDB's shapes
  server/
    tmdb/         HTTP client, Zod schemas, mappers to domain types
    catalog/      cached data functions used by pages and API alike
    api/          request validation, OpenAPI, HTTP helpers
    radar/        snapshot sync and queries
    db/           Drizzle schema and connection (Neon or PGlite)
  i18n/           PT/EN dictionaries (type-checked for missing keys) and routing
  lib/            shared helpers (filters, routes, image loader…)
e2e/              Playwright tests and the TMDB mock server
drizzle/          SQL migrations
```

## Credits

<img src="public/tmdb-logo.svg" alt="TMDB" height="14" /> This product uses the TMDB API but is not endorsed or certified by TMDB.
Streaming availability data is provided by [JustWatch](https://www.justwatch.com/) through TMDB.

---

<details>
<summary><b>Em português</b></summary>

**Lisoflix** é um catálogo de todos os filmes e séries disponíveis nos streamings do Brasil, feito como projeto de portfólio full-stack. Além de mostrar onde assistir cada título, ele tem um **Radar de catálogo**: todo dia tira uma foto do catálogo de 9 serviços e mostra o que entrou e o que saiu, algo que o próprio TMDB não oferece.

Feito com Next.js 16, TypeScript, Postgres (Neon) com Drizzle, Tailwind e uma API pública documentada com OpenAPI. Tem testes unitários, de integração e de ponta a ponta (desktop e celular), checagem de acessibilidade e CI sem precisar de segredos. A interface está em português e inglês.

</details>
