"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LANDING_HTML } from "./landing-markup";
import { DeckCounters, DeckPoll } from "./live";
import { DeckInstallNpm, DeckNpm, DeckWayNpm } from "./npm-tide";

/** The deck's faces. Literal family names, because the 3D scene draws the word and the scroll with them. */
const FONTS = [
  "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Onest:wght@300..700&display=swap",
  "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=EB+Garamond:ital,wght@0,400..700;1,400..700&display=swap",
  `https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&text=${encodeURIComponent("一二三四五六七八九舟龍方入终")}&display=swap`,
];

type Slots = { counters: Element | null; poll: Element | null; npm: Element | null; wayNpm: Element | null; installNpm: Element | null };

/** The engine (three.js and the port) starts downloading as soon as this module runs in the browser, not after hydration. */
const engine = typeof window === "undefined" ? null : import("@/lib/deck/boot");

/**
 * The landing as one 3D port: the junk in the moon gate, then a deck of sections, each at its own place in the
 * harbour. The markup and the engine come from the 3D mock; the counters, the poll and the npm
 * counts are live React islands.
 */
export function Landing() {
  const ref = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState<Slots | null>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    setSlots({
      counters: root.querySelector("#deck-counters"),
      poll: root.querySelector("#deck-poll"),
      npm: root.querySelector("#deck-npm"),
      wayNpm: root.querySelector("#deck-way-npm"),
      installNpm: root.querySelector("#deck-install-npm"),
    });
    let stop: (() => void) | undefined;
    let gone = false;
    (engine ?? import("@/lib/deck/boot")).then(({ bootLanding }) => {
      if (!gone) stop = bootLanding();
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  return (
    <>
      {FONTS.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
      <div ref={ref} className="sy-root" dangerouslySetInnerHTML={{ __html: LANDING_HTML }} />
      {slots?.counters && createPortal(<DeckCounters />, slots.counters)}
      {slots?.poll && createPortal(<DeckPoll />, slots.poll)}
      {slots?.npm && createPortal(<DeckNpm />, slots.npm)}
      {slots?.wayNpm && createPortal(<DeckWayNpm />, slots.wayNpm)}
      {slots?.installNpm && createPortal(<DeckInstallNpm />, slots.installNpm)}
    </>
  );
}
