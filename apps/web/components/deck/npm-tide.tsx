"use client";

import { useEffect, useId, useRef, useState } from "react";
import { NpmMark } from "@/components/shipyard/npm-mark";
import type { NpmDownloads, NpmPackage } from "@/lib/npm";
import { fmt, npmDay, npmLatest, npmSpan, pennant, shortName, tidePath, useNpm } from "@/lib/npm-client";
import { afterDeck } from "./live";

/**
 * The npm tile in "Built in the open": the total, a ledger of the six packages, and the tide of daily downloads with a
 * flag on every release day. Hover or focus a package and its own tide shows inside the total.
 */
export function DeckNpm() {
  const { npm, failed } = useNpm(afterDeck);
  const [focus, setFocus] = useState<string | null>(null);
  const latest = npm?.days.at(-1);

  return (
    <>
      <span className="yd-tile-k">npm downloads</span>
      {npm && latest ? (
        <span className="yd-tile-v yd-npm-v">
          {fmt(npm.total)}
          <small className="yd-npm-per">
            <span>{npmSpan(npm)}</span>
            <span title="The latest day npm has counted">
              {fmt(latest.downloads)} {npmLatest(npm)}
            </span>
          </small>
        </span>
      ) : (
        <>
          <span className="yd-tile-v is-wait">{failed ? "Not read" : "Reading"}</span>
          <span className="yd-tile-d">{failed ? "npm did not answer. Try again in a minute." : "Reading npm's public counts."}</span>
        </>
      )}
      {npm && (
        <ul className="yd-npm" aria-label="Downloads by package">
          {npm.packages.map((p) => (
            <li key={p.name} data-on={focus === p.name || undefined}>
              <a
                href={p.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`${p.name}: ${fmt(p.total)} downloads. Opens npm.`}
                onPointerEnter={() => setFocus(p.name)}
                onPointerLeave={() => setFocus(null)}
                onFocus={() => setFocus(p.name)}
                onBlur={() => setFocus(null)}
              >
                <span className="yd-npm-n">
                  {p.name.startsWith("@shipyard-me/") && <span className="yd-npm-scope">@shipyard-me/</span>}
                  {shortName(p.name)}
                </span>
                <i aria-hidden />
                <span className="yd-npm-c">{fmt(p.total)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {npm && <Tide npm={npm} focus={focus} />}
    </>
  );
}

// room above the high-water mark for the flags, and at the ends for the lantern
const TOP = 17;
const LEFT = 5;
const RIGHT = 8;
const FOOT = 1.5;

function Tide({ npm, focus }: { npm: NpmDownloads; focus: string | null }) {
  const plot = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hi, setHi] = useState<number | null>(null);
  const hatch = `yd-tide-${useId().replace(/[^\w-]/g, "")}`;

  useEffect(() => {
    const el = plot.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const days = npm.days;
  const n = days.length;
  const pkg = focus ? (npm.packages.find((p) => p.name === focus) ?? null) : null;
  const series = pkg ? pkg.days : days.map((d) => d.downloads);
  const max = Math.max(1, ...days.map((d) => d.downloads));
  const peak = days.reduce((a, d, i) => (d.downloads > days[a].downloads ? i : a), 0);
  const last = n - 1;
  const { w, h } = size;
  const base = h - FOOT;
  const x = (i: number) => (n === 1 ? w / 2 : LEFT + (i * (w - LEFT - RIGHT)) / (n - 1));
  const y = (v: number) => base - (v / max) * (base - TOP);
  const step = n > 1 ? (w - LEFT - RIGHT) / (n - 1) : w;

  const total = tidePath(days.map((d, i) => [x(i), y(d.downloads)]));
  const area = `${total}L${x(last)},${base}L${x(0)},${base}Z`;
  const own = pkg ? tidePath(pkg.days.map((v, i) => [x(i), y(v)])) : "";
  const flagDates = pkg ? pkg.releases : npm.releases.map((r) => r.date);
  const flags = flagDates.map((d) => days.findIndex((day) => day.date === d)).filter((i) => i >= 0);

  const readout = hi === null ? null : days[hi];
  const shipped = readout ? npm.releases.find((r) => r.date === readout.date) : undefined;
  const summary =
    `Daily npm downloads ${npmSpan(npm)}. High water ${fmt(max)} on ${npmDay(days[peak].date)}, ` +
    `${fmt(days[last].downloads)} ${npmLatest(npm)}. Flags mark release days: ${npm.releases.map((r) => npmDay(r.date)).join(", ")}.`;

  const pick = (clientX: number) => {
    const r = plot.current?.getBoundingClientRect();
    if (!r || n < 1) return;
    setHi(Math.max(0, Math.min(last, Math.round((clientX - r.left - LEFT) / step))));
  };

  return (
    <div
      className="yd-tide"
      data-pkg={pkg ? "" : undefined}
      tabIndex={0}
      role="group"
      aria-label="Daily downloads. Use the left and right arrow keys to read each day."
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
        e.preventDefault();
        const at = hi ?? last;
        if (e.key === "Home") setHi(0);
        else if (e.key === "End") setHi(last);
        else setHi(Math.max(0, Math.min(last, at + (e.key === "ArrowRight" ? 1 : -1))));
      }}
      onFocus={(e) => e.target === e.currentTarget && setHi((v) => v ?? last)}
      onBlur={() => setHi(null)}
    >
      <div
        ref={plot}
        className="yd-tide-plot"
        role="img"
        aria-label={summary}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerLeave={() => setHi(null)}
      >
        {w > 0 && h > 0 && (
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
            <defs>
              <pattern id={hatch} width="6" height="3" patternUnits="userSpaceOnUse">
                <path d="M0 .5H6" stroke="currentColor" strokeWidth="1" />
              </pattern>
            </defs>
            <path className="yd-tide-datum" d={`M0 ${base + 0.5}H${w}`} />
            <path className="yd-tide-high" d={`M${LEFT} ${TOP + 0.5}H${w - RIGHT}`} />
            <text className="yd-tide-lbl" x={w - RIGHT} y={TOP - 5} textAnchor="end">
              high water {fmt(max)}
            </text>
            <g className="yd-tide-sea">
              <path d={area} fill="currentColor" opacity=".08" />
              <path d={area} fill={`url(#${hatch})`} opacity=".42" />
              <path className="yd-tide-line" d={total} />
              {own && <path className="yd-tide-own" d={own} />}
            </g>
            <g className="yd-tide-flags">
              {flags.map((i) => {
                const at = y(series[i]);
                const top = Math.max(1, at - 12);
                return (
                  <g key={i}>
                    <path className="yd-tide-mast" d={`M${x(i)} ${at}V${top}`} />
                    <path className="yd-tide-flag" d={pennant(x(i), top, 10, 7, x(i) > w - 16)} />
                  </g>
                );
              })}
            </g>
            {last !== peak && (
              <text className="yd-tide-lbl" x={x(last) - 9} y={Math.min(base - 4, y(days[last].downloads) - 7)} textAnchor="end">
                {fmt(days[last].downloads)}
              </text>
            )}
            <circle className="yd-tide-lamp" cx={x(last)} cy={y(series[last])} r="3.5" />
            {hi !== null && (
              <g className="yd-tide-cross">
                <path d={`M${x(hi)} ${TOP - 3}V${base}`} />
                <circle cx={x(hi)} cy={y(series[hi])} r="4" />
              </g>
            )}
          </svg>
        )}
        {readout && hi !== null && (
          <div className="yd-tide-tip" style={x(hi) > w / 2 ? { right: w - x(hi) + 12 } : { left: x(hi) + 12 }}>
            <b>{npmDay(readout.date)}</b>
            <span>
              {fmt(readout.downloads)} downloads
              {pkg && `, ${fmt(pkg.days[hi])} of them ${shortName(pkg.name)}`}
            </span>
            {shipped && <span className="yd-tide-ship">Released {shipped.packages.map((p) => `${shortName(p.name)} ${p.version}`).join(", ")}</span>}
          </div>
        )}
      </div>
      <div className="yd-tide-axis" aria-hidden>
        <span>{npmDay(npm.from)}</span>
        <span className="yd-tide-key">
          <svg viewBox="0 0 12 10" width="12" height="10">
            <path className="yd-tide-mast" d="M1 10V1.5" />
            <path className="yd-tide-flag" d={pennant(1, 1.5, 9, 6.5)} />
          </svg>
          release day
        </span>
        <span>{npmDay(npm.to)}</span>
      </div>
      <p className="sr-only" aria-live="polite">
        {readout ? `${npmDay(readout.date)}: ${fmt(readout.downloads)} downloads.${shipped ? ` Release day.` : ""}` : ""}
      </p>
      <table className="sr-only">
        <caption>npm downloads per day, all six packages</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Downloads</th>
            <th scope="col">Released</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => {
            const r = npm.releases.find((x) => x.date === d.date);
            return (
              <tr key={d.date}>
                <td>{npmDay(d.date)}</td>
                <td>{fmt(d.downloads)}</td>
                <td>{r ? r.packages.map((p) => `${p.name} ${p.version}`).join(", ") : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Which package each "Four ways in" tab installs. The Rust kit is a crate, so it has no npm count. */
const WAY_PACKAGE: Record<string, NpmPackage | undefined> = {
  "way-solidity": "@shipyard-me/contracts",
  "way-cli": "@shipyard-me/cli",
  "way-mcp": "shipyard-mcp",
};

/** The npm count in the "Four ways in" code panel, following the open tab (the deck script switches the panel). */
export function DeckWayNpm() {
  const [tab, setTab] = useState<string | null>(null);
  useEffect(() => {
    const panel = document.getElementById("way-panel");
    if (!panel) return;
    const read = () => setTab(panel.getAttribute("aria-labelledby"));
    read();
    const mo = new MutationObserver(read);
    mo.observe(panel, { attributes: true, attributeFilter: ["aria-labelledby"] });
    return () => mo.disconnect();
  }, []);
  const pkg = tab ? WAY_PACKAGE[tab] : undefined;
  return pkg ? <NpmMark pkg={pkg} start={afterDeck} /> : null;
}

/** The npm count under the closing install command. */
export function DeckInstallNpm() {
  return <NpmMark pkg="create-me-dapp" start={afterDeck} />;
}
