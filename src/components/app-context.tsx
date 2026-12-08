"use client";

import { createContext, use, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";

export interface AppContextValue {
  locale: Locale;
  /** Uppercase ISO code. */
  region: string;
  language: string;
  intlLocale: string;
  /** URL prefix, e.g. "/pt". */
  base: string;
  dict: Dictionary;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = use(AppContext);
  if (!value) throw new Error("useApp must be used inside <AppProviders>");
  return value;
}

export function AppProviders({ value, children }: { value: AppContextValue; children: ReactNode }) {
  return <AppContext value={value}>{children}</AppContext>;
}
