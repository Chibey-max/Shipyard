import { CheckIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export type StepState = "done" | "active" | "waiting" | "error";

const STATUS_LABEL: Record<StepState, string> = { done: "Done", active: "Now", waiting: "Next", error: "Needs you" };

/** One step of a flow (Verify, the demo). The body shows while the step is active or has an error. */
export function StepCard({
  n,
  title,
  description,
  state,
  children,
  className,
}: {
  n: number;
  title: string;
  description?: string;
  state: StepState;
  children?: React.ReactNode;
  className?: string;
}) {
  const open = (state === "active" || state === "error") && children;
  return (
    <section
      aria-current={state === "active" ? "step" : undefined}
      className={cn(
        "relative rounded-[3px] border bg-surface transition-colors duration-300",
        state === "active" && "border-accent/70",
        state === "error" && "border-error/60",
        (state === "done" || state === "waiting") && "border-line",
        className,
      )}
    >
      <div className="flex items-start gap-4 p-4 sm:p-5">
        <Marker n={n} state={state} />
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex items-center gap-3">
            <h3 className={cn("text-[16.5px] font-semibold tracking-[-0.015em]", state === "waiting" && "text-muted")}>{title}</h3>
            <span
              className={cn(
                "ml-auto font-mono text-[10.5px] uppercase tracking-[0.16em]",
                state === "done" && "text-success-text",
                state === "active" && "text-accent-text",
                state === "waiting" && "text-muted",
                state === "error" && "text-error-text",
              )}
            >
              {STATUS_LABEL[state]}
            </span>
          </div>
          {description && <p className="mt-1 text-[14px] leading-relaxed text-muted">{description}</p>}
        </div>
      </div>
      {open && <div className="border-t border-line px-4 pb-4 pt-4 sm:px-5 sm:pb-5 sm:pl-[68px]">{children}</div>}
    </section>
  );
}

function Marker({ n, state }: { n: number; state: StepState }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative grid size-8 flex-none place-items-center rounded-full border font-mono text-[13px] font-semibold",
        state === "done" && "border-success bg-success text-bg",
        state === "active" && "border-accent text-accent-text",
        state === "waiting" && "border-line-strong text-muted",
        state === "error" && "border-error text-error-text",
      )}
    >
      {state === "done" ? <CheckIcon className="size-4" strokeWidth={2.4} /> : state === "error" ? "!" : n}
      {state === "active" && <span className="absolute inset-[-1px] rounded-full border border-accent motion-safe:animate-[ring_2.2s_var(--ease-out)_infinite]" />}
    </span>
  );
}
