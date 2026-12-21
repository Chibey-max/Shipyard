"use client";

import { useEffect, useState } from "react";
import type { PollState } from "@/lib/poll";
import type { Stats } from "@/lib/stats";

const POLL_MS = 60_000;
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Runs f once the deck's 3D scene is up (at once if it already is), so the live reads never slow the scene's load. */
export function afterDeck(f: () => void): () => void {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    f();
  };
  if (document.documentElement.classList.contains("deck-ready")) {
    go();
    return () => {};
  }
  window.addEventListener("deck:ready", go, { once: true });
  const t = setTimeout(go, 13_000);
  return () => {
    done = true;
    window.removeEventListener("deck:ready", go);
    clearTimeout(t);
  };
}

/** The deck's counters, read from /api/stats every minute while the tab is visible, in the deck's own markup. */
export function DeckCounters() {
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
    const cancel = afterDeck(load);
    return () => {
      cancel();
      stop = true;
      clearTimeout(timer);
    };
  }, []);

  const read = stats ? `read ${when.format(new Date(stats.updatedAt))} UTC` : failed ? "the chain did not answer" : "reading ME testnet";
  const live = (label: string, v: number | null | undefined, err?: string) => (
    <div className={v != null ? "yd-count is-live" : "yd-count"}>
      <p className="yd-count-k">
        <span className="yd-dot" />
        {label}
      </p>
      <p className={v != null ? "yd-count-v" : "yd-count-v is-wait"}>{v != null ? v.toLocaleString("en-US") : err ? "Not read" : "Reading"}</p>
      <p className="yd-count-f">{err ? "the chain did not answer" : read}</p>
    </div>
  );
  const later = (label: string, from: string) => (
    <div className="yd-count">
      <p className="yd-count-k">
        <span className="yd-dot" />
        {label}
      </p>
      <p className="yd-count-v is-wait">Not counting yet</p>
      <p className="yd-count-f">{from}</p>
    </div>
  );

  return (
    <>
      {live("ME IDs on testnet", stats?.meIds, stats?.errors.meIds)}
      {live("Proofs issued", stats?.proofs, stats?.errors.proofs)}
      {later("Projects created", "from create-me-dapp")}
      {later("Errors fixed by Doctor", "from the Doctor API")}
      {later("Groups protected", "from the Telegram bot")}
    </>
  );
}

/** The one-person-one-vote poll, read from its contract on ME testnet, in the deck's own markup. */
export function DeckPoll() {
  const [poll, setPoll] = useState<PollState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    const cancel = afterDeck(() => {
      fetch("/api/poll")
        .then(async (r) => {
          const b = await r.json();
          if (stop) return;
          if (!r.ok) setError(b.error ?? "The poll did not load.");
          else setPoll(b as PollState);
        })
        .catch(() => !stop && setError("The poll did not load."));
    });
    return () => {
      cancel();
      stop = true;
    };
  }, []);

  const total = poll?.options.reduce((n, o) => n + o.votes, 0) ?? 0;
  const address = poll?.address ?? "0x760bBD83154c07A03666e77F59D7BF670271fDc9";
  return (
    <div style={{ display: "contents" }} aria-busy={!poll && !error}>
      <div className="yd-poll-top">
        <p className="yd-mono yd-poll-state">
          <span className={poll?.open ? "yd-dot is-ok is-ping" : "yd-dot"} />
          {poll ? (poll.open ? (poll.endsAt ? `Open until ${day.format(new Date(poll.endsAt))}` : "Open, no end date") : "Closed") : error ? "Not read" : "Reading the contract"}
        </p>
        <span className="yd-addr" title={address}>
          <span className="yd-addr-t">0x</span>
          {`${address.slice(0, 6)}…${address.slice(-5)}`}
        </span>
      </div>
      {error ? (
        <p className="yd-poll-note">{error}</p>
      ) : (
        <>
          <h3>{poll?.question ?? "Reading the question from the contract"}</h3>
          <ul className="yd-opts">
            {(poll?.options ?? []).map((o) => (
              <li key={o.label}>
                <span className="yd-bar" style={{ ["--s" as string]: total ? o.votes / total : 0 }} />
                <span className="yd-opt">
                  <b>{o.label}</b>
                  <span className="yd-mono yd-mute">
                    {o.votes} {o.votes === 1 ? "vote" : "votes"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {poll && (
            <p className="yd-poll-note">
              {total === 0 ? "No votes yet. Be the first verified person to vote." : `${total} verified ${total === 1 ? "person has" : "people have"} voted.`} Needs ME ID level {poll.minLevel}; one person, one vote.
            </p>
          )}
        </>
      )}
    </div>
  );
}
