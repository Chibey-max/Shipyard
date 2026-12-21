"use client";

import { useEffect, useState } from "react";
import type { NpmDownloads } from "./npm";

// One read per page: every count on the page shares it.
let req: Promise<NpmDownloads> | null = null;

export function loadNpm(): Promise<NpmDownloads> {
  if (!req) {
    req = fetch("/api/npm").then(async (r) => {
      if (!r.ok) throw new Error(`npm counts answered ${r.status}`);
      return (await r.json()) as NpmDownloads;
    });
    // a failed read may be tried again by the next count that asks
    req.catch(() => (req = null));
  }
  return req;
}

/** `start` decides when to read; the deck passes its own so the count waits for the 3D yard. Keep it stable. */
export function useNpm(start?: (go: () => void) => () => void): { npm: NpmDownloads | null; failed: boolean } {
  const [state, setState] = useState<{ npm: NpmDownloads | null; failed: boolean }>({ npm: null, failed: false });
  useEffect(() => {
    let stop = false;
    const go = () => {
      loadNpm().then(
        (npm) => !stop && setState({ npm, failed: false }),
        () => !stop && setState({ npm: null, failed: true }),
      );
    };
    let cancel = () => {};
    if (start) cancel = start(go);
    else go();
    return () => {
      stop = true;
      cancel();
    };
  }, [start]);
  return state;
}

const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** 2026-12-11 → 11 Dec. npm counts days in UTC. */
export const npmDay = (date: string) => dayFmt.format(new Date(`${date}T00:00:00Z`));
export const fmt = (n: number) => n.toLocaleString("en-US");
/** @shipyard-me/cli → cli */
export const shortName = (name: string) => name.replace(/^@shipyard-me\//, "");

/** "since 11 Dec" while the first release is inside npm's window, then "in the last 30 days". */
export const npmSpan = (npm: NpmDownloads) => (npm.sinceRelease ? `since ${npmDay(npm.from)}` : "in the last 30 days");

/** The latest day npm has counted, as a reader would say it. */
export function npmLatest(npm: NpmDownloads): string {
  const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  return npm.to === y ? "yesterday" : `on ${npmDay(npm.to)}`;
}

/** A monotone curve through the points (Fritsch-Carlson): smooth like water, never above a peak or below zero. */
export function tidePath(pts: [number, number][]): string {
  const n = pts.length;
  if (!n) return "";
  if (n === 1) return `M${pts[0][0]},${pts[0][1]}`;
  const dx: number[] = [];
  const s: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1][0] - pts[i][0];
    s[i] = (pts[i + 1][1] - pts[i][1]) / dx[i];
  }
  const m: number[] = [s[0]];
  for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : (s[i - 1] + s[i]) / 2;
  m[n - 1] = s[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (s[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / s[i];
    const b = m[i + 1] / s[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * s[i];
      m[i + 1] = t * b * s[i];
    }
  }
  const r = (v: number) => Math.round(v * 100) / 100;
  let d = `M${r(pts[0][0])},${r(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const k = dx[i] / 3;
    d += `C${r(x0 + k)},${r(y0 + m[i] * k)},${r(x1 - k)},${r(y1 - m[i + 1] * k)},${r(x1)},${r(y1)}`;
  }
  return d;
}

/** A swallowtail pennant flying from a mast top at (x, y), pointing right, or left near the right edge. */
export function pennant(x: number, y: number, w: number, h: number, left = false): string {
  const d = left ? -1 : 1;
  const r = (v: number) => Math.round(v * 100) / 100;
  return `M${r(x)},${r(y)}h${r(d * w)}l${r(-d * w * 0.32)},${r(h / 2)}l${r(d * w * 0.32)},${r(h / 2)}h${r(-d * w)}z`;
}
