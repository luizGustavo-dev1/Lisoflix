"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

/**
 * "My services": the streaming services a visitor subscribes to, kept in
 * localStorage so it works without an account and survives reloads.
 * Tabs stay in sync through the `storage` event.
 */

const STORAGE_KEY = "lisoflix:my-services";
const MAX_SERVICES = 60;

/** Reads a stored value defensively: storage is user-editable. */
export function parseServiceIds(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const ids = value.filter((id): id is number => Number.isInteger(id) && id > 0);
    return [...new Set(ids)].slice(0, MAX_SERVICES);
  } catch {
    return [];
  }
}

export function serializeServiceIds(ids: number[]): string {
  return JSON.stringify(parseServiceIds(JSON.stringify(ids)));
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readStorage(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    // Storage can be blocked (privacy settings); behave as "nothing saved".
    return "";
  }
}

/** On the server, and during hydration, the choice is unknown. */
const unknownOnServer = () => null;

export interface MyServices {
  /** Saved service ids; null until the browser has been read. */
  ids: number[] | null;
  save: (ids: number[]) => void;
  toggle: (id: number) => void;
}

export function useMyServices(): MyServices {
  const raw = useSyncExternalStore(subscribe, readStorage, unknownOnServer);
  const ids = useMemo(() => (raw === null ? null : parseServiceIds(raw)), [raw]);

  const save = useCallback((next: number[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, serializeServiceIds(next));
    } catch {
      return;
    }
    for (const listener of listeners) listener();
  }, []);

  const toggle = useCallback(
    (id: number) => {
      const current = parseServiceIds(readStorage());
      save(current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    },
    [save],
  );

  return { ids, save, toggle };
}
