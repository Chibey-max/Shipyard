"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AddressChip } from "@/components/shipyard/address-chip";
import { Skeleton } from "@/components/shipyard/skeletons";
import type { PollState } from "@/lib/poll";
import { cn } from "@/lib/utils";

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The live one-person-one-vote poll, read from its contract on ME testnet. */
export function PollCard() {
  const [poll, setPoll] = useState<PollState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    fetch("/api/poll")
      .then(async (r) => {
        const b = await r.json();
        if (stop) return;
        if (!r.ok) setError(b.error ?? "The poll did not load.");
        else setPoll(b as PollState);
      })
      .catch(() => !stop && setError("The poll did not load."));
    return () => {
      stop = true;
    };
  }, []);

  const total = poll?.options.reduce((n, o) => n + o.votes, 0) ?? 0;
  return (
    <div className="card relative overflow-hidden p-5 sm:p-7" aria-busy={!poll && !error}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-muted">
          <span className={cn("dot size-1.5", poll?.open ? "text-success" : "text-muted")} data-ping={poll?.open ? "" : undefined} />
          {poll ? (poll.open ? (poll.endsAt ? `Open until ${date.format(new Date(poll.endsAt))}` : "Open, no end date") : "Closed") : "Reading the contract"}
        </p>
        <AddressChip address={poll?.address ?? "0x760bBD83154c07A03666e77F59D7BF670271fDc9"} />
      </div>

      {error ? (
        <p className="mt-8 text-[15px] text-error-text">{error}</p>
      ) : poll ? (
        <>
          <h3 className="mt-6 text-[clamp(22px,2.4vw,30px)] font-semibold leading-tight tracking-[-0.025em]">{poll.question}</h3>
          <ul className="mt-6 grid gap-2.5">
            {poll.options.map((o) => {
              const share = total ? o.votes / total : 0;
              return (
                <li key={o.label} className="relative overflow-hidden rounded-[3px] border border-line px-4 py-3">
                  <span className="poll-bar" style={{ transform: `scaleX(${share})` }} aria-hidden />
                  <span className="relative flex items-center justify-between gap-3">
                    <span className="text-[15.5px] font-medium">{o.label}</span>
                    <span className="font-mono text-[12.5px] text-muted">
                      {o.votes} {o.votes === 1 ? "vote" : "votes"}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-[13.5px] text-muted">
            {total === 0 ? "No votes yet. Be the first verified person to vote." : `${total} verified ${total === 1 ? "person has" : "people have"} voted.`} Needs ME ID level {poll.minLevel}; one person, one vote.
          </p>
        </>
      ) : (
        <div className="mt-6 grid gap-2.5">
          <Skeleton className="h-8 w-[80%]" />
          <Skeleton className="mt-3 h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Link href="/vote" className="btn btn-primary">
          Vote with your wallet
        </Link>
        <span className="text-[13.5px] text-muted">A second wallet with the same ME ID is turned away.</span>
      </div>
    </div>
  );
}
