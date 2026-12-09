import { CheckIcon, CloseIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export type SignerState = "idle" | "checking" | "agreed" | "refused" | "offline" | "skipped";

/**
 * Three independent signers and the 2 of 3 rule. Nodes light up as each one answers; the quorum
 * line closes when two agree.
 */
export function SignerTrio({ signers, threshold = 2, className }: { signers: { name: string; state: SignerState }[]; threshold?: number; className?: string }) {
  const agreed = signers.filter((s) => s.state === "agreed").length;
  const passed = agreed >= threshold;
  const failed = signers.filter((s) => s.state === "refused" || s.state === "offline").length > signers.length - threshold;
  return (
    <figure className={cn("rounded-[3px] border border-line bg-surface p-5", className)}>
      <div className="relative grid grid-cols-3 gap-3">
        {signers.map((s) => (
          <div key={s.name} className="flex flex-col items-center text-center">
            <Node state={s.state} />
            <span className="mt-2 text-[13px] font-medium">{s.name}</span>
            <span
              className={cn(
                "font-mono text-[11px] uppercase tracking-[0.12em]",
                s.state === "agreed" ? "text-accent-text" : s.state === "refused" || s.state === "offline" ? "text-error-text" : "text-muted",
              )}
            >
              {s.state === "idle" ? "waiting" : s.state === "skipped" ? "not needed" : s.state}
            </span>
          </div>
        ))}
      </div>
      {/* wiring from each signer down to the quorum */}
      <svg aria-hidden viewBox="0 0 300 30" preserveAspectRatio="none" className="mt-2 block h-[30px] w-full">
        <path d="M50 0v14h200V0M150 14v16" fill="none" stroke="var(--line-strong)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path
          d="M50 0v14h200V0M150 14v16"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
          className={cn("transition-opacity duration-500", passed ? "opacity-100" : "opacity-0")}
        />
      </svg>
      <figcaption className="flex justify-center">
        <span
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-full border px-4 text-[14px] font-medium transition-colors duration-500",
            passed ? "border-accent bg-accent text-accent-ink" : failed ? "border-error/60 text-error-text" : "border-line-strong text-muted",
          )}
          aria-live="polite"
        >
          <span className="font-mono font-semibold">
            {agreed} of {signers.length}
          </span>
          {passed ? "agree. Proof signed." : failed ? "Not enough signers answered." : `Waiting for ${threshold} to agree`}
        </span>
      </figcaption>
    </figure>
  );
}

function Node({ state }: { state: SignerState }) {
  return (
    <span className="relative grid size-[52px] place-items-center">
      {state === "checking" && <span aria-hidden className="absolute inset-0 rounded-full border border-accent motion-safe:animate-[ring_1.6s_var(--ease-out)_infinite]" />}
      <span
        className={cn(
          "relative grid size-[52px] place-items-center rounded-full border transition-[background-color,border-color,color,transform] duration-500",
          (state === "idle" || state === "skipped") && "border-line-strong bg-bg text-muted",
          state === "checking" && "border-accent bg-accent-soft text-accent-text",
          state === "agreed" && "scale-105 border-accent bg-accent text-accent-ink",
          (state === "refused" || state === "offline") && "border-error/70 bg-bg text-error-text",
        )}
      >
        {state === "agreed" ? (
          <CheckIcon className="size-5" strokeWidth={2.4} />
        ) : state === "refused" || state === "offline" ? (
          <CloseIcon className="size-5" />
        ) : (
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
            <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
          </svg>
        )}
      </span>
    </span>
  );
}
