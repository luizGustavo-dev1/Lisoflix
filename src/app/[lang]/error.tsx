"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useApp } from "@/components/app-context";
import { EmptyScreen } from "@/components/ui/empty-screen";
import { routes } from "@/lib/routes";

/** Unexpected failure in a page (e.g. TMDB down): explain, and offer a retry. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const { dict, base } = useApp();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EmptyScreen
      code="500"
      title={dict.errors.genericTitle}
      body={dict.errors.genericBody}
      action={
        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => retry()}
            className="bg-bulb text-ink inline-flex h-11 items-center rounded-full px-5 font-semibold"
          >
            {dict.common.retry}
          </button>
          <Link href={routes.home(base)} className="text-paper-dim hover:text-paper underline-offset-4 hover:underline">
            {dict.errors.backHome}
          </Link>
        </div>
      }
    />
  );
}
