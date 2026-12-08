import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Hero } from "@/components/home/hero";
import { TitleRail, TitleRailSkeleton } from "@/components/home/title-rail";
import { SectionHeading } from "@/components/ui/section-heading";
import type { Provider, TitleSummary } from "@/domain/catalog";
import { featuredProviders } from "@/domain/providers";
import { format } from "@/i18n/format";
import { getDictionary, getRequestContext, type RequestContext } from "@/i18n/server";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { routes } from "@/lib/routes";
import { discoverTitles, getProviders, getTitleDetails } from "@/server/catalog";

const PROVIDER_ROWS = 5;
/**
 * Rows below the fold skip style, layout and paint until they near the
 * viewport; the intrinsic size (about one rail) keeps the scrollbar honest.
 */
const LAZY_ROW = "[content-visibility:auto] [contain-intrinsic-size:auto_27rem]";
// Enough to fill two screens of a rail; "See all" opens the full list in Explore.
const ROW_LENGTH = 12;

/** Movies and shows on one service, interleaved by popularity. */
async function popularOn(ctx: RequestContext, providerId: number): Promise<TitleSummary[]> {
  const common = {
    region: ctx.region,
    providers: [providerId],
    monetization: ["flatrate" as const],
    language: ctx.language,
  };
  const [movies, shows] = await Promise.all([
    discoverTitles({ ...common, mediaType: "movie" }),
    discoverTitles({ ...common, mediaType: "tv" }),
  ]);
  return [...movies.items, ...shows.items].sort((a, b) => b.popularity - a.popularity).slice(0, ROW_LENGTH);
}

async function ProviderRow({ ctx, dict, provider }: { ctx: RequestContext; dict: Dictionary; provider: Provider }) {
  const titles = await popularOn(ctx, provider.id);
  if (titles.length === 0) return null;
  const label = format(dict.home.popularOn, { provider: provider.name });

  return (
    <section aria-labelledby={`row-${provider.id}`}>
      <SectionHeading
        id={`row-${provider.id}`}
        href={routes.explore(ctx.base, { providers: [provider.id], monetization: ["flatrate"] })}
        linkLabel={dict.common.seeAll}
        icon={
          provider.logoPath && (
            <Image src={provider.logoPath} alt="" width={36} height={36} className="rounded-lg ring-1 ring-white/10" />
          )
        }
      >
        {label}
      </SectionHeading>
      {/* The row heading already shows the service logo; cards keep their ticket serial. */}
      <TitleRail label={label} titles={titles} base={ctx.base} dict={dict} />
    </section>
  );
}

async function TopRatedRow({ ctx, dict }: { ctx: RequestContext; dict: Dictionary }) {
  const page = await discoverTitles({
    mediaType: "movie",
    region: ctx.region,
    monetization: ["flatrate"],
    sort: "rating",
    language: ctx.language,
  });
  if (page.items.length === 0) return null;
  const label = dict.home.topRated;

  return (
    <section aria-labelledby="row-top-rated">
      <SectionHeading
        id="row-top-rated"
        href={routes.explore(ctx.base, { sort: "rating", monetization: ["flatrate"] })}
        linkLabel={dict.common.seeAll}
      >
        {label}
      </SectionHeading>
      <TitleRail label={label} titles={page.items.slice(0, ROW_LENGTH)} base={ctx.base} dict={dict} />
    </section>
  );
}

function RadarTeaser({ ctx, dict }: { ctx: RequestContext; dict: Dictionary }) {
  return (
    <section className="border-line bg-ink-2 relative overflow-hidden rounded-2xl border p-8 sm:p-10">
      <div aria-hidden className="pointer-events-none absolute -top-6 right-6 hidden gap-1.5 sm:flex">
        {"RADAR".split("").map((letter, index) => (
          <span
            key={index}
            className="flap animate-flap text-bulb flex h-20 w-14 items-center justify-center rounded-md text-4xl"
            style={{ animationDelay: `${index * 90}ms` }}
          >
            {letter}
          </span>
        ))}
      </div>
      <h2 className="marquee-text text-paper text-4xl">{dict.home.radarTeaser.title}</h2>
      <p className="text-paper-dim mt-3 max-w-lg">{dict.home.radarTeaser.body}</p>
      <Link
        href={routes.radar(ctx.base)}
        className="border-bulb text-bulb hover:bg-bulb hover:text-ink mt-6 inline-flex h-11 items-center gap-2 rounded-full border px-5 font-semibold transition-colors"
      >
        {dict.home.radarTeaser.cta} <span aria-hidden>→</span>
      </Link>
    </section>
  );
}

function RowFallback() {
  return (
    <div>
      <div className="skeleton mb-4 h-9 w-72 rounded" />
      <TitleRailSkeleton />
    </div>
  );
}

export default async function HomePage() {
  const [ctx, dict] = await Promise.all([getRequestContext(), getDictionary()]);

  const [providers, trending] = await Promise.all([
    getProviders(ctx.region, ctx.language),
    discoverTitles({ mediaType: "movie", region: ctx.region, monetization: ["flatrate"], language: ctx.language }),
  ]);

  const featured = featuredProviders(providers).slice(0, PROVIDER_ROWS);
  const heroCandidate = trending.items.find((title) => title.backdropPath && title.overview);
  const hero = heroCandidate
    ? await getTitleDetails(heroCandidate.mediaType, heroCandidate.id, ctx.region, ctx.language)
    : null;

  return (
    <>
      {hero ? <Hero title={hero} base={ctx.base} dict={dict} /> : <h1 className="sr-only">{dict.home.nowShowing}</h1>}

      <div className="mx-auto max-w-7xl space-y-14 px-4 pt-6 sm:px-6">
        {featured.map((provider, index) => (
          <div key={provider.id} className={index === 0 ? "space-y-14" : `space-y-14 ${LAZY_ROW}`}>
            <Suspense fallback={<RowFallback />}>
              <ProviderRow ctx={ctx} dict={dict} provider={provider} />
            </Suspense>
            {index === 1 && <RadarTeaser ctx={ctx} dict={dict} />}
          </div>
        ))}
        <div className={LAZY_ROW}>
          <Suspense fallback={<RowFallback />}>
            <TopRatedRow ctx={ctx} dict={dict} />
          </Suspense>
        </div>
      </div>
    </>
  );
}
