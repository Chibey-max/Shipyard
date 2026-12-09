"use client";

import { useMemo, useState } from "react";
import { ExternalIcon, SwapIcon } from "@/components/icons";
import { explorerAddress, isEvmAddress, isMe1, shorten, toEvm, toMe1 } from "@/lib/me";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

/** Mono, shortened in the middle, with copy, an explorer link and the me1 / 0x swap. */
export function AddressChip({ address, full = false, className }: { address: string; full?: boolean; className?: string }) {
  const both = useMemo(() => {
    try {
      return { me1: toMe1(address), evm: toEvm(address) };
    } catch {
      return null;
    }
  }, [address]);
  const [form, setForm] = useState<"me1" | "evm">(isEvmAddress(address) ? "evm" : "me1");

  if (!both) {
    return <span className={cn("chip border-error/50 text-error-text", className)}>Not an address: {shorten(address, 8, 4)}</span>;
  }
  const shown = form === "me1" ? both.me1 : both.evm;
  const other = form === "me1" ? "0x" : "me1";
  return (
    <span className={cn("inline-flex h-9 max-w-full items-center rounded-full border border-line-strong bg-surface pl-3 pr-1", className)}>
      <span className="mr-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">{form === "me1" ? "me1" : "0x"}</span>
      <span className="min-w-0 truncate font-mono text-[13px] text-text" title={shown}>
        {full ? shown : shorten(shown, form === "me1" ? 8 : 6, 5)}
      </span>
      <span className="ml-1.5 flex items-center">
        <button
          type="button"
          onClick={() => setForm(form === "me1" ? "evm" : "me1")}
          aria-label={`Show the ${other} form`}
          title={`Show the ${other} form`}
          className="inline-grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-raised hover:text-text"
        >
          <SwapIcon className="size-[15px]" />
        </button>
        <CopyButton text={shown} label={`Copy the ${form === "me1" ? "me1" : "0x"} address`} size="xs" className="size-7" />
        <a
          href={explorerAddress(both.me1)}
          target="_blank"
          rel="noreferrer"
          aria-label="Open in the ME testnet explorer"
          title="Open in the explorer"
          className="inline-grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-raised hover:text-text"
        >
          <ExternalIcon className="size-[15px]" />
        </a>
      </span>
    </span>
  );
}

export { isMe1 };
