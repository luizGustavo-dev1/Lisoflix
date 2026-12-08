import Image from "next/image";
import Link from "next/link";
import type { Provider, TitleSummary } from "@/domain/catalog";
import { Poster } from "./poster";

interface TicketCardProps {
  title: TitleSummary;
  href: string;
  /** Shown on the stub, e.g. the service a row is about. */
  provider?: Pick<Provider, "name" | "logoPath"> | null;
  typeLabel: string;
  priority?: boolean;
  sizes?: string;
}

const ratingFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * A title as a cinema ticket: poster on top, a perforated stub with the
 * title, year, score and the TMDB id printed as the ticket serial.
 */
export function TicketCard({ title, href, provider, typeLabel, priority, sizes }: TicketCardProps) {
  const hasRating = title.voteCount > 0 && title.rating > 0;

  return (
    <Link
      href={href}
      className="group ticket bg-ink-2 hover:bg-ink-3 relative block rounded-lg transition-[transform,background-color] duration-300 ease-out hover:-translate-y-1 focus-visible:-translate-y-1"
    >
      <Poster path={title.posterPath} title={title.title} priority={priority} sizes={sizes} className="rounded-t-lg" />

      <div className="ticket-stub flex h-[4.75rem] flex-col justify-between px-3 pt-2.5 pb-2">
        <h3 className="text-paper line-clamp-1 text-sm leading-tight font-semibold" title={title.title}>
          {title.title}
        </h3>
        <div className="text-muted flex items-end justify-between gap-2 font-mono text-[0.68rem]">
          <span className="flex items-center gap-1.5">
            <span className="sr-only">{typeLabel}</span>
            <span>{title.year ?? "—"}</span>
            {hasRating && (
              <span className="text-bulb">
                <span aria-hidden>★</span> {ratingFormat.format(title.rating)}
              </span>
            )}
          </span>
          {provider?.logoPath ? (
            <Image src={provider.logoPath} alt={provider.name} width={22} height={22} className="rounded-[5px]" />
          ) : (
            <span aria-hidden className="tracking-widest">
              Nº{String(title.id).padStart(7, "0")}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function TicketCardSkeleton() {
  return (
    <div className="ticket bg-ink-2 rounded-lg" aria-hidden>
      <div className="skeleton aspect-[2/3] rounded-t-lg" />
      <div className="ticket-stub h-[4.75rem] space-y-2 px-3 pt-3">
        <div className="skeleton h-3 w-3/4 rounded" />
        <div className="skeleton h-2.5 w-1/3 rounded" />
      </div>
    </div>
  );
}
