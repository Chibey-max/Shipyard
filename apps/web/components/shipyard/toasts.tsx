"use client";

import { toast as sonner } from "sonner";
import { AlertIcon, CheckIcon, CloseIcon, InfoIcon, WarnIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

type Tone = "success" | "info" | "warning" | "error";

const LOOK: Record<Tone, { icon: React.ReactNode; color: string; ring: string }> = {
  success: { icon: <CheckIcon className="size-4" strokeWidth={2.4} />, color: "text-success-text", ring: "border-success/45" },
  info: { icon: <InfoIcon className="size-4" />, color: "text-info-text", ring: "border-info/45" },
  warning: { icon: <WarnIcon className="size-4" />, color: "text-warning-text", ring: "border-warning/45" },
  error: { icon: <AlertIcon className="size-4" />, color: "text-error-text", ring: "border-error/45" },
};

function ToastCard({ id, tone, title, detail, action }: { id: string | number; tone: Tone; title: string; detail?: string; action?: { label: string; href: string } }) {
  const look = LOOK[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex w-[min(380px,calc(100vw-24px))] items-start gap-3 rounded-[3px] border bg-raised p-3.5 pr-2.5 text-text shadow-[var(--shadow-float)]", look.ring)}>
      <span className={cn("mt-px grid size-7 flex-none place-items-center rounded-full border border-current/30", look.color)}>{look.icon}</span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[14.5px] font-medium leading-snug">{title}</p>
        {detail && <p className="mt-0.5 text-[13px] leading-snug text-muted">{detail}</p>}
        {action && (
          <a href={action.href} target="_blank" rel="noreferrer" className="link mt-1.5 inline-block text-[13px] font-medium">
            {action.label}
          </a>
        )}
      </div>
      <button type="button" onClick={() => sonner.dismiss(id)} className="icon-btn size-7 flex-none" aria-label="Dismiss">
        <CloseIcon className="size-4" />
      </button>
    </div>
  );
}

type Opts = { detail?: string; action?: { label: string; href: string }; duration?: number };

function make(tone: Tone) {
  return (title: string, opts: Opts = {}) =>
    sonner.custom((id) => <ToastCard id={id} tone={tone} title={title} detail={opts.detail} action={opts.action} />, { duration: opts.duration ?? (tone === "error" ? 8000 : 5000) });
}

/** The four tones. Copy from the brief: "Proof recorded on ME testnet." and so on. */
export const toast = { success: make("success"), info: make("info"), warning: make("warning"), error: make("error") };
