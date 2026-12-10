"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { FORGE } from "@/lib/forge";
import { GET_STARTED } from "@/lib/site";
import { mountStage } from "./stage-engine";

const WORD = "Shipyard".split("");

const CAPTIONS: [string, string][] = [
  ["ME ID in one line,", "Rust or Solidity."],
  ["Doctor reads", "every ME error."],
  ["Templates that", "pass on day one."],
  ["Live on ME testnet,", "nothing mocked."],
];

const CARDS = [
  { label: "Check", href: "/check", pos: "0 0" },
  { label: "Doctor", href: "/doctor", pos: "100% 0" },
  { label: "Templates", href: "/templates", pos: "0 100%" },
];

/**
 * The landing stage: the gate (every contract gated on a real ME ID) with the giant word behind two
 * mounds, then one wheel tick, swipe or key walks the camera into the yard. The motion lives in
 * stage-engine.ts; this file is the markup and the copy.
 */
export function Stage() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => (ref.current ? mountStage(ref.current) : undefined), []);
  const cards = { backgroundImage: `url("${FORGE.cards}")` };

  return (
    <section ref={ref} className="stage pre" data-theme="dark" data-nav-over aria-label="Shipyard">
      {/* eslint-disable @next/next/no-img-element -- the art is served by the design's image proxy */}
      <img className="st-plate st-plate-h1" src={FORGE.hero} alt="" fetchPriority="high" decoding="async" />
      <img className="st-plate st-plate-s2" src={FORGE.s2} alt="" decoding="async" />
      <canvas className="st-cam" width={1280} height={720} aria-hidden />
      <div className="st-shade" aria-hidden />

      <div className="st-fg" aria-hidden>
        <div className="st-word">
          <span>
            {WORD.map((l, i) => (
              <i key={i}>{l}</i>
            ))}
          </span>
        </div>
        <img className="st-mound st-mound-l" src={FORGE.mounds} alt="" crossOrigin="anonymous" decoding="async" />
        <img className="st-mound st-mound-r" src={FORGE.mounds} alt="" crossOrigin="anonymous" decoding="async" />
      </div>
      {/* eslint-enable @next/next/no-img-element */}

      <Glyphs />

      <div className="st-hero">
        <h1 className="st-title">
          <span>Build on ME Network without the traps.</span>
        </h1>
        <p className="st-body">
          <span>The developer toolkit for ME Network, from the first contract to launch day.</span>
        </p>
        <button type="button" className="st-film" style={cards} aria-label="Walk through the gate">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M7 4 19 12 7 20Z" stroke="#EDE3DA" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="st-caps">
          {CAPTIONS.map(([a, b], i) => (
            <div key={a} className="st-cap">
              <div className="mi">
                <span className="num">{String(i + 1).padStart(2, "0")}</span>
                <span className="txt">
                  {a}
                  <br />
                  {b}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="st-s2">
        <h2 className="st-s2-title">
          Inside
          <br />
          the yard
          <br />
          of ME.
        </h2>
        <p className="st-s2-p">
          Step through the gate and every tool is ready. Check an ME ID in one line of Rust or Solidity, paste any ME error into Doctor, and start from a template that already passes. All of it runs on ME testnet, with
          nothing mocked.
        </p>
        <Link href={GET_STARTED} className="st-s2-arrow" aria-label="Get started">
          <svg viewBox="0 0 26 26" fill="none" aria-hidden>
            <path d="M3 23 23 3M8 3h15v15" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </Link>
        <div className="st-cards">
          {CARDS.map((c) => (
            <Link key={c.label} href={c.href} className="st-card">
              <span className="st-card-img" style={{ ...cards, backgroundPosition: c.pos }} />
              <span className="st-card-lbl">{c.label}</span>
            </Link>
          ))}
        </div>
      </div>

      <noscript>
        <style>{`.stage.pre .st-hero,.stage.pre .st-fg,.stage.pre .st-glyphs,[data-nav-link],[data-nav-fade]{opacity:1!important}.stage.pre .st-plate-h1{transform:none}`}</style>
      </noscript>
    </section>
  );
}

function Glyphs() {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.2 } as const;
  return (
    <div className="st-glyphs" aria-hidden>
      <svg viewBox="0 0 16 16">
        <path d="M8 1v14M4.5 5h7" {...p} />
      </svg>
      <svg viewBox="0 0 16 16">
        <path d="M8 1.5 14.5 8 8 14.5 1.5 8Z" {...p} />
      </svg>
      <svg viewBox="0 0 16 16">
        <path d="M8 2v12M2 8h12" {...p} />
      </svg>
      <svg viewBox="0 0 16 16" fill="currentColor">
        <circle cx="8" cy="2.5" r="1.1" />
        <circle cx="13.5" cy="8" r="1.1" />
        <circle cx="8" cy="13.5" r="1.1" />
        <circle cx="2.5" cy="8" r="1.1" />
        <circle cx="8" cy="8" r="1.4" />
      </svg>
      <svg viewBox="0 0 16 16">
        <path d="M8 1v14M1 8h14M3 3l10 10M13 3 3 13" {...p} />
      </svg>
      <svg viewBox="0 0 16 16" fill="currentColor">
        <path d="M8 0c.6 5.5 2.5 7.4 8 8-5.5.6-7.4 2.5-8 8-.6-5.5-2.5-7.4-8-8 5.5-.6 7.4-2.5 8-8Z" />
      </svg>
      <svg viewBox="0 0 16 16">
        <path d="M8 2 14.5 14h-13ZM5.6 10.6h4.8" {...p} />
      </svg>
    </div>
  );
}
