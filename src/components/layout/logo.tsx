import Link from "next/link";

/** The marquee sign: lettering inside a frame of chasing bulbs. */
export function Logo({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="group bulb-frame relative inline-flex shrink-0 items-center px-2.5 py-2"
      data-animate="true"
    >
      <span className="marquee-text text-paper group-hover:text-bulb text-[1.7rem] transition-colors">
        Liso<span className="text-bulb group-hover:text-paper">flix</span>
      </span>
    </Link>
  );
}
