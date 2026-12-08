"use client";

import { QueryClient, QueryClientProvider, useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useApp } from "@/components/app-context";
import type { Page, TitleSummary } from "@/domain/catalog";
import { plural } from "@/i18n/format";
import { routes } from "@/lib/routes";
import { TicketCard, TicketCardSkeleton } from "./ticket-card";

/** Next to a sidebar (Explore). */
export const GRID = "grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 xl:grid-cols-4";
/** Full page width (Search). */
export const GRID_WIDE = "grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";
const CARD_SIZES = "(min-width: 1280px) 220px, (min-width: 768px) 24vw, (min-width: 640px) 30vw, 45vw";
/** Start loading the next page this far before the end of the grid. */
const PREFETCH_MARGIN = "1200px 0px";

async function fetchPage(endpoint: string, page: number, signal: AbortSignal): Promise<Page<TitleSummary>> {
  const url = new URL(endpoint, window.location.origin);
  url.searchParams.set("page", String(page));
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`discover failed with ${response.status}`);
  return response.json();
}

/*
 * Only this grid fetches on the client, so the query client lives here rather
 * than in the root layout: pages without it do not download TanStack Query.
 * One client per browser tab (so pages already loaded survive a filter change
 * and back), but a fresh one per server render so requests never share state.
 */
const QUERY_DEFAULTS = { queries: { staleTime: 5 * 60_000, refetchOnWindowFocus: false, retry: 1 } };
let browserClient: QueryClient | undefined;

function getQueryClient(): QueryClient {
  if (typeof window === "undefined") return new QueryClient({ defaultOptions: QUERY_DEFAULTS });
  browserClient ??= new QueryClient({ defaultOptions: QUERY_DEFAULTS });
  return browserClient;
}

type GridProps = {
  endpoint: string;
  initialPage: Page<TitleSummary>;
  empty: ReactNode;
  wide?: boolean;
};

/**
 * A grid of ticket cards that starts from a server-rendered first page and
 * keeps loading from the public API as the visitor scrolls.
 *
 * `endpoint` is an `/api/v1` URL without the `page` parameter.
 */
export function InfiniteTitleGrid(props: GridProps) {
  const [client] = useState(getQueryClient);
  return (
    <QueryClientProvider client={client}>
      <Grid {...props} />
    </QueryClientProvider>
  );
}

function Grid({ endpoint, initialPage, empty, wide = false }: GridProps) {
  const { dict, base, intlLocale } = useApp();
  const sentinel = useRef<HTMLButtonElement>(null);

  const query = useInfiniteQuery({
    queryKey: ["titles", endpoint],
    queryFn: ({ pageParam, signal }) => fetchPage(endpoint, pageParam, signal),
    initialPageParam: 1,
    initialData: { pages: [initialPage], pageParams: [1] },
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
  const { hasNextPage, isFetchingNextPage, isError, fetchNextPage } = query;

  // TMDB pages can overlap when popularity shifts between requests.
  const titles = useMemo(() => {
    const seen = new Set<string>();
    return query.data.pages
      .flatMap((page) => page.items)
      .filter((title) => {
        const key = `${title.mediaType}-${title.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [query.data]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage || isError) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: PREFETCH_MARGIN },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, isError, fetchNextPage]);

  const total = query.data.pages[0]?.totalResults ?? 0;

  if (titles.length === 0) {
    return <>{empty}</>;
  }

  return (
    <>
      {/* A heading, so the card titles (h3) sit under an h2 even when the filter sidebar is hidden. */}
      <h2 className="text-muted mb-5 font-mono text-xs font-normal tracking-widest uppercase" aria-live="polite">
        {plural(dict.explore.results, total, intlLocale)}
      </h2>
      <ul className={wide ? GRID_WIDE : GRID}>
        {titles.map((title, index) => (
          <li key={`${title.mediaType}-${title.id}`}>
            <TicketCard
              title={title}
              href={routes.title(base, title.mediaType, title.id)}
              typeLabel={title.mediaType === "movie" ? dict.common.movie : dict.common.tv}
              sizes={CARD_SIZES}
              priority={index < 4}
            />
          </li>
        ))}
        {isFetchingNextPage &&
          Array.from({ length: 4 }, (_, index) => (
            <li key={`skeleton-${index}`} aria-hidden>
              <TicketCardSkeleton />
            </li>
          ))}
      </ul>

      <div className="mt-10 flex flex-col items-center gap-3 text-sm">
        {isError ? (
          <>
            <p className="text-coral">{dict.explore.error}</p>
            <button
              type="button"
              onClick={() => void fetchNextPage()}
              className="border-line text-paper hover:border-paper-dim rounded-full border px-5 py-2"
            >
              {dict.common.retry}
            </button>
          </>
        ) : hasNextPage ? (
          // Also a real button, so keyboard and no-JS-observer users can load more.
          <button
            ref={sentinel}
            type="button"
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
            className="border-line text-paper-dim hover:border-paper-dim hover:text-paper rounded-full border px-5 py-2 disabled:opacity-60"
          >
            {isFetchingNextPage ? dict.explore.loadingMore : dict.explore.loadMore}
          </button>
        ) : (
          <p className="text-muted font-mono text-xs tracking-widest uppercase">{dict.explore.end}</p>
        )}
      </div>
    </>
  );
}
