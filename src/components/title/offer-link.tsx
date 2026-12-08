"use client";

import Image from "next/image";
import { useApp } from "@/components/app-context";
import type { Provider } from "@/domain/catalog";
import { useMyServices } from "@/lib/my-services";

/** One service offering the title; marked when it is one of the visitor's services. */
export function OfferLink({ provider, href }: { provider: Provider; href: string | null }) {
  const { dict } = useApp();
  const { ids } = useMyServices();
  const mine = ids?.includes(provider.id) ?? false;

  return (
    <a
      href={href ?? undefined}
      target="_blank"
      rel="noreferrer"
      title={provider.name}
      data-mine={mine || undefined}
      className="border-line bg-ink text-paper data-mine:border-bulb data-mine:bg-bulb/10 flex items-center gap-2.5 rounded-xl border py-1.5 pr-3.5 pl-1.5 text-sm transition-colors hover:border-[var(--tint)]"
    >
      {provider.logoPath && <Image src={provider.logoPath} alt="" width={32} height={32} className="rounded-lg" />}
      <span>
        {provider.name}
        {mine && (
          <span className="text-bulb block font-mono text-[0.65rem] tracking-widest uppercase">
            {dict.myServices.youSubscribe}
          </span>
        )}
      </span>
    </a>
  );
}
