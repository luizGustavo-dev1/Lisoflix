"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useApp } from "@/components/app-context";
import { routes } from "@/lib/routes";

const DEBOUNCE_MS = 350;
const MIN_LENGTH = 2;

/**
 * Global search. Typing updates the search page after a short pause
 * (replacing history, so Back does not walk through every keystroke);
 * Enter searches immediately. Press "/" anywhere to focus it.
 */
export function SearchBox() {
  const { base, dict } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const onSearchPage = pathname === routes.search(base);
  const [value, setValue] = useState(onSearchPage ? (searchParams.get("q") ?? "") : "");
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  // The header renders one box for mobile and one for desktop: ids must differ.
  const inputId = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable=true]");
      if (event.key === "/" && !typing) {
        event.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  function go(query: string, mode: "push" | "replace") {
    const trimmed = query.trim();
    if (trimmed.length < MIN_LENGTH) return;
    startTransition(() => router[mode](routes.search(base, trimmed)));
  }

  return (
    <form
      role="search"
      className="relative w-full md:max-w-xs"
      onSubmit={(event) => {
        event.preventDefault();
        clearTimeout(timer.current);
        go(value, onSearchPage ? "replace" : "push");
      }}
    >
      <label htmlFor={inputId} className="sr-only">
        {dict.nav.search}
      </label>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className="text-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="8.5" cy="8.5" r="5.5" />
        <path d="m13 13 4 4" strokeLinecap="round" />
      </svg>
      <input
        ref={input}
        id={inputId}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        value={value}
        placeholder={dict.nav.searchPlaceholder}
        onChange={(event) => {
          const next = event.target.value;
          setValue(next);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => go(next, onSearchPage ? "replace" : "push"), DEBOUNCE_MS);
        }}
        className="border-line bg-ink-2 text-paper placeholder:text-muted focus:border-bulb/70 h-10 w-full rounded-full border pr-10 pl-9 text-sm focus:outline-none"
      />
      {pending ? (
        <span
          aria-hidden
          className="bg-bulb absolute top-1/2 right-3 size-3 -translate-y-1/2 animate-ping rounded-full"
        />
      ) : (
        <kbd className="border-line text-muted pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border px-1.5 font-mono text-[0.65rem] md:block">
          /
        </kbd>
      )}
    </form>
  );
}
