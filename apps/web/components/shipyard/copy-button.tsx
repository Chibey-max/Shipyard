"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export function CopyButton({ text, label = "Copy", className, size = "sm" }: { text: string; label?: string; className?: string; size?: "sm" | "xs" }) {
  const [done, setDone] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  return (
    <button
      type="button"
      aria-label={done ? "Copied" : label}
      title={done ? "Copied" : label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          clearTimeout(t.current);
          t.current = setTimeout(() => setDone(false), 1400);
        } catch {}
      }}
      className={cn(
        "relative inline-grid flex-none place-items-center rounded-full text-muted transition-colors hover:bg-raised hover:text-text",
        size === "sm" ? "size-8" : "size-6",
        className,
      )}
    >
      <CopyIcon className={cn("col-start-1 row-start-1 transition-[transform,opacity] duration-200", size === "sm" ? "size-4" : "size-3.5", done && "scale-50 opacity-0")} />
      <CheckIcon className={cn("col-start-1 row-start-1 text-success transition-[transform,opacity] duration-200", size === "sm" ? "size-4" : "size-3.5", !done && "scale-50 opacity-0")} />
      <span aria-live="polite" className="sr-only">{done ? "Copied" : ""}</span>
    </button>
  );
}
