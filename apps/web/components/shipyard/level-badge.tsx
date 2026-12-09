import { cn } from "@/lib/utils";

/** One scale: Unverified in grey outline, L1 Real person in accent outline, L2 Advanced in solid accent. */
/** muted: the level of a proof that no longer counts (expired or revoked), drawn in grey. */
export function LevelBadge({ level, size = "md", muted = false, className }: { level: 0 | 1 | 2 | number; size?: "md" | "lg"; muted?: boolean; className?: string }) {
  const l = level >= 2 ? 2 : level === 1 ? 1 : 0;
  const label = l === 2 ? "Advanced" : l === 1 ? "Real person" : "Unverified";
  return (
    <span
      className={cn(
        "inline-flex flex-none items-center gap-1.5 rounded-full border font-medium leading-none whitespace-nowrap",
        size === "lg" ? "h-9 px-3.5 text-[15px]" : "h-7 px-2.5 text-[13px]",
        (l === 0 || muted) && "border-line-strong text-muted",
        !muted && l === 1 && "border-accent text-accent-text",
        !muted && l === 2 && "border-accent bg-accent text-accent-ink",
        muted && l === 2 && "bg-raised",
        className,
      )}
    >
      {l > 0 && <span className={cn("font-mono font-semibold", size === "lg" ? "text-[13px]" : "text-[11.5px]")}>L{l}</span>}
      {label}
    </span>
  );
}
