"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useNetworkStatus } from "@/components/shipyard/network-pill";
import { NAV_LINKS } from "@/lib/site";
import { centreOf, setTheme, useTheme } from "@/lib/theme";
import { LogoMark } from "./logo";

/** What each place is for, one line each, so the menu reads as a map of the yard and not a list of words. */
const HINTS: Record<string, string> = {
  "/": "The yard, from the top",
  "/verify": "Is this address an ME ID?",
  "/check": "Test a wallet against your gate",
  "/doctor": "Paste any ME error",
  "/templates": "Contracts that check ME ID",
  "/docs": "Guides, kits and reference",
};

const PLACES = [{ href: "/", label: "The yard" }, ...NAV_LINKS];
const SEALS = ["舟", "一", "二", "三", "四", "五"];

const LIVE = {
  loading: { word: "Checking ME testnet", tone: "is-wait" },
  ok: { word: "ME testnet is live", tone: "is-ok" },
  slow: { word: "ME testnet is slow", tone: "is-slow" },
  down: { word: "ME testnet is unreachable", tone: "is-down" },
} as const;

/**
 * Phones only (CSS hides it from 768 px up). The top bar keeps just the seal and the name; everything else lives
 * here, under the thumb: a lacquered seal that floats above the bottom edge and opens the places, the network light
 * and the day and night switch. It closes on a tap outside, on Escape, and when the page changes.
 */
export function MobileDock() {
  const pathname = usePathname();
  // Open is tied to the page it was opened on, so moving to another page closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const theme = useTheme();
  const net = useNetworkStatus();
  const live = LIVE[net ? net.status : "loading"];
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (refocus: boolean) => {
      setOpenOn(null);
      if (refocus) btn.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(true);
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    panel.current?.querySelector<HTMLElement>("[aria-current=page], a")?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const here = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <div className="dock" data-open={open || undefined}>
      <div ref={panel} id={id} className="dock-panel" inert={!open}>
        <p className="dock-head">
          <span className="dock-name">Shipyard</span>
          <span className={`dock-live ${live.tone}`}>
            <i aria-hidden />
            {live.word}
          </span>
        </p>
        <nav aria-label="Main">
          <ul className="dock-places">
            {PLACES.map((p, i) => (
              <li key={p.href} style={{ "--i": i } as React.CSSProperties}>
                <Link href={p.href} aria-current={here(p.href) ? "page" : undefined} onClick={() => setOpenOn(null)}>
                  <span className="dock-seal" aria-hidden>
                    {SEALS[i]}
                  </span>
                  <span className="dock-word">
                    <b>{p.label}</b>
                    <small>{HINTS[p.href]}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="dock-sky" role="group" aria-label="Theme" style={{ "--i": PLACES.length } as React.CSSProperties}>
          {(["dark", "light"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={theme === t}
              onClick={(e) => theme !== t && setTheme(t, centreOf(e.currentTarget))}
            >
              {t === "dark" ? <Moon /> : <Sun />}
              {t === "dark" ? "Night" : "Day"}
            </button>
          ))}
        </div>
      </div>
      <button
        ref={btn}
        type="button"
        className="dock-btn"
        aria-expanded={open}
        aria-controls={id}
        aria-label={open ? "Close the menu" : "Open the menu"}
        onClick={() => setOpenOn(open ? null : pathname)}
      >
        <LogoMark className="dock-mark" />
        <svg className="dock-x" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}

function Sun() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </svg>
  );
}

function Moon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </svg>
  );
}
