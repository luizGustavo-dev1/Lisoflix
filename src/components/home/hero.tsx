import Image from "next/image";
import Link from "next/link";
import type { TitleDetails } from "@/domain/catalog";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { routes } from "@/lib/routes";

/** Full-bleed "now showing" feature with the services it is on. */
export function Hero({ title, base, dict }: { title: TitleDetails; base: string; dict: Dictionary }) {
  const href = routes.title(base, title.mediaType, title.id);
  const services = title.availability.offers.flatrate.slice(0, 4);

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      {title.backdropPath && (
        <Image
          src={title.backdropPath}
          alt=""
          fill
          preload
          fetchPriority="high"
          // Dimmed under a gradient: phones get w500, dense screens w780.
          sizes="(min-width: 1200px) 1200px, (min-width: 640px) 100vw, 60vw"
          className="-z-10 object-cover object-[center_20%] opacity-70"
        />
      )}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,var(--color-ink)_8%,color-mix(in_oklab,var(--color-ink)_70%,transparent)_45%,transparent_80%),linear-gradient(0deg,var(--color-ink)_2%,transparent_45%)]"
      />

      <div className="mx-auto flex min-h-[68svh] max-w-7xl flex-col justify-end px-4 pt-24 pb-12 sm:px-6 lg:min-h-[74svh]">
        <p
          className="bulb-frame animate-rise text-bulb mb-5 inline-flex w-fit px-3 py-2 font-mono text-xs tracking-[0.25em] uppercase"
          data-animate="true"
        >
          {dict.home.nowShowing}
        </p>
        <h1
          id="hero-title"
          className="marquee-text animate-rise text-paper max-w-3xl text-6xl text-balance [animation-delay:80ms] sm:text-7xl lg:text-8xl"
        >
          {title.title}
        </h1>
        {title.tagline && (
          <p className="animate-rise text-paper-dim mt-4 max-w-xl text-lg italic [animation-delay:140ms]">
            {title.tagline}
          </p>
        )}
        <p className="animate-rise text-paper-dim mt-3 line-clamp-3 max-w-xl [animation-delay:180ms]">
          {title.overview}
        </p>

        <div className="animate-rise mt-7 flex flex-wrap items-center gap-5 [animation-delay:240ms]">
          <Link
            href={href}
            className="bg-bulb text-ink inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold shadow-[0_0_30px_-6px_var(--color-bulb)] transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            {dict.home.heroCta}
            <span aria-hidden>→</span>
          </Link>
          {services.length > 0 && (
            <ul className="flex items-center gap-2" aria-label={dict.monetization.flatrate}>
              {services.map((service) => (
                <li key={service.id}>
                  {service.logoPath && (
                    <Image
                      src={service.logoPath}
                      alt={service.name}
                      title={service.name}
                      width={40}
                      height={40}
                      className="rounded-lg ring-1 ring-white/10"
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
