"use client";

import { useEffect, useRef, useState } from "react";
import { LiveCounter } from "@/components/shipyard/live-counter";
import { useNetworkStatus } from "@/components/shipyard/network-pill";
import { SignerTrio, type SignerState } from "@/components/shipyard/signer-trio";
import { toast } from "@/components/shipyard/toasts";
import { WalletPicker } from "@/components/shipyard/wallet-picker";

const NAMES = ["Signer 1", "Signer 2", "Signer 3"];

/** Plays the 2 of 3 check: each signer checks, then answers. Timed steps, not per-frame state. */
export function SignerTrioDemo() {
  const [states, setStates] = useState<SignerState[]>(["idle", "idle", "idle"]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const play = () => {
    timers.current.forEach(clearTimeout);
    setStates(["idle", "idle", "idle"]);
    const plan: [number, SignerState[]][] = [
      [500, ["checking", "checking", "checking"]],
      [1500, ["agreed", "checking", "checking"]],
      [2300, ["agreed", "checking", "agreed"]],
      [2900, ["agreed", "skipped", "agreed"]],
    ];
    timers.current = plan.map(([t, s]) => setTimeout(() => setStates(s), t));
  };
  useEffect(() => {
    play();
    return () => timers.current.forEach(clearTimeout);
  }, []);
  return (
    <div>
      <SignerTrio signers={NAMES.map((name, i) => ({ name, state: states[i] }))} />
      <button type="button" onClick={play} className="btn btn-quiet btn-sm mt-3">
        Replay
      </button>
    </div>
  );
}

/** A real live number: the ME testnet block height from /api/network. */
export function BlockHeightCounter() {
  const s = useNetworkStatus();
  return (
    <LiveCounter
      label="ME testnet block height"
      value={s?.height ?? null}
      updatedAt={s?.checkedAt ?? null}
      error={s?.status === "down" ? "testnet unreachable" : null}
    />
  );
}

export function DetectedWallets() {
  return <WalletPicker onPick={(id) => toast.info(`Picked ${id === "mepass" ? "ME Pass" : id === "keplr" ? "Keplr" : "MetaMask"}`, { detail: "The Verify flow takes it from here." })} />;
}

export function ToastButtons() {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn btn-quiet btn-sm" onClick={() => toast.success("Proof recorded on ME testnet.")}>
        Success
      </button>
      <button type="button" className="btn btn-quiet btn-sm" onClick={() => toast.info("Waiting for your ME Pass transfer.")}>
        Info
      </button>
      <button type="button" className="btn btn-quiet btn-sm" onClick={() => toast.warning("The ME testnet is slow right now.")}>
        Warning
      </button>
      <button type="button" className="btn btn-quiet btn-sm" onClick={() => toast.error("Signature rejected. Nothing was sent.")}>
        Error
      </button>
    </div>
  );
}
