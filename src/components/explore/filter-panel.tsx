"use client";

import Image from "next/image";
import { useId, useState, type ReactNode } from "react";
import { useApp } from "@/components/app-context";
import { MEDIA_TYPES, MONETIZATION_TYPES, SORT_OPTIONS, type Genre, type Provider } from "@/domain/catalog";
import { MyServicesDialog } from "@/components/my-services/my-services-dialog";
import { format, plural } from "@/i18n/format";
import { isOnlyMine, withOnlyMine, type ParsedExploreFilters } from "@/lib/explore-filters";
import { useMyServices } from "@/lib/my-services";

const COLLAPSED_PROVIDERS = 12;
const RATINGS = [6, 7, 8] as const;
const DECADES = [2020, 2010, 2000, 1990] as const;
const CLASSICS_BEFORE = 1990;

function toggle<T>(list: T[] | undefined, value: T): T[] {
  const current = list ?? [];
  return current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
}

function Chip({
  pressed,
  onClick,
  children,
  className = "",
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1 text-sm transition-colors ${
        pressed
          ? "border-bulb bg-bulb/12 text-paper"
          : "border-line text-paper-dim hover:border-paper-dim hover:text-paper"
      } ${className}`}
    >
      {children}
    </button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-line border-t pt-5 first:border-t-0 first:pt-0">
      <h3 id={id} className="text-muted mb-3 font-mono text-xs tracking-[0.2em] uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Shortcut to the visitor's own services, saved in the browser. */
function MyServicesGroup({
  filters,
  providers,
  onChange,
}: {
  filters: ParsedExploreFilters;
  providers: Provider[];
  onChange: (next: ParsedExploreFilters) => void;
}) {
  const { dict, intlLocale } = useApp();
  const t = dict.myServices;
  const { ids } = useMyServices();
  const link = "text-bulb text-sm underline-offset-4 hover:underline";

  // Unknown until the browser storage is read; keep the space reserved.
  if (ids === null) return <div className="skeleton h-9 w-48 rounded-full" />;

  const empty = ids.length === 0;
  const active = isOnlyMine(filters, ids);

  // The dialog keeps the same place in the tree in both states, so picking
  // the first service does not unmount it while it is open.
  return (
    <div className={empty ? "" : "flex flex-wrap items-center gap-x-4 gap-y-2"}>
      {empty ? (
        <p className="text-paper-dim mb-3 text-sm">{t.description}</p>
      ) : (
        <Chip pressed={active} onClick={() => onChange(withOnlyMine(filters, ids, !active))}>
          <span aria-hidden className={active ? "text-bulb" : "text-muted"}>
            ★
          </span>
          {t.onlyMine}
          <span className="text-muted font-mono text-xs">{plural(t.selected, ids.length, intlLocale)}</span>
        </Chip>
      )}
      <MyServicesDialog
        providers={providers}
        triggerClassName={
          empty
            ? "border-bulb text-bulb hover:bg-bulb hover:text-ink inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors"
            : link
        }
      >
        {empty ? t.pick : t.edit}
      </MyServicesDialog>
    </div>
  );
}

/**
 * Every explore filter. Changes apply immediately (the URL is the state);
 * the parent decides how to navigate.
 */
export function FilterPanel({
  filters,
  providers,
  genres,
  onChange,
}: {
  filters: ParsedExploreFilters;
  providers: Provider[];
  genres: Genre[];
  onChange: (next: ParsedExploreFilters) => void;
}) {
  const { dict } = useApp();
  const t = dict.explore;
  const [showAllProviders, setShowAllProviders] = useState(false);
  const set = (patch: Partial<ParsedExploreFilters>) => onChange({ ...filters, ...patch });

  // Selected services stay visible even when the list is collapsed.
  const visibleProviders = showAllProviders
    ? providers
    : providers.filter((provider, index) => index < COLLAPSED_PROVIDERS || filters.providers?.includes(provider.id));

  const decadeSelected = (decade: number) => filters.yearFrom === decade && filters.yearTo === decade + 9;
  const classicsSelected = !filters.yearFrom && filters.yearTo === CLASSICS_BEFORE - 1;

  return (
    <div className="space-y-5">
      <Group title={dict.myServices.title}>
        <MyServicesGroup filters={filters} providers={providers} onChange={onChange} />
      </Group>

      <Group title={t.type}>
        <div className="border-line inline-flex rounded-full border p-1" role="group" aria-label={t.type}>
          {MEDIA_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={filters.type === type}
              // Genre ids differ between movies and TV, so switching type clears them.
              onClick={() => filters.type !== type && set({ type, genres: [] })}
              className="text-paper-dim hover:text-paper aria-pressed:bg-paper aria-pressed:text-ink rounded-full px-4 py-1.5 text-sm font-medium transition-colors"
            >
              {type === "movie" ? dict.common.movies : dict.common.tvShows}
            </button>
          ))}
        </div>
      </Group>

      <Group title={t.sort}>
        <div className="flex flex-wrap gap-2">
          {SORT_OPTIONS.map((sort) => (
            <Chip key={sort} pressed={filters.sort === sort} onClick={() => set({ sort })}>
              {t.sortOptions[sort]}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title={t.providers}>
        <ul className="flex flex-wrap gap-2">
          {visibleProviders.map((provider) => (
            <li key={provider.id}>
              <Chip
                pressed={filters.providers?.includes(provider.id) ?? false}
                onClick={() => set({ providers: toggle(filters.providers, provider.id) })}
                className="pl-1"
              >
                {provider.logoPath ? (
                  <Image src={provider.logoPath} alt="" width={26} height={26} className="rounded-full" />
                ) : (
                  <span aria-hidden className="bg-ink-3 size-[26px] rounded-full" />
                )}
                <span className="max-w-40 truncate">{provider.name}</span>
              </Chip>
            </li>
          ))}
        </ul>
        {providers.length > COLLAPSED_PROVIDERS && (
          <button
            type="button"
            aria-expanded={showAllProviders}
            onClick={() => setShowAllProviders((value) => !value)}
            className="text-bulb mt-3 text-sm underline-offset-4 hover:underline"
          >
            {showAllProviders ? t.showFewerProviders : format(t.showMoreProviders, { count: providers.length })}
          </button>
        )}
      </Group>

      <Group title={t.monetization}>
        <div className="flex flex-wrap gap-2">
          {MONETIZATION_TYPES.map((type) => (
            <Chip
              key={type}
              pressed={filters.monetization?.includes(type) ?? false}
              onClick={() => set({ monetization: toggle(filters.monetization, type) })}
            >
              {dict.monetization[type]}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title={t.genres}>
        <div className="flex flex-wrap gap-2">
          {genres.map((genre) => (
            <Chip
              key={genre.id}
              pressed={filters.genres?.includes(genre.id) ?? false}
              onClick={() => set({ genres: toggle(filters.genres, genre.id) })}
            >
              {genre.name}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title={t.minRating}>
        <div className="flex flex-wrap gap-2">
          <Chip pressed={!filters.minRating} onClick={() => set({ minRating: undefined })}>
            {t.any}
          </Chip>
          {RATINGS.map((rating) => (
            <Chip key={rating} pressed={filters.minRating === rating} onClick={() => set({ minRating: rating })}>
              <span aria-hidden className="text-bulb">
                ★
              </span>
              {rating}+
            </Chip>
          ))}
        </div>
      </Group>

      <Group title={t.years}>
        <div className="flex flex-wrap gap-2">
          <Chip
            pressed={!filters.yearFrom && !filters.yearTo}
            onClick={() => set({ yearFrom: undefined, yearTo: undefined })}
          >
            {t.any}
          </Chip>
          {DECADES.map((decade) => (
            <Chip
              key={decade}
              pressed={decadeSelected(decade)}
              onClick={() => set({ yearFrom: decade, yearTo: decade + 9 })}
            >
              {format(t.decade, { decade })}
            </Chip>
          ))}
          <Chip pressed={classicsSelected} onClick={() => set({ yearFrom: undefined, yearTo: CLASSICS_BEFORE - 1 })}>
            {format(t.before, { year: CLASSICS_BEFORE })}
          </Chip>
        </div>
      </Group>
    </div>
  );
}
