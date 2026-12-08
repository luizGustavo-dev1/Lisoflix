import type { Provider, TitleSummary } from "@/domain/catalog";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { routes } from "@/lib/routes";
import { Rail } from "@/components/ui/rail";
import { TicketCard, TicketCardSkeleton } from "@/components/ui/ticket-card";

const ITEM = "w-[42vw] shrink-0 sm:w-44 lg:w-48";
const SIZES = "(min-width: 1024px) 192px, (min-width: 640px) 176px, 42vw";

export function TitleRail({
  label,
  titles,
  base,
  dict,
  provider,
}: {
  label: string;
  titles: TitleSummary[];
  base: string;
  dict: Dictionary;
  provider?: Provider | null;
}) {
  return (
    <Rail label={label} previous={dict.common.previous} next={dict.common.next}>
      {titles.map((title) => (
        <div key={`${title.mediaType}-${title.id}`} className={ITEM}>
          <TicketCard
            title={title}
            href={routes.title(base, title.mediaType, title.id)}
            provider={provider}
            typeLabel={title.mediaType === "movie" ? dict.common.movie : dict.common.tv}
            sizes={SIZES}
          />
        </div>
      ))}
    </Rail>
  );
}

export function TitleRailSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden pb-4" aria-hidden>
      {Array.from({ length: 7 }, (_, index) => (
        <div key={index} className={ITEM}>
          <TicketCardSkeleton />
        </div>
      ))}
    </div>
  );
}
