"use client";

import { useEffect, useState } from "react";
import type { NetworkStatus } from "@/app/api/network/route";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type State = NetworkStatus | null;

const POLL_MS = 30_000;
const listeners = new Set<(s: State) => void>();
let current: State = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let inflight = false;

/** One poll shared by every pill on the page; it pauses while the tab is hidden. */
async function poll() {
  clearTimeout(timer);
  if (document.visibilityState === "visible" && !inflight) {
    inflight = true;
    try {
      const res = await fetch("/api/network", { cache: "no-store" });
      current = (await res.json()) as NetworkStatus;
    } catch {
      current = { status: "down", chainId: "mechain_400-1", evmChainId: 400, height: null, blockTime: null, latencyMs: null, checkedAt: new Date().toISOString() };
    }
    inflight = false;
    listeners.forEach((l) => l(current));
  }
  if (listeners.size) timer = setTimeout(poll, POLL_MS);
}

export function useNetworkStatus(): State {
  const [s, setS] = useState<State>(current);
  useEffect(() => {
    listeners.add(setS);
    if (listeners.size === 1) {
      poll();
      document.addEventListener("visibilitychange", onVisible);
    }
    return () => {
      listeners.delete(setS);
      if (!listeners.size) {
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", onVisible);
      }
    };
  }, []);
  return s;
}

function onVisible() {
  if (document.visibilityState === "visible") poll();
}

const LOOK = {
  loading: { label: "Checking ME testnet", short: "Checking", color: "text-muted" },
  ok: { label: "ME testnet", short: "Testnet", color: "text-success" },
  slow: { label: "ME testnet slow", short: "Slow", color: "text-warning" },
  down: { label: "ME testnet unreachable", short: "Down", color: "text-error" },
} as const;

export function NetworkPill({ compact = false, className, state: forced }: { compact?: boolean; className?: string; state?: State | "loading" }) {
  const live = useNetworkStatus();
  const s = forced === undefined ? live : forced === "loading" ? null : forced;
  const key = s ? s.status : "loading";
  const look = LOOK[key];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`${look.label}. Show network details`}
          className={cn(
            "inline-flex h-8 flex-none items-center gap-2 whitespace-nowrap rounded-full border border-line-strong px-3 font-mono text-[12px] text-text transition-colors hover:bg-raised",
            compact && "px-2.5",
            className,
          )}
        >
          <span className={cn("dot", look.color)} data-ping={key === "ok" || key === "loading" ? "" : undefined} />
          <span className={cn(compact && "sr-only")}>{compact ? look.short : look.label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent align="end" className="w-[248px]">
        <NetworkDetails s={s} />
      </TooltipContent>
    </Tooltip>
  );
}

export function NetworkDetails({ s }: { s: State }) {
  const key = s ? s.status : "loading";
  const rows: [string, string][] = [
    ["Chain", s?.chainId ?? "mechain_400-1"],
    ["EVM chain", String(s?.evmChainId ?? 400)],
    ["Latest block", s?.height ? s.height.toLocaleString("en-US") : key === "down" ? "unreachable" : "reading…"],
    ["Response", s?.latencyMs != null ? `${(s.latencyMs / 1000).toFixed(1)} s` : "…"],
  ];
  return (
    <div>
      <p className={cn("mb-2 flex items-center gap-2 text-[13px] font-medium", LOOK[key].color)}>
        <span className="dot" />
        {key === "ok" ? "ME testnet is answering" : key === "slow" ? "ME testnet is slow right now" : key === "down" ? "Can't reach ME testnet" : "Checking ME testnet"}
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-[12px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right tabular-nums text-text">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
