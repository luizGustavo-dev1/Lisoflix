"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useApp } from "@/components/app-context";
import { LOCALES } from "@/i18n/config";
import { routes } from "@/lib/routes";

/** PT / EN toggle, preserving the current page and filters. */
export function LocaleSwitch() {
  const { locale, dict } = useApp();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.size ? `?${searchParams}` : "";

  return (
    <nav aria-label={dict.nav.language} className="border-line flex rounded-full border p-0.5 font-mono text-xs">
      {LOCALES.map((option) => (
        <Link
          key={option}
          href={routes.switchLocale(pathname, query, option)}
          hrefLang={option}
          aria-current={option === locale ? "true" : undefined}
          className="text-paper-dim hover:text-paper aria-[current=true]:bg-paper aria-[current=true]:text-ink rounded-full px-2.5 py-1.5 uppercase transition-colors"
        >
          {option}
        </Link>
      ))}
    </nav>
  );
}
