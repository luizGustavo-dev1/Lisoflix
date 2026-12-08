import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { TitleRail } from "@/components/home/title-rail";
import { CastRail } from "@/components/title/cast-rail";
import { Trailer } from "@/components/title/trailer";
import { WhereToWatch } from "@/components/title/where-to-watch";
import { Poster } from "@/components/ui/poster";
import { SectionHeading } from "@/components/ui/section-heading";
import { MEDIA_TYPES, type MediaType, type TitleDetails } from "@/domain/catalog";
import { format, plural } from "@/i18n/format";
import { getDictionary, getRequestContext } from "@/i18n/server";
import { routes } from "@/lib/routes";
import { TMDB_IMAGE_BASE } from "@/lib/tmdb-image-loader";
import { getTitleDetails } from "@/server/catalog";
import { getPosterTint } from "@/server/images/poster-tint";

type Props = PageProps<"/[lang]/title/[type]/[id]">;

async function loadTitle(params: Props["params"]): Promise<TitleDetails> {
  const { type, id } = await params;
  const numericId = Number(id);
  if (!(MEDIA_TYPES as readonly string[]).includes(type) || !Number.isInteger(numericId) || numericId <= 0) {
    notFound();
  }
  const ctx = await getRequestContext();
  const details = await getTitleDetails(type as MediaType, numericId, ctx.region, ctx.language);
  if (!details) notFound();
  return details;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const title = await loadTitle(params);
  const name = title.year ? `${title.title} (${title.year})` : title.title;
  const image = title.backdropPath ?? title.posterPath;
  return {
    title: name,
    description: title.overview.slice(0, 200) || undefined,
    openGraph: {
      title: name,
      description: title.overview.slice(0, 200) || undefined,
      type: title.mediaType === "movie" ? "video.movie" : "video.tv_show",
      images: image ? [{ url: `${TMDB_IMAGE_BASE}/w780${image}` }] : undefined,
    },
  };
}

function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours}h${rest ? ` ${rest}min` : ""}` : `${rest}min`;
}

/** schema.org data so search engines understand the page. */
function JsonLd({ title }: { title: TitleDetails }) {
  const data = {
    "@context": "https://schema.org",
    "@type": title.mediaType === "movie" ? "Movie" : "TVSeries",
    name: title.title,
    alternateName: title.originalTitle !== title.title ? title.originalTitle : undefined,
    description: title.overview || undefined,
    datePublished: title.releaseDate ?? undefined,
    image: title.posterPath ? `${TMDB_IMAGE_BASE}/w500${title.posterPath}` : undefined,
    genre: title.genres.map((genre) => genre.name),
    aggregateRating:
      title.voteCount > 0
        ? { "@type": "AggregateRating", ratingValue: title.rating, ratingCount: title.voteCount, bestRating: 10 }
        : undefined,
  };
  return (
    <script
      type="application/ld+json"
      // Escape "<" so a title can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export default async function TitlePage({ params }: Props) {
  const [title, ctx, dict] = await Promise.all([loadTitle(params), getRequestContext(), getDictionary()]);
  const tint = await getPosterTint(title.posterPath);
  const typeLabel = title.mediaType === "movie" ? dict.common.movie : dict.common.tv;
  const rating = new Intl.NumberFormat(ctx.intlLocale, { maximumFractionDigits: 1 }).format(title.rating);

  const facts = [
    title.year?.toString(),
    title.runtimeMinutes ? formatRuntime(title.runtimeMinutes) : null,
    title.seasons ? plural(dict.common.seasons, title.seasons, ctx.intlLocale) : null,
  ].filter(Boolean);

  return (
    <article style={{ "--tint": tint } as CSSProperties}>
      <JsonLd title={title} />

      <header className="relative isolate overflow-hidden">
        {title.backdropPath && (
          <Image
            src={title.backdropPath}
            alt=""
            fill
            preload
            fetchPriority="high"
            // At 30% opacity a lighter file looks the same: phones get w500.
            sizes="(min-width: 1024px) 1200px, 50vw"
            className="-z-20 object-cover object-top opacity-30"
          />
        )}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_80%_60%_at_70%_0%,color-mix(in_oklab,var(--tint)_22%,transparent),transparent),linear-gradient(0deg,var(--color-ink)_5%,color-mix(in_oklab,var(--color-ink)_75%,transparent)_60%,color-mix(in_oklab,var(--color-ink)_40%,transparent))]"
        />

        <div className="mx-auto grid max-w-7xl gap-8 px-4 pt-10 pb-12 sm:px-6 md:grid-cols-[260px_1fr] md:gap-12 md:pt-16 lg:grid-cols-[300px_1fr]">
          <div className="ticket animate-rise bg-ink-2 mx-auto w-52 shrink-0 overflow-hidden rounded-xl shadow-[0_30px_80px_-30px_var(--tint)] md:w-full">
            <Poster path={title.posterPath} title={title.title} priority sizes="(min-width: 1024px) 300px, 260px" />
            <div className="ticket-stub text-muted flex h-[4.75rem] items-center justify-between px-4 font-mono text-[0.7rem] tracking-widest uppercase">
              <span>{dict.common.admitOne}</span>
              <span className="text-[var(--tint)]">Nº{String(title.id).padStart(7, "0")}</span>
            </div>
          </div>

          <div className="animate-rise flex flex-col justify-end [animation-delay:100ms]">
            <p className="font-mono text-xs tracking-[0.25em] text-[var(--tint)] uppercase">{typeLabel}</p>
            <h1 className="marquee-text text-paper mt-3 text-5xl text-balance sm:text-6xl lg:text-7xl">
              {title.title}
            </h1>
            {title.originalTitle !== title.title && <p className="text-paper-dim mt-2 italic">{title.originalTitle}</p>}

            <div className="text-paper-dim mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {facts.map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
              {title.certification && (
                <span
                  title={dict.title.ageRating}
                  className="border-paper-dim/50 text-paper rounded border px-1.5 py-0.5 font-mono text-xs"
                >
                  {title.certification}
                </span>
              )}
              {title.voteCount > 0 && (
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="text-[var(--tint)]">
                    ★
                  </span>
                  <strong className="text-paper">{rating}</strong>
                  <span className="text-muted">
                    (
                    {format(dict.common.votes, {
                      count: new Intl.NumberFormat(ctx.intlLocale).format(title.voteCount),
                    })}
                    )
                  </span>
                </span>
              )}
            </div>

            {title.genres.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2" aria-label={dict.explore.genres}>
                {title.genres.map((genre) => (
                  <li key={genre.id}>
                    <Link
                      href={routes.explore(ctx.base, { type: title.mediaType, genres: [genre.id] })}
                      className="border-line text-paper-dim hover:text-paper inline-flex rounded-full border px-3 py-1 text-xs transition-colors hover:border-[var(--tint)]"
                    >
                      {genre.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {title.tagline && <p className="text-paper mt-6 text-lg italic">“{title.tagline}”</p>}
            <p className="text-paper-dim mt-3 max-w-2xl leading-relaxed">
              {title.overview || dict.title.overviewMissing}
            </p>

            {title.creators.length > 0 && (
              <p className="mt-5 text-sm">
                <span className="text-muted font-mono text-xs tracking-widest uppercase">
                  {title.mediaType === "movie" ? dict.title.directedBy : dict.title.createdBy}
                </span>{" "}
                <span className="text-paper">{title.creators.map((person) => person.name).join(", ")}</span>
              </p>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_400px]">
        {/* First in the page (and on phones, first on screen): it is what visitors come for. */}
        <aside className="lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:self-start">
          <WhereToWatch availability={title.availability} dict={dict} />
        </aside>
        <div className="min-w-0 space-y-12 lg:col-start-1 lg:row-start-1">
          {title.trailer && (
            <section aria-labelledby="trailer">
              <SectionHeading id="trailer">{dict.title.trailer}</SectionHeading>
              <Trailer
                videoKey={title.trailer.key}
                name={title.trailer.name}
                playLabel={format(dict.title.playTrailer, { name: title.trailer.name })}
              />
            </section>
          )}
          {title.cast.length > 0 && (
            <section aria-labelledby="cast" className="[contain-intrinsic-size:auto_16rem] [content-visibility:auto]">
              <SectionHeading id="cast">{dict.title.cast}</SectionHeading>
              <CastRail cast={title.cast} dict={dict} />
            </section>
          )}
        </div>
      </div>

      {title.recommendations.length > 0 && (
        <section
          aria-labelledby="recommendations"
          // Below the fold: skip rendering work until it scrolls near.
          className="mx-auto mt-16 max-w-7xl px-4 [contain-intrinsic-size:auto_27rem] [content-visibility:auto] sm:px-6"
        >
          <SectionHeading id="recommendations">{dict.title.recommendations}</SectionHeading>
          <TitleRail label={dict.title.recommendations} titles={title.recommendations} base={ctx.base} dict={dict} />
        </section>
      )}
    </article>
  );
}
