import { InfoIcon, WarnIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export type CalloutKind = "tip" | "warning" | "trap";

const LOOK = {
  tip: { label: "Tip", text: "text-info-text", border: "border-info/35", bar: "bg-info" },
  warning: { label: "Warning", text: "text-warning-text", border: "border-warning/40", bar: "bg-warning" },
  trap: { label: "ME trap", text: "text-accent-text", border: "border-accent/45", bar: "" },
} as const;

/** Tip, warning, and "ME trap": the mistakes ME's own docs lead people into, marked with hazard tape. */
export function Callout({ kind, title, children, className }: { kind: CalloutKind; title?: string; children: React.ReactNode; className?: string }) {
  const look = LOOK[kind];
  return (
    <aside className={cn("relative overflow-hidden rounded-[3px] border bg-surface py-4 pl-6 pr-5", look.border, className)} role="note" aria-label={look.label}>
      {kind === "trap" ? (
        <svg aria-hidden className="absolute inset-y-0 left-0 h-full w-[7px]" preserveAspectRatio="none">
          <defs>
            <pattern id="hazard" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="5" height="10" fill="var(--accent)" />
              <rect x="5" width="5" height="10" fill="var(--accent-ink)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#hazard)" />
        </svg>
      ) : (
        <span aria-hidden className={cn("absolute inset-y-0 left-0 w-[3px]", look.bar)} />
      )}
      <p className={cn("flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em]", look.text)}>
        {kind === "tip" ? <InfoIcon className="size-4" /> : <WarnIcon className="size-4" />}
        {look.label}
      </p>
      {title && <p className="mt-1.5 text-[15.5px] font-semibold tracking-[-0.01em]">{title}</p>}
      <div className="mt-1 text-[14.5px] leading-relaxed text-muted [&_code]:rounded-md [&_code]:bg-raised [&_code]:px-1.5 [&_code]:py-px [&_code]:text-[13px] [&_code]:text-text">{children}</div>
    </aside>
  );
}
