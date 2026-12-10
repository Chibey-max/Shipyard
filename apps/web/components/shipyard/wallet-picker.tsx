"use client";

import { useEffect, useState } from "react";
import { ArrowIcon, ExternalIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export type WalletId = "metamask" | "keplr" | "mepass";

const WALLETS: { id: WalletId; name: string; note: string; how: string; install: string; mark: React.ReactNode }[] = [
  {
    id: "metamask",
    name: "MetaMask",
    note: "Your 0x wallet on ME's EVM, chain 400",
    how: "Sign a message. Free, moves no MEC.",
    install: "https://metamask.io/download/",
    mark: <span className="font-mono text-[13px] font-bold">MM</span>,
  },
  {
    id: "keplr",
    name: "Keplr",
    note: "Your me1 wallet on ME Hub",
    how: "Sign a message. Free, moves no MEC.",
    install: "https://www.keplr.app/get",
    mark: <span className="font-mono text-[13px] font-bold">K</span>,
  },
  {
    id: "mepass",
    name: "ME Pass",
    note: "ME's own app, where your ME ID lives",
    how: "Send a tiny testnet transfer with a code.",
    install: "https://www.mec.me/",
    mark: <span className="font-mono text-[12px] font-bold">ME</span>,
  },
];

type Detected = Partial<Record<WalletId, boolean>>;

function detect(): Detected {
  const w = window as unknown as { ethereum?: { isMetaMask?: boolean; providers?: { isMetaMask?: boolean }[] }; keplr?: unknown };
  const mm = !!w.ethereum && (w.ethereum.isMetaMask || !!w.ethereum.providers?.some((p) => p.isMetaMask));
  // ME Pass is a phone app: the transfer proof works from any device, so it is always offered.
  return { metamask: !!mm, keplr: !!w.keplr, mepass: true };
}

export function WalletPicker({ onPick, installed: forced, className }: { onPick?: (id: WalletId) => void; installed?: Detected; className?: string }) {
  const [found, setFound] = useState<Detected | null>(forced ?? null);
  useEffect(() => {
    if (forced) return;
    setFound(detect());
    // extensions can inject a moment after load
    const t = setTimeout(() => setFound(detect()), 800);
    return () => clearTimeout(t);
  }, [forced]);

  return (
    <ul className={cn("grid gap-2", className)} aria-label="Choose a wallet">
      {WALLETS.map((w) => {
        const ok = found?.[w.id];
        const checking = found === null;
        return (
          <li key={w.id}>
            {ok || checking ? (
              <button
                type="button"
                disabled={checking}
                onClick={() => onPick?.(w.id)}
                className="group flex w-full items-center gap-4 rounded-[3px] border border-line bg-surface p-3 pr-4 text-left transition-colors hover:border-accent/60 hover:bg-raised disabled:opacity-60"
              >
                <Mark>{w.mark}</Mark>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15.5px] font-semibold tracking-[-0.01em]">{w.name}</span>
                  <span className="block truncate text-[13px] text-muted">{w.note}</span>
                </span>
                <span className="hidden text-right text-[12.5px] text-muted sm:block">{w.how}</span>
                <ArrowIcon className="size-[18px] flex-none text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-text" />
              </button>
            ) : (
              <div className="flex w-full items-center gap-4 rounded-[3px] border border-dashed border-line-strong p-3 pr-4">
                <Mark dim>{w.mark}</Mark>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15.5px] font-semibold tracking-[-0.01em] text-muted">{w.name}</span>
                  <span className="block text-[13px] text-muted">Not installed in this browser</span>
                </span>
                <a href={w.install} target="_blank" rel="noreferrer" className="btn btn-quiet btn-sm">
                  Get {w.name}
                  <ExternalIcon className="size-3.5" />
                </a>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Mark({ children, dim }: { children: React.ReactNode; dim?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("grid size-11 flex-none place-items-center rounded-[3px] border border-line-strong bg-raised text-text", dim && "bg-transparent text-muted")}
    >
      {children}
    </span>
  );
}
