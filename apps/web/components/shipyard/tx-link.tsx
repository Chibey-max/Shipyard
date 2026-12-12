import { ExternalIcon } from "@/components/icons";
import { explorerTx, shorten } from "@/lib/me";
import { cn } from "@/lib/utils";

export type TxStatus = "pending" | "confirmed" | "failed";

const LOOK: Record<TxStatus, { label: string; color: string }> = {
  pending: { label: "Pending", color: "text-info-text" },
  confirmed: { label: "Confirmed", color: "text-success-text" },
  failed: { label: "Failed", color: "text-error-text" },
};

/**
 * A transaction hash with its state. The explorer opens Cosmos hashes only: for an EVM (0x)
 * transaction pass the Cosmos hash the SDK resolves, or an href.
 */
export function TxLink({ hash, status, href, className }: { hash: string; status: TxStatus; href?: string; className?: string }) {
  const look = LOOK[status];
  return (
    <a
      href={href ?? explorerTx(hash)}
      target="_blank"
      rel="noreferrer"
      className={cn("group inline-flex h-9 max-w-full items-center gap-2.5 rounded-full border border-line-strong bg-surface pl-3 pr-3 transition-colors hover:border-muted/40", className)}
      title={hash}
    >
      <span className={cn("inline-flex items-center gap-1.5 text-[12.5px] font-medium", look.color)}>
        <span className="dot" data-ping={status === "pending" ? "" : undefined} />
        {look.label}
      </span>
      <span aria-hidden className="h-3.5 w-px bg-line-strong" />
      <span className="truncate font-mono text-[13px] text-text">{shorten(hash.replace(/^0x/i, "").toUpperCase(), 6, 4)}</span>
      <ExternalIcon className="size-[15px] flex-none text-muted transition-transform duration-200 group-hover:-translate-y-px group-hover:translate-x-px" />
      <span className="sr-only">Open the transaction in the explorer</span>
    </a>
  );
}
