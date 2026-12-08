import type { Metadata } from "next";
import { Suspense } from "react";
import { GRID_WIDE, InfiniteTitleGrid } from "@/components/ui/infinite-title-grid";
import { TicketCardSkeleton } from "@/components/ui/ticket-card";
import { format } from "@/i18n/format";
import { getDictionary, getRequestContext } from "@/i18n/server";
import { searchTitles } from "@/server/catalog";

type Props = PageProps<"/[lang]/search">;

const MAX_QUERY_LENGTH = 100;

function readQuery(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, MAX_QUERY_LENGTH) ?? "";
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  // Search result pages are endless and thin: keep them out of the index.
  return { title: dict.search.title, robots: { index: false, follow: true } };
}

async function SearchResults({ searchParams }: Pick<Props, "searchParams">) {
  const [ctx, dict, params] = await Promise.all([getRequestContext(), getDictionary(), searchParams]);
  const query = readQuery(params.q);

  if (!query) {
    return (
      <>
        <h1 className="marquee-text text-paper text-5xl sm:text-6xl">{dict.search.title}</h1>
        <p className="text-paper-dim mt-3">{dict.search.prompt}</p>
      </>
    );
  }

  const firstPage = await searchTitles(query, 1, ctx.language);
  const endpoint = `/api/v1/search?${new URLSearchParams({ q: query, language: ctx.language })}`;

  return (
    <>
      <h1 className="marquee-text text-paper mb-8 text-4xl text-balance break-words sm:text-5xl">
        {format(dict.search.resultsFor, { query })}
      </h1>
      <InfiniteTitleGrid
        key={endpoint}
        endpoint={endpoint}
        initialPage={firstPage}
        wide
        empty={
          <p className="border-line text-paper-dim rounded-2xl border border-dashed p-10 text-center">
            {format(dict.search.empty, { query })}
          </p>
        }
      />
    </>
  );
}

function SearchSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton mb-8 h-12 w-80 max-w-full rounded-lg" />
      <div className={GRID_WIDE}>
        {Array.from({ length: 8 }, (_, index) => (
          <TicketCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export default function SearchPage({ searchParams }: Props) {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 md:pt-14">
      <Suspense fallback={<SearchSkeleton />}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
