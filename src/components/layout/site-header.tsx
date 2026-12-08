import { Suspense } from "react";
import { getDictionary, getRequestContext } from "@/i18n/server";
import { routes } from "@/lib/routes";
import { LocaleSwitch } from "./locale-switch";
import { Logo } from "./logo";
import { NavLinks } from "./nav-link";
import { SearchBox } from "./search-box";

export async function SiteHeader() {
  const [ctx, dict] = await Promise.all([getRequestContext(), getDictionary()]);

  const links = [
    { href: routes.home(ctx.base), label: dict.nav.home, exact: true },
    { href: routes.explore(ctx.base), label: dict.nav.explore },
    { href: routes.radar(ctx.base), label: dict.nav.radar },
  ];

  return (
    <header className="border-line/70 bg-ink/85 supports-[backdrop-filter]:bg-ink/70 sticky top-0 z-40 border-b backdrop-blur-md">
      <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 md:grid-cols-[auto_auto_1fr_auto]">
        <Logo href={routes.home(ctx.base)} label="Lisoflix" />

        <nav
          aria-label={dict.nav.menu}
          className="order-last col-span-3 flex items-center gap-5 md:order-none md:col-span-1"
        >
          {/* Static links first; the active-state version needs the URL, which streams in. */}
          <Suspense fallback={<NavLinks links={links} />}>
            <NavLinks links={links} highlight />
          </Suspense>
        </nav>

        <div className="hidden justify-end md:flex">
          <Suspense fallback={<span className="border-line bg-ink-2 h-10 w-full max-w-xs rounded-full border" />}>
            <SearchBox />
          </Suspense>
        </div>

        <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
          <Suspense fallback={<span className="border-line h-9 w-20 rounded-full border" aria-hidden />}>
            <LocaleSwitch />
          </Suspense>
        </div>

        <div className="col-span-3 md:hidden">
          <Suspense fallback={<span className="border-line bg-ink-2 block h-10 rounded-full border" />}>
            <SearchBox />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
