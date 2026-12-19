"use client";

import { centreOf, setTheme, useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** Sun and moon on a sliding switch. role="switch": checked means the dark theme. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark theme"
      title={dark ? "Switch to the light theme" : "Switch to the dark theme"}
      onClick={(e) => setTheme(dark ? "light" : "dark", centreOf(e.currentTarget))}
      className={cn(
        "group relative inline-flex h-8 w-[56px] flex-none items-center rounded-full border border-line-strong bg-raised p-[3px]",
        "transition-colors duration-200 hover:border-muted/50",
        className,
      )}
    >
      {/* track marks: the idle side shows the other icon faintly */}
      <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-between px-[9px] text-muted">
        <SunGlyph className="size-3.5 opacity-60" />
        <MoonGlyph className="size-3.5 opacity-60" />
      </span>
      <span
        aria-hidden
        className={cn(
          "relative grid size-6 place-items-center rounded-full bg-surface text-text shadow-[0_1px_0_var(--line-strong),0_2px_6px_-2px_rgb(0_0_0/0.4)]",
          "transition-transform duration-300 ease-out will-change-transform",
          dark ? "translate-x-[24px]" : "translate-x-0",
        )}
      >
        <SunGlyph
          className={cn(
            "absolute size-4 text-accent transition-[transform,opacity] duration-300 ease-out",
            dark ? "-rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100",
          )}
        />
        <MoonGlyph
          className={cn(
            "absolute size-4 text-text transition-[transform,opacity] duration-300 ease-out",
            dark ? "rotate-0 scale-100 opacity-100" : "rotate-90 scale-50 opacity-0",
          )}
        />
      </span>
    </button>
  );
}

function SunGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </svg>
  );
}

function MoonGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className={className}>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </svg>
  );
}
