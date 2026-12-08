import Link from "next/link";
import type { ReactNode } from "react";

/** Section title in marquee lettering, with an optional "see all" link. */
export function SectionHeading({
  children,
  href,
  linkLabel,
  icon,
  id,
}: {
  children: ReactNode;
  href?: string;
  linkLabel?: string;
  icon?: ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 id={id} className="marquee-text text-paper flex items-center gap-3 text-3xl sm:text-4xl">
        {icon}
        {children}
      </h2>
      {href && linkLabel && (
        <Link
          href={href}
          className="text-paper-dim decoration-line hover:text-bulb hover:decoration-bulb shrink-0 font-mono text-xs tracking-widest uppercase underline underline-offset-4"
        >
          {linkLabel} →
        </Link>
      )}
    </div>
  );
}
