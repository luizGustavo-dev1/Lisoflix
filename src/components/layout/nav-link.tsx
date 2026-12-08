"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavItem {
  href: string;
  label: string;
  /** Only the exact path counts as current (used for Home). */
  exact?: boolean;
}

const LINK_CLASS =
  "relative px-1 py-1 text-sm font-medium tracking-wide text-paper-dim uppercase transition-colors hover:text-paper aria-[current=page]:text-bulb";

function Underline() {
  return (
    <span
      aria-hidden
      className="bg-bulb absolute inset-x-1 -bottom-0.5 h-0.5 origin-left scale-x-0 rounded transition-transform duration-300 [[aria-current=page]>&]:scale-x-100"
    />
  );
}

function CurrentAwareLinks({ links }: { links: NavItem[] }) {
  const pathname = usePathname();
  return links.map(({ href, label, exact }) => {
    const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
    return (
      <Link key={href} href={href} aria-current={active ? "page" : undefined} className={LINK_CLASS}>
        {label}
        <Underline />
      </Link>
    );
  });
}

/**
 * Main navigation links. `highlight` marks the current page, which needs the
 * URL: render the plain version as the Suspense fallback so the static shell
 * never waits on it.
 */
export function NavLinks({ links, highlight = false }: { links: NavItem[]; highlight?: boolean }) {
  if (highlight) return <CurrentAwareLinks links={links} />;
  return links.map(({ href, label }) => (
    <Link key={href} href={href} className={LINK_CLASS}>
      {label}
      <Underline />
    </Link>
  ));
}
