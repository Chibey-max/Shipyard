"use client";

import { useId } from "react";
import type { NpmPackage } from "@/lib/npm";
import { fmt, npmSpan, pennant, tidePath, useNpm } from "@/lib/npm-client";
import { cn } from "@/lib/utils";

// the small tide: 80 by 22, with room at the top for a flag on a release day
const W = 80;
const H = 22;
const TOP = 8;
const SIDE = 3;

/**
 * One package's npm downloads, next to the command that installs it: its daily tide with a flag on each release day,
 * the count, and a link to the package on npm. It keeps its size while it reads, so nothing moves.
 */
export function NpmMark({ pkg, start, className }: { pkg: NpmPackage; start?: (go: () => void) => () => void; className?: string }) {
  const { npm, failed } = useNpm(start);
  const hatch = `npm-h-${useId().replace(/[^\w-]/g, "")}`;
  const p = npm?.packages.find((x) => x.name === pkg);
  const url = `https://www.npmjs.com/package/${pkg}`;

  let tide: React.ReactNode = null;
  if (npm && p && p.days.length) {
    const n = p.days.length;
    const max = Math.max(1, ...p.days);
    const x = (i: number) => (n === 1 ? W / 2 : SIDE + (i * (W - SIDE * 2)) / (n - 1));
    const y = (v: number) => H - 1 - (v / max) * (H - 1 - TOP);
    const line = tidePath(p.days.map((v, i) => [x(i), y(v)]));
    const area = `${line}L${x(n - 1)},${H - 1}L${x(0)},${H - 1}Z`;
    // a flag that would sit on its neighbour is left out; the docs and npm list every version
    const flags: number[] = [];
    for (const d of p.releases) {
      const i = npm.days.findIndex((day) => day.date === d);
      if (i >= 0 && (!flags.length || x(i) - x(flags.at(-1)!) >= 7)) flags.push(i);
    }
    tide = (
      <>
        <defs>
          <pattern id={hatch} width="4" height="2.5" patternUnits="userSpaceOnUse">
            <path d="M0 .5H4" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <path d={area} fill="currentColor" opacity=".1" />
        <path d={area} fill={`url(#${hatch})`} opacity=".5" />
        <path d={line} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
        {flags.map((i) => {
          const top = Math.max(0.5, y(p.days[i]) - 6);
          return (
            <g key={i} className="npm-mark-flag">
              <path d={`M${x(i)} ${y(p.days[i])}V${top}`} stroke="currentColor" strokeWidth="1" />
              <path d={pennant(x(i), top, 5, 4, x(i) > W - 7)} fill="currentColor" stroke="none" />
            </g>
          );
        })}
        <circle cx={x(n - 1)} cy={y(p.days[n - 1])} r="2" fill="currentColor" />
      </>
    );
  }

  return (
    <a
      className={cn("npm-mark", !p && "is-wait", className)}
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={npm && p ? `${pkg}: ${fmt(p.total)} downloads on npm ${npmSpan(npm)}. Opens npm.` : `${pkg} on npm`}
    >
      <svg className="npm-mark-tide" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <path className="npm-mark-base" d={`M0 ${H - 0.5}H${W}`} strokeWidth="1" />
        {tide}
      </svg>
      <span className="npm-mark-t">
        {npm && p ? (
          <>
            <b>{fmt(p.total)}</b> downloads on npm {npmSpan(npm)}
          </>
        ) : failed ? (
          <>{pkg} on npm</>
        ) : (
          <>Reading the npm count</>
        )}
      </span>
      <svg className="npm-mark-go" viewBox="0 0 12 12" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.3">
        <path d="M3.5 8.5l5-5M4.5 3.5h4v4" />
      </svg>
    </a>
  );
}

/** The plain count, for tables and lists that name the package already: "1,935 downloads", nothing else. */
export function NpmCount({ pkg, className }: { pkg: NpmPackage; className?: string }) {
  const { npm } = useNpm();
  const p = npm?.packages.find((x) => x.name === pkg);
  return (
    <span className={cn("npm-count", className)} title={npm && p ? `On npm ${npmSpan(npm)}` : undefined}>
      {npm && p ? (
        <>
          <b>{fmt(p.total)}</b> downloads
        </>
      ) : (
        "\u00a0"
      )}
    </span>
  );
}
