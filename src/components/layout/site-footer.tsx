import { getDictionary } from "@/i18n/server";

const REPO_URL = "https://github.com/luizGustavo-dev1/Lisoflix";

/** Required TMDB and JustWatch attribution, plus links for curious engineers. */
export async function SiteFooter() {
  const dict = await getDictionary();

  return (
    <footer className="border-line/70 mt-24 border-t">
      <div className="text-muted mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 text-sm sm:px-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl space-y-3">
          <div className="flex items-center gap-4">
            <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer" aria-label="TMDB">
              {/* Official TMDB logo (attribution requirement). */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/tmdb-logo.svg"
                alt="The Movie Database (TMDB)"
                width={273}
                height={36}
                className="h-2.5 w-auto"
                loading="lazy"
              />
            </a>
            <a
              href="https://www.justwatch.com"
              target="_blank"
              rel="noreferrer"
              className="text-paper-dim hover:text-paper font-mono text-xs tracking-wider uppercase"
            >
              JustWatch
            </a>
          </div>
          <p>{dict.footer.attribution}</p>
          <p>{dict.footer.justWatch}</p>
        </div>
        <div className="flex flex-col gap-2 md:items-end">
          <p className="marquee-text text-paper-dim text-2xl">Lisoflix</p>
          <p>{dict.footer.builtBy}</p>
          <div className="flex gap-4">
            {/* A route handler, not a page: a full navigation is intended. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/docs" className="decoration-line hover:text-paper underline underline-offset-4">
              {dict.footer.api}
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="decoration-line hover:text-paper underline underline-offset-4"
            >
              {dict.footer.source}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
