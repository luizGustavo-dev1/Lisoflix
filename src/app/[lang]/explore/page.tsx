import type { Metadata } from "next";
import { Suspense } from "react";
import { ExploreSkeleton, ExploreView } from "@/components/explore/explore-view";
import { orderProviders } from "@/domain/providers";
import { getDictionary, getRequestContext } from "@/i18n/server";
import { parseExploreFilters } from "@/lib/explore-filters";
import { discoverTitles, getGenres, getProviders } from "@/server/catalog";

type Props = PageProps<"/[lang]/explore">;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.explore.title, description: dict.explore.subtitle };
}

/** Filters come from the URL, so this part renders per request inside Suspense. */
async function ExploreContent({ searchParams }: Pick<Props, "searchParams">) {
  const [ctx, params] = await Promise.all([getRequestContext(), searchParams]);
  const filters = parseExploreFilters(params);
  const { type, ...options } = filters;

  const [providers, movieGenres, tvGenres, firstPage] = await Promise.all([
    getProviders(ctx.region, ctx.language),
    getGenres("movie", ctx.language),
    getGenres("tv", ctx.language),
    discoverTitles({ ...options, mediaType: type, region: ctx.region, language: ctx.language }),
  ]);

  return (
    <ExploreView
      filters={filters}
      initialPage={firstPage}
      providers={orderProviders(providers)}
      genres={{ movie: movieGenres, tv: tvGenres }}
    />
  );
}

export default async function ExplorePage({ searchParams }: Props) {
  const dict = await getDictionary();

  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 md:pt-14">
      <header className="mb-8 md:mb-10">
        <h1 className="marquee-text text-paper text-5xl sm:text-6xl">{dict.explore.title}</h1>
        <p className="text-paper-dim mt-2">{dict.explore.subtitle}</p>
      </header>
      <Suspense fallback={<ExploreSkeleton />}>
        <ExploreContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
