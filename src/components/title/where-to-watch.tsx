import Image from "next/image";
import { MONETIZATION_TYPES, type Availability } from "@/domain/catalog";
import type { Dictionary } from "@/i18n/dictionaries/en";

/** Offers in Brazil, grouped by access type. */
export function WhereToWatch({ availability, dict }: { availability: Availability; dict: Dictionary }) {
  const groups = MONETIZATION_TYPES.map((type) => ({ type, providers: availability.offers[type] })).filter(
    (group) => group.providers.length > 0,
  );

  return (
    <section aria-labelledby="where-to-watch" className="border-line bg-ink-2/70 rounded-2xl border p-6 backdrop-blur">
      <h2 id="where-to-watch" className="marquee-text text-paper text-3xl">
        {dict.title.whereToWatch}
      </h2>

      {groups.length > 0 ? (
        <dl className="mt-5 space-y-5">
          {groups.map(({ type, providers }) => (
            <div key={type}>
              <dt className="mb-2 font-mono text-xs tracking-widest text-[var(--tint)] uppercase">
                {dict.monetization[type]}
              </dt>
              <dd>
                <ul className="flex flex-wrap gap-3">
                  {providers.map((provider) => (
                    <li key={provider.id}>
                      <a
                        href={availability.link ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                        title={provider.name}
                        className="border-line bg-ink text-paper flex items-center gap-2.5 rounded-xl border py-1.5 pr-3.5 pl-1.5 text-sm transition-colors hover:border-[var(--tint)]"
                      >
                        {provider.logoPath && (
                          <Image src={provider.logoPath} alt="" width={32} height={32} className="rounded-lg" />
                        )}
                        {provider.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-paper-dim mt-4">{dict.title.notAvailable}</p>
      )}

      <p className="text-muted mt-6 text-xs">
        {availability.link ? (
          <a
            href={availability.link}
            target="_blank"
            rel="noreferrer"
            className="hover:text-paper underline underline-offset-4"
          >
            {dict.title.justWatch}
          </a>
        ) : (
          dict.title.justWatch
        )}
      </p>
    </section>
  );
}
