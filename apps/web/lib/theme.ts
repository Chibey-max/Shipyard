"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY } from "./theme-script";

export type Theme = "dark" | "light";

/** The browser bar's colour for each theme (the page background). */
const BAR: Record<Theme, string> = { dark: "#121110", light: "#ede3da" };

const listeners = new Set<() => void>();
let watching = false;

function read(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/** Some switches (the 3D rooms' own) set the attribute directly: watch it, so every switch shows the same state. */
function watch() {
  if (watching || typeof MutationObserver === "undefined") return;
  watching = true;
  new MutationObserver(() => {
    paintBar(read());
    listeners.forEach((l) => l());
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}

function subscribe(cb: () => void) {
  watch();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, read, () => "dark");
}

function paintBar(t: Theme) {
  let m = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');
  if (!m) {
    m = document.createElement("meta");
    m.name = "theme-color";
    document.head.appendChild(m);
  }
  m.content = BAR[t];
}

/**
 * Switch day and night. The new theme opens as a circle from the point that was tapped (the switch itself), over the
 * old one, in about three quarters of a second. Without View Transitions, or with reduced motion, it simply changes.
 */
export function setTheme(next: Theme, from?: { x: number; y: number }) {
  const d = document.documentElement;
  const apply = () => {
    d.dataset.theme = next;
    d.style.colorScheme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    paintBar(next);
    listeners.forEach((l) => l());
  };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (reduce || !doc.startViewTransition) return apply();
  const x = from?.x ?? window.innerWidth - 40;
  const y = from?.y ?? 40;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  d.style.setProperty("--tt-x", `${x}px`);
  d.style.setProperty("--tt-y", `${y}px`);
  d.style.setProperty("--tt-r", `${Math.ceil(r)}px`);
  d.dataset.themeTurn = "";
  const t = doc.startViewTransition(apply) as { finished?: Promise<unknown> };
  void t.finished?.finally(() => delete d.dataset.themeTurn);
}

/** The centre of an element, for setTheme's circle. */
export const centreOf = (el: Element) => {
  const b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
};

declare global {
  interface Window {
    __shipyardTheme?: (next: Theme, from?: { x: number; y: number }) => void;
  }
}

/** The 3D rooms' switch is plain script: it calls this when it is there. */
if (typeof window !== "undefined") window.__shipyardTheme = setTheme;
