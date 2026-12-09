"use client";

import { useEffect, useState } from "react";
import { LiveCounter } from "@/components/shipyard/live-counter";
import type { Stats } from "@/lib/stats";

const POLL_MS = 60_000;

/** Landing counters, read from /api/stats every minute while the tab is visible. */
export function Counters() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      if (document.visibilityState === "visible") {
        try {
          const r = await fetch("/api/stats");
          if (!r.ok) throw new Error(String(r.status));
          if (!stop) {
            setStats((await r.json()) as Stats);
            setFailed(false);
          }
        } catch {
          if (!stop) setFailed(true);
        }
      }
      if (!stop) timer = setTimeout(load, POLL_MS);
    };
    load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, []);

  const err = (k: "meIds" | "proofs") => (failed && !stats ? "testnet read failed" : (stats?.errors[k] ?? null));
  return (
    <div className="grid grid-cols-1 gap-3 min-[30rem]:grid-cols-2 lg:grid-cols-5">
      <LiveCounter label="ME IDs on testnet" value={stats?.meIds ?? null} updatedAt={stats?.updatedAt} error={err("meIds")} />
      <LiveCounter label="Proofs issued" value={stats?.proofs ?? null} updatedAt={stats?.updatedAt} error={err("proofs")} />
      <LiveCounter label="Projects created" value={null} pending="from create-me-dapp" />
      <LiveCounter label="Errors fixed by Doctor" value={null} pending="from the Doctor API" />
      <LiveCounter label="Groups protected" value={null} pending="from the Telegram bot" />
    </div>
  );
}
