import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import { Suspense } from "react";
import { RadarBoard, type RadarService } from "@/components/radar/radar-board";
import type { Provider } from "@/domain/catalog";
import { format } from "@/i18n/format";
import { getDictionary, getRequestContext } from "@/i18n/server";
import { getProviders } from "@/server/catalog";
import { getRadar } from "@/server/radar";
import { RADAR_PROVIDER_IDS } from "@/server/radar/sync";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.radar.title, description: dict.radar.subtitle };
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="border-line text-paper-dim rounded-2xl border border-dashed p-8 text-center">{children}</p>;
}

/** The snapshot lives in the database: read it per request (cached), never at build time. */
async function RadarContent() {
  await connection();
  const [ctx, dict, radar] = await Promise.all([getRequestContext(), getDictionary(), getRadar()]);
  const t = dict.radar;

  if (!radar) return <Notice>{t.unavailable}</Notice>;
  if (!radar.lastRun) return <Notice>{t.noData}</Notice>;

  const providers = await getProviders(ctx.region, ctx.language);
  const byId = new Map<number, Provider>(providers.map((provider) => [provider.id, provider]));
  const services: RadarService[] = RADAR_PROVIDER_IDS.flatMap((id) => {
    const provider = byId.get(id);
    return provider ? [{ id, name: provider.name, logoPath: provider.logoPath }] : [];
  });

  const numbers = new Intl.NumberFormat(ctx.intlLocale);
  const lastSync = new Intl.DateTimeFormat(ctx.intlLocale, {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(radar.lastRun.finishedAt ?? `${radar.lastRun.day}T12:00:00Z`));
  const firstDay = new Intl.DateTimeFormat(ctx.intlLocale, { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${radar.trackingSince ?? radar.lastRun.day}T00:00:00Z`),
  );
  const trackedTotal = radar.tracked.reduce((sum, service) => sum + service.titles, 0);
  const trackedById = new Map(radar.tracked.map((service) => [service.providerId, service.titles]));
  // With a single day of snapshots there is nothing to compare yet.
  const onlyBaseline = radar.trackingSince === radar.lastRun.day;

  return (
    <>
      <div className="text-muted mb-8 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs tracking-widest uppercase">
        <span>{format(t.lastSync, { date: lastSync })}</span>
        <span>{format(t.tracked, { titles: numbers.format(trackedTotal), services: radar.tracked.length })}</span>
      </div>

      <ul className="mb-10 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9" aria-label={t.services}>
        {services.map((service) => (
          <li
            key={service.id}
            className="border-line bg-ink-2 flex flex-col items-center gap-2 rounded-xl border p-3 text-center"
          >
            {service.logoPath && <Image src={service.logoPath} alt="" width={40} height={40} className="rounded-lg" />}
            <span className="text-paper line-clamp-1 text-xs">{service.name}</span>
            <span className="text-bulb font-mono text-sm">{numbers.format(trackedById.get(service.id) ?? 0)}</span>
          </li>
        ))}
      </ul>

      {!radar.lastRun.complete && <p className="text-coral mb-6 text-sm">{t.partial}</p>}
      {onlyBaseline && (
        <p className="border-bulb/40 bg-bulb/5 text-paper mb-8 rounded-2xl border p-5">
          {format(t.baseline, { date: firstDay })}
        </p>
      )}

      <RadarBoard arrivals={radar.arrivals} departures={radar.departures} services={services} />
    </>
  );
}

function RadarSkeleton() {
  return (
    <div aria-hidden className="space-y-6">
      <div className="skeleton h-4 w-80 rounded" />
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
        {Array.from({ length: 9 }, (_, index) => (
          <div key={index} className="skeleton h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="skeleton h-24 rounded-2xl" />
        <div className="skeleton h-24 rounded-2xl" />
      </div>
    </div>
  );
}

export default async function RadarPage() {
  const dict = await getDictionary();
  const word = "RADAR";

  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 md:pt-14">
      <header className="mb-8">
        <p aria-hidden className="text-bulb mb-5 flex gap-1.5">
          {word.split("").map((letter, index) => (
            <span
              key={index}
              className="flap animate-flap flex h-14 w-10 items-center justify-center rounded-md text-3xl sm:h-16 sm:w-12"
              style={{ animationDelay: `${index * 90}ms` }}
            >
              {letter}
            </span>
          ))}
        </p>
        <h1 className="marquee-text text-paper text-5xl sm:text-6xl">{dict.radar.title}</h1>
        <p className="text-paper-dim mt-2 max-w-2xl">{dict.radar.subtitle}</p>
      </header>

      <Suspense fallback={<RadarSkeleton />}>
        <RadarContent />
      </Suspense>

      <aside className="border-line text-paper-dim mt-14 max-w-3xl border-t pt-6 text-sm leading-relaxed">
        {dict.radar.method}
      </aside>
    </div>
  );
}
