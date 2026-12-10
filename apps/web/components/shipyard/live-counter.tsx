"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("en-US");

function ago(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 45) return "updated just now";
  const m = Math.round(s / 60);
  if (m < 60) return `updated ${m} min ago`;
  const h = Math.round(m / 60);
  return `updated ${h} h ago`;
}

/**
 * A live number. It never invents a value: with no data it shows a skeleton and says so, and a
 * counter whose source is not running yet says where its number will come from. When the value
 * changes it counts to the new one by writing text in an animation frame, not React state.
 */
export function LiveCounter({
  label,
  value,
  updatedAt,
  error,
  pending,
  className,
}: {
  label: string;
  value: number | null;
  updatedAt?: string | null;
  error?: string | null;
  /** the source is not live yet: say where the number will come from */
  pending?: string;
  className?: string;
}) {
  const numRef = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const el = numRef.current;
    if (!el || value == null) return;
    const from = shown.current ?? 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || from === value) {
      el.textContent = nf.format(value);
      shown.current = value;
      return;
    }
    const dur = 900;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = nf.format(Math.round(from + (value - from) * e));
      if (k < 1) raf = requestAnimationFrame(step);
      else shown.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  const state = pending ? "pending" : error ? "error" : value == null ? "loading" : "live";
  return (
    <div className={cn("flex flex-col justify-between gap-6 rounded-[3px] border border-line bg-surface p-5", className)} aria-busy={state === "loading"}>
      <span className="text-[14px] text-muted">{label}</span>
      <div>
        {state === "live" ? (
          <span ref={numRef} className="block h-[40px] text-[40px] font-semibold leading-none tracking-[-0.04em] tabular-nums sm:h-[46px] sm:text-[46px]" />
        ) : state === "pending" ? (
          <span className="flex h-[40px] items-end text-[20px] font-medium leading-none tracking-[-0.02em] text-muted sm:h-[46px]">Not counting yet</span>
        ) : (
          <span className="skel h-[40px] w-[62%] sm:h-[46px]" aria-label="Loading" />
        )}
        <span
          className={cn(
            "mt-3 flex items-center gap-2 font-mono text-[11.5px]",
            state === "live" ? "text-success-text" : state === "error" ? "text-error-text" : "text-muted",
          )}
        >
          <span className="dot size-1.5" data-ping={state === "live" ? "" : undefined} />
          {state === "live" ? (updatedAt ? ago(updatedAt, now) : "live") : state === "error" ? error : state === "pending" ? pending : "waiting for live data"}
        </span>
      </div>
    </div>
  );
}
