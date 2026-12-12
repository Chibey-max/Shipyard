"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { ArrowIcon } from "@/components/icons";
import { NetworkPill } from "@/components/shipyard/network-pill";
import { isEvmAddress, isMe1, shorten, toMe1 } from "@/lib/me";
import { cn } from "@/lib/utils";
import { clearChecks, rememberCheck, useRecentChecks } from "./recent";

/** One large input for an me1 or 0x address. Checking opens the shareable /check/<address>. */
export function CheckForm({ initial = "", autoFocus = false }: { initial?: string; autoFocus?: boolean }) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setBusy(false), [initial]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return setError("Paste an me1 or 0x address first.");
    if (!isMe1(v) && !isEvmAddress(v)) return setError("That is not an me1 or 0x address. Check for a missing or extra character.");
    setError(null);
    setBusy(true);
    router.push(`/check/${v}`);
  };

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={id} className="sr-only">
        Wallet address
      </label>
      <div className={cn("check-input", error && "is-error")}>
        <input
          id={id}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Paste an me1 or 0x address"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={autoFocus}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className="min-w-0 flex-1 bg-transparent font-mono text-[15px] outline-none placeholder:font-sans placeholder:text-muted sm:text-[16px]"
        />
        <NetworkPill compact className="hidden sm:inline-flex" />
        <button type="submit" className="btn btn-primary h-11 flex-none px-5" disabled={busy}>
          {busy ? "Checking" : "Check"}
          <ArrowIcon className="size-4" />
        </button>
      </div>
      <p id={`${id}-err`} role="alert" className={cn("mt-2.5 min-h-5 text-[13.5px] text-error-text", !error && "invisible")}>
        {error ?? "."}
      </p>
    </form>
  );
}

/** Recent checks on this device, with one-tap re-checks. */
export function RecentChecks({ samples }: { samples: { label: string; address: string }[] }) {
  const recent = useRecentChecks();
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div>
        <div className="flex items-center justify-between">
          <h2 className="mono-label">Recent checks</h2>
          {recent.length > 0 && (
            <button type="button" onClick={clearChecks} className="font-mono text-[11.5px] text-muted hover:text-text">
              Clear
            </button>
          )}
        </div>
        {recent.length ? (
          <ul className="mt-3 grid gap-2">
            {recent.map((a) => (
              <li key={a}>
                <Link href={`/check/${a}`} className="check-row">
                  <span className="truncate font-mono text-[13.5px]">{shorten(a, 10, 6)}</span>
                  <ArrowIcon className="size-4 flex-none text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-[3px] border border-dashed border-line-strong p-4 text-[14px] text-muted">Nothing checked on this device yet. Paste an address above, or try one of the real testnet wallets.</p>
        )}
      </div>
      <div>
        <h2 className="mono-label">Try a real testnet wallet</h2>
        <ul className="mt-3 grid gap-2">
          {samples.map((s) => (
            <li key={s.address}>
              <Link href={`/check/${s.address}`} className="check-row">
                <span className="min-w-0">
                  <span className="block text-[14px] font-medium">{s.label}</span>
                  <span className="block truncate font-mono text-[12px] text-muted">{shorten(s.address, 10, 6)}</span>
                </span>
                <ArrowIcon className="size-4 flex-none text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Adds a finished check to this device's recent list. */
export function RememberCheck({ address }: { address: string }) {
  useEffect(() => {
    try {
      rememberCheck(toMe1(address));
    } catch {
      /* not an address */
    }
  }, [address]);
  return null;
}
