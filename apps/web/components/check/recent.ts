"use client";

import { useSyncExternalStore } from "react";

const KEY = "shipyard-recent-checks";
const MAX = 5;
const listeners = new Set<() => void>();
let snapshot: string[] | null = null;

function read(): string[] {
  if (snapshot) return snapshot;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    snapshot = Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, MAX) : [];
  } catch {
    snapshot = [];
  }
  return snapshot;
}

const EMPTY: string[] = [];

/** The last few addresses checked on this device. Kept in localStorage only. */
export function useRecentChecks() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => EMPTY,
  );
}

export function rememberCheck(me1: string) {
  const next = [me1, ...read().filter((a) => a !== me1)].slice(0, MAX);
  snapshot = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l());
}

export function clearChecks() {
  snapshot = [];
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l());
}
