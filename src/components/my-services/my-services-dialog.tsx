"use client";

import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";
import { useApp } from "@/components/app-context";
import type { Provider } from "@/domain/catalog";
import { format, plural } from "@/i18n/format";
import { useMyServices } from "@/lib/my-services";

const COLLAPSED = 16;

/**
 * Button that opens the "My services" picker. Every click saves at once
 * (localStorage), so closing the dialog never loses a choice.
 */
export function MyServicesDialog({
  providers,
  children,
  triggerClassName = "",
}: {
  providers: Provider[];
  children: ReactNode;
  triggerClassName?: string;
}) {
  const { dict, intlLocale } = useApp();
  const t = dict.myServices;
  const dialog = useRef<HTMLDialogElement>(null);
  const { ids, toggle, save } = useMyServices();
  const [showAll, setShowAll] = useState(false);
  const selected = ids ?? [];

  // Chosen services stay visible even when the list is collapsed.
  const visible = showAll
    ? providers
    : providers.filter((provider, index) => index < COLLAPSED || selected.includes(provider.id));

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className={triggerClassName}>
        {children}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="my-services-title"
        className="bg-ink-2 text-paper border-line m-auto max-h-[85dvh] w-[min(42rem,calc(100%-2rem))] rounded-3xl border p-0 backdrop:bg-black/70"
        onClick={(event) => event.target === dialog.current && dialog.current?.close()}
      >
        <div className="bg-ink-2 border-line sticky top-0 z-10 border-b px-6 py-5">
          <h2 id="my-services-title" className="marquee-text text-3xl">
            {t.title}
          </h2>
          <p className="text-paper-dim mt-1 text-sm">{t.description}</p>
        </div>

        <div className="px-6 py-5">
          <ul className="flex flex-wrap gap-2">
            {visible.map((provider) => {
              const pressed = selected.includes(provider.id);
              return (
                <li key={provider.id}>
                  <button
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => toggle(provider.id)}
                    className="border-line text-paper-dim hover:border-paper-dim hover:text-paper aria-pressed:border-bulb aria-pressed:bg-bulb/12 aria-pressed:text-paper inline-flex min-h-10 items-center gap-2 rounded-full border py-1 pr-3.5 pl-1 text-sm transition-colors"
                  >
                    {provider.logoPath ? (
                      <Image src={provider.logoPath} alt="" width={30} height={30} className="rounded-full" />
                    ) : (
                      <span aria-hidden className="bg-ink-3 size-[30px] rounded-full" />
                    )}
                    <span className="max-w-44 truncate">{provider.name}</span>
                    {pressed && (
                      <span aria-hidden className="text-bulb">
                        ✓
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {providers.length > COLLAPSED && (
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((value) => !value)}
              className="text-bulb mt-4 text-sm underline-offset-4 hover:underline"
            >
              {showAll
                ? dict.explore.showFewerProviders
                : format(dict.explore.showMoreProviders, { count: providers.length })}
            </button>
          )}
        </div>

        <div className="bg-ink-2 border-line sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4">
          <div className="text-sm">
            <p className="text-paper" aria-live="polite">
              {plural(t.selected, selected.length, intlLocale)}
            </p>
            <p className="text-muted text-xs">{t.saved}</p>
          </div>
          <div className="flex items-center gap-4">
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => save([])}
                className="text-paper-dim hover:text-paper text-sm underline-offset-4 hover:underline"
              >
                {t.clear}
              </button>
            )}
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="bg-bulb text-ink h-11 rounded-full px-6 font-semibold"
            >
              {t.done}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
