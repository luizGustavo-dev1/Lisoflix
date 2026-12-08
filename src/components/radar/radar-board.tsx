"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { useApp } from "@/components/app-context";
import type { RadarTitle } from "@/domain/radar";
import { routes } from "@/lib/routes";

export interface RadarService {
  id: number;
  name: string;
  logoPath: string | null;
}

type View = "arrivals" | "departures";

/** A number as split-flap tiles, e.g. 24 → "0" "2" "4". */
function FlapNumber({ value, className = "" }: { value: number; className?: string }) {
  const digits = String(Math.min(value, 999)).padStart(3, "0").split("");
  return (
    <span aria-hidden className={`flex gap-0.5 ${className}`}>
      {digits.map((digit, index) => (
        <span key={index} className="flap flex h-9 w-7 items-center justify-center rounded text-xl">
          {digit}
        </span>
      ))}
    </span>
  );
}

function groupByDay(items: RadarTitle[]): [string, RadarTitle[]][] {
  const groups = new Map<string, RadarTitle[]>();
  for (const item of items) groups.set(item.date, [...(groups.get(item.date) ?? []), item]);
  return [...groups.entries()];
}

/**
 * The departures board: what arrived and what left, per day and service.
 * All data comes from the server; tabs and filters are local state.
 */
export function RadarBoard({
  arrivals,
  departures,
  services,
}: {
  arrivals: RadarTitle[];
  departures: RadarTitle[];
  services: RadarService[];
}) {
  const { dict, base, locale, intlLocale } = useApp();
  const t = dict.radar;
  const tabsId = useId();
  const [view, setView] = useState<View>("arrivals");
  const [serviceId, setServiceId] = useState<number | null>(null);

  const byId = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);
  const items = view === "arrivals" ? arrivals : departures;
  const visible = serviceId === null ? items : items.filter((item) => item.providerId === serviceId);
  const counts = useMemo(() => {
    const result = new Map<number, number>();
    for (const item of items) result.set(item.providerId, (result.get(item.providerId) ?? 0) + 1);
    return result;
  }, [items]);

  const dayFormat = new Intl.DateTimeFormat(intlLocale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const tabs: { view: View; label: string; count: number; tone: string }[] = [
    { view: "arrivals", label: t.arrivals, count: arrivals.length, tone: "text-teal" },
    { view: "departures", label: t.departures, count: departures.length, tone: "text-coral" },
  ];

  return (
    <div>
      <div role="tablist" aria-label={t.week} className="grid gap-3 sm:grid-cols-2">
        {tabs.map((tab) => {
          const selected = tab.view === view;
          return (
            <button
              key={tab.view}
              type="button"
              role="tab"
              id={`${tabsId}-${tab.view}`}
              aria-selected={selected}
              aria-controls={`${tabsId}-panel`}
              onClick={() => {
                setView(tab.view);
                setServiceId(null);
              }}
              className={`flex items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-colors sm:p-5 ${
                selected ? "border-bulb bg-ink-2" : "border-line hover:border-paper-dim"
              }`}
            >
              <span>
                <span className={`marquee-text block text-3xl ${selected ? "text-paper" : "text-paper-dim"}`}>
                  {tab.label}
                </span>
                <span className="text-muted font-mono text-xs tracking-widest uppercase">{t.week}</span>
              </span>
              <span className={tab.tone}>
                <span className="sr-only">{tab.count}</span>
                <FlapNumber value={tab.count} />
              </span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`${tabsId}-panel`} aria-labelledby={`${tabsId}-${view}`} className="mt-8">
        {items.length > 0 && (
          <div role="group" aria-label={t.services} className="mb-6 flex flex-wrap gap-2">
            {[
              { id: null, name: t.allServices, logoPath: null, count: items.length },
              ...services
                .filter((service) => counts.has(service.id))
                .map((service) => ({ ...service, count: counts.get(service.id) ?? 0 })),
            ].map((option) => (
              <button
                key={option.id ?? "all"}
                type="button"
                aria-pressed={serviceId === option.id}
                onClick={() => setServiceId(option.id)}
                className="border-line text-paper-dim hover:border-paper-dim hover:text-paper aria-pressed:border-bulb aria-pressed:bg-bulb/12 aria-pressed:text-paper inline-flex min-h-9 items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm transition-colors"
              >
                {option.logoPath ? (
                  <Image src={option.logoPath} alt="" width={26} height={26} className="rounded-full" />
                ) : (
                  <span className="w-1.5" />
                )}
                {option.name}
                <span className="text-muted font-mono text-xs">{option.count}</span>
              </button>
            ))}
          </div>
        )}

        {visible.length === 0 ? (
          <p className="border-line text-paper-dim rounded-2xl border border-dashed p-10 text-center">
            {view === "arrivals" ? t.noArrivals : t.noDepartures}
          </p>
        ) : (
          <div className="space-y-8">
            {groupByDay(visible).map(([day, titles]) => (
              <section key={day} aria-labelledby={`${tabsId}-${day}`}>
                <h3
                  id={`${tabsId}-${day}`}
                  className="text-bulb border-line mb-2 flex items-center justify-between border-b pb-2 font-mono text-xs tracking-[0.2em] uppercase"
                >
                  <span>{dayFormat.format(new Date(`${day}T00:00:00Z`))}</span>
                  <span className="text-muted">{titles.length}</span>
                </h3>
                <ul className="divide-line divide-y">
                  {titles.map((item) => {
                    const service = byId.get(item.providerId);
                    // Titles are stored as shown in Brazil; English readers get the original.
                    const name = locale === "en" ? item.originalTitle : item.title;
                    return (
                      <li key={`${item.providerId}-${item.mediaType}-${item.id}`}>
                        <Link
                          href={routes.title(base, item.mediaType, item.id)}
                          className="group hover:bg-ink-2 -mx-2 flex items-center gap-4 rounded-lg px-2 py-2.5 transition-colors"
                        >
                          <span className="bg-ink-3 relative h-15 w-10 shrink-0 overflow-hidden rounded">
                            {item.posterPath && (
                              <Image src={item.posterPath} alt="" fill sizes="40px" className="object-cover" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="text-paper group-hover:text-bulb line-clamp-1 font-medium transition-colors">
                              {name}
                            </span>
                            <span className="text-muted font-mono text-xs">
                              {item.mediaType === "movie" ? dict.common.movie : dict.common.tv}
                              {item.year ? ` · ${item.year}` : ""}
                            </span>
                          </span>
                          {service && (
                            <span className="text-paper-dim flex shrink-0 items-center gap-2 text-sm">
                              <span className="hidden sm:inline">{service.name}</span>
                              {service.logoPath && (
                                <Image
                                  src={service.logoPath}
                                  alt={service.name}
                                  width={28}
                                  height={28}
                                  className="rounded-md"
                                />
                              )}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
