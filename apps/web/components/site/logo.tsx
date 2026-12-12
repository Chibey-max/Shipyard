import Link from "next/link";
import { cn } from "@/lib/utils";

/** A seal: a ring with a dashed inner ring, a hull under a mast with a copper light, two waterlines. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" fill="none" aria-hidden className={cn("size-10", className)}>
      <circle cx="28" cy="28" r="26" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="28" cy="28" r="21" stroke="currentColor" strokeWidth=".8" strokeDasharray="1.5 3" />
      <path d="M28 15v10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M17.5 25.5h21c0 6.2-4.7 10.5-10.5 10.5S17.5 31.7 17.5 25.5Z" fill="currentColor" />
      <circle cx="28" cy="13.2" r="2" fill="var(--accent, #c5794b)" />
      <path d="M17 41h22M20 45h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, word = true }: { className?: string; word?: boolean }) {
  return (
    <Link href="/" className={cn("site-logo", className)} aria-label="Shipyard home">
      <LogoMark />
      {word && <span className="site-logo-word">Shipyard</span>}
    </Link>
  );
}
