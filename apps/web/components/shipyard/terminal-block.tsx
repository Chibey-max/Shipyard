"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

export type TermLine = { cmd: string } | { out: string; tone?: "ok" | "muted" | "err" };

const CHAR_MS = 34;
const AFTER_CMD_MS = 380;
const AFTER_OUT_MS = 90;

/**
 * A terminal that types its commands when it scrolls into view. The typing is a cover sliding off
 * each line in character steps: transform only, no per-character renders. Copy takes the commands.
 */
export function TerminalBlock({ lines, title = "~/my-dao", className, autoplay = true }: { lines: TermLine[]; title?: string; className?: string; autoplay?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!autoplay || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.dataset.play = "static";
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.dataset.play = "on";
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [autoplay]);

  let t = 250;
  const timed = lines.map((l) => {
    const d = t;
    if ("cmd" in l) t += l.cmd.length * CHAR_MS + AFTER_CMD_MS;
    else t += AFTER_OUT_MS;
    return { l, d };
  });
  const commands = lines.flatMap((l) => ("cmd" in l ? [l.cmd] : [])).join("\n");

  return (
    <div ref={ref} className={cn("term overflow-hidden rounded-[3px] border border-[var(--term-line)] bg-term text-[var(--term-text)]", className)}>
      <div className="flex h-11 items-center gap-3 border-b border-[var(--term-line)] pl-4 pr-1.5">
        <span aria-hidden className="flex gap-1.5">
          <span className="size-2 rounded-full bg-[var(--term-muted)] opacity-50" />
          <span className="size-2 rounded-full bg-[var(--term-muted)] opacity-50" />
          <span className="size-2 rounded-full bg-[var(--term-muted)] opacity-50" />
        </span>
        <span className="font-mono text-[12px] text-[var(--term-muted)]">{title}</span>
        <CopyButton text={commands} label="Copy the commands" className="ml-auto text-[var(--term-muted)] hover:bg-white/5 hover:text-white" />
      </div>
      <pre className="overflow-x-auto px-4 py-4 font-mono text-[13.5px] leading-[1.75] sm:px-5">
        <code>
          {timed.map(({ l, d }, i) =>
            "cmd" in l ? (
              <span key={i} className="t-line block" style={{ "--d": `${d}ms` } as React.CSSProperties}>
                <span className="select-none text-[var(--accent)]">$ </span>
                <span className="t-type" style={{ "--n": l.cmd.length, "--d": `${d}ms` } as React.CSSProperties}>
                  {l.cmd}
                  <span aria-hidden className="t-cover" />
                </span>
              </span>
            ) : (
              <span
                key={i}
                className={cn("t-line block whitespace-pre-wrap", l.tone === "ok" ? "text-[#7fd9a0]" : l.tone === "err" ? "text-[#ff8f8f]" : "text-[var(--term-muted)]")}
                style={{ "--d": `${d}ms` } as React.CSSProperties}
              >
                {l.out || " "}
              </span>
            ),
          )}
          <span className="t-line t-end block" style={{ "--d": `${t}ms` } as React.CSSProperties} aria-hidden>
            <span className="text-[var(--accent)]">$ </span>
            <span className="t-caret" />
          </span>
        </code>
      </pre>
    </div>
  );
}
