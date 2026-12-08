"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useRef, useTransition } from "react";
import { useApp } from "@/components/app-context";
import { GRID, InfiniteTitleGrid } from "@/components/ui/infinite-title-grid";
import { TicketCardSkeleton } from "@/components/ui/ticket-card";
import type { Genre, MediaType, Page, Provider, TitleSummary } from "@/domain/catalog";
import { activeFilterCount, discoverApiParams, type ParsedExploreFilters } from "@/lib/explore-filters";
import { routes } from "@/lib/routes";
import { FilterPanel } from "./filter-panel";

export function ExploreView({
  filters,
  initialPage,
  providers,
  genres,
}: {
  filters: ParsedExploreFilters;
  initialPage: Page<TitleSummary>;
  providers: Provider[];
  genres: Record<MediaType, Genre[]>;
}) {
  const { dict, base, language } = useApp();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  // The panel reflects a click at once; the results follow when the server answers.
  const [shown, setShown] = useOptimistic(filters);

  const update = (next: ParsedExploreFilters) =>
    startTransition(() => {
      setShown(next);
      router.replace(routes.explore(base, next), { scroll: false });
    });

  const endpoint = `/api/v1/discover?${discoverApiParams(filters, language)}`;
  const reset = () => update({ type: shown.type, sort: "popularity" });
  const active = activeFilterCount(shown);

  const panel = <FilterPanel filters={shown} providers={providers} genres={genres[shown.type]} onChange={update} />;
  const clearButton = active > 0 && (
    <button type="button" onClick={reset} className="text-bulb text-sm underline-offset-4 hover:underline">
      {dict.explore.clearFilters}
    </button>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr] lg:gap-10">
      <aside aria-label={dict.explore.filters} className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100dvh-7rem)] space-y-5 overflow-y-auto pr-2 pb-6">
          <div className="flex items-center justify-between">
            <h2 className="marquee-text text-paper text-2xl">{dict.explore.filters}</h2>
            {clearButton}
          </div>
          {panel}
        </div>
      </aside>

      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => dialog.current?.showModal()}
          className="border-line text-paper hover:border-paper-dim inline-flex h-11 items-center gap-2 rounded-full border px-5"
        >
          <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M2 4h12M4 8h8M6 12h4" strokeLinecap="round" />
          </svg>
          {dict.explore.filters}
          {active > 0 && <span className="bg-bulb text-ink rounded-full px-2 py-0.5 font-mono text-xs">{active}</span>}
        </button>
        <dialog
          ref={dialog}
          aria-label={dict.explore.filters}
          className="bg-ink-2 text-paper border-line m-0 mt-auto max-h-[88dvh] w-full max-w-none rounded-t-3xl border p-0 backdrop:bg-black/70"
          onClick={(event) => event.target === dialog.current && dialog.current?.close()}
        >
          <div className="bg-ink-2 border-line sticky top-0 z-10 flex items-center justify-between border-b px-5 py-4">
            <h2 className="marquee-text text-2xl">{dict.explore.filters}</h2>
            <div className="flex items-center gap-4">
              {clearButton}
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label={dict.explore.close}
                className="text-paper-dim hover:text-paper grid size-9 place-items-center rounded-full"
              >
                <svg
                  aria-hidden
                  viewBox="0 0 16 16"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path d="m4 4 8 8M12 4l-8 8" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
          <div className="px-5 py-5">{panel}</div>
          <div className="bg-ink-2 border-line sticky bottom-0 border-t px-5 py-4">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="bg-bulb text-ink h-12 w-full rounded-full font-semibold"
            >
              {dict.explore.showResults}
            </button>
          </div>
        </dialog>
      </div>

      <div aria-busy={pending} className={`min-w-0 transition-opacity ${pending ? "opacity-50" : ""}`}>
        {/* A new key per filter set starts a fresh infinite list from the server's first page. */}
        <InfiniteTitleGrid
          key={endpoint}
          endpoint={endpoint}
          initialPage={initialPage}
          empty={
            <p className="border-line text-paper-dim rounded-2xl border border-dashed p-10 text-center">
              {dict.explore.empty}
            </p>
          }
        />
      </div>
    </div>
  );
}

export function ExploreSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr] lg:gap-10" aria-hidden>
      <div className="hidden space-y-4 lg:block">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="skeleton h-20 rounded-xl" />
        ))}
      </div>
      <div className="skeleton h-11 w-32 rounded-full lg:hidden" />
      <div className={GRID}>
        {Array.from({ length: 8 }, (_, index) => (
          <TicketCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
