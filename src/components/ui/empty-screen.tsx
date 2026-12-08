import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Full-height message screen used for 404 and error states:
 * a dark marquee with a few bulbs "burnt out".
 */
export function EmptyScreen({
  code,
  title,
  body,
  action,
}: {
  code: string;
  title: string;
  body: string;
  action?: ReactNode | { href: string; label: string };
}) {
  return (
    <section className="mx-auto flex min-h-[60svh] max-w-2xl flex-col items-center justify-center px-6 py-20 text-center">
      <p aria-hidden className="flex gap-1.5">
        {code.split("").map((char, index) => (
          <span
            key={index}
            className="flap animate-flap text-bulb flex h-20 w-14 items-center justify-center rounded-md text-4xl"
            style={{ animationDelay: `${index * 110}ms` }}
          >
            {char}
          </span>
        ))}
      </p>
      <h1 className="marquee-text text-paper mt-8 text-5xl text-balance">{title}</h1>
      <p className="text-paper-dim mt-4">{body}</p>
      {action && (
        <div className="mt-8">
          {typeof action === "object" && action !== null && "href" in action ? (
            <Link
              href={action.href}
              className="border-bulb text-bulb hover:bg-bulb hover:text-ink inline-flex h-11 items-center rounded-full border px-5 font-semibold transition-colors"
            >
              {action.label}
            </Link>
          ) : (
            action
          )}
        </div>
      )}
    </section>
  );
}
