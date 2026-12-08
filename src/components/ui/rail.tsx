"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Horizontal scroller with snap points and previous/next buttons that only
 * appear when there is something to scroll to. Works with touch, trackpad
 * and keyboard (the items themselves are focusable links).
 */
export function Rail({
  label,
  children,
  previous,
  next,
}: {
  label: string;
  previous: string;
  next: string;
  children: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const update = () =>
      setEdges({
        start: element.scrollLeft <= 4,
        end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 4,
      });
    element.addEventListener("scroll", update, { passive: true });
    // Its first callback runs after layout, so measuring here never forces a
    // synchronous layout while the page hydrates.
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      element.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  function page(direction: 1 | -1) {
    const element = scroller.current;
    if (element) element.scrollBy({ left: direction * element.clientWidth * 0.85, behavior: "smooth" });
  }

  const button =
    "absolute top-[38%] z-10 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-ink/90 text-paper shadow-lg backdrop-blur transition-opacity hover:border-bulb hover:text-bulb md:flex disabled:pointer-events-none disabled:opacity-0";

  return (
    <div className="group/rail relative">
      <div
        ref={scroller}
        role="region"
        aria-label={label}
        className="rail -mx-4 flex scroll-px-4 gap-4 overflow-x-auto px-4 pt-1 pb-4 sm:-mx-6 sm:scroll-px-6 sm:px-6"
      >
        {children}
      </div>
      <button
        type="button"
        aria-label={previous}
        disabled={edges.start}
        onClick={() => page(-1)}
        className={`${button} -left-3`}
      >
        <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m10 3-5 5 5 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button
        type="button"
        aria-label={next}
        disabled={edges.end}
        onClick={() => page(1)}
        className={`${button} -right-3`}
      >
        <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m6 3 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
