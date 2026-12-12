import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * The certificate seal: a measured ring of ticks, the chain on a text path and the level in the
 * middle. Colour comes from currentColor so the certificate decides valid, expired or revoked.
 */
export function Seal({ level, className, ring = "ME ID PROOF · MECHAIN_400-1 · 2 OF 3 SIGNERS · " }: { level: number; className?: string; ring?: string }) {
  const id = useId().replace(/:/g, "");
  const l = level >= 2 ? 2 : level === 1 ? 1 : 0;
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
  return (
    <svg viewBox="0 0 120 120" className={cn("size-[120px]", className)} aria-hidden>
      <defs>
        <path id={`ring-${id}`} d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0" />
      </defs>
      <circle cx="60" cy="60" r="57" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="60" cy="60" r="53.5" fill="none" stroke="currentColor" strokeWidth="0.6" opacity=".6" />
      {ticks.map((a) => (
        <line
          key={a}
          x1="60"
          y1={a % 30 === 0 ? 3.2 : 4.6}
          x2="60"
          y2={a % 30 === 0 ? 8.6 : 6.8}
          stroke="currentColor"
          strokeWidth={a % 30 === 0 ? 1.1 : 0.6}
          transform={`rotate(${a} 60 60)`}
          opacity={a % 30 === 0 ? 1 : 0.7}
        />
      ))}
      <text fill="currentColor" fontFamily="var(--font-mono)" fontSize="7.1" letterSpacing="1.15" fontWeight="500">
        <textPath href={`#ring-${id}`} startOffset="0">
          {ring}
          {ring}
        </textPath>
      </text>
      <circle cx="60" cy="60" r="34" fill="currentColor" fillOpacity=".1" stroke="currentColor" strokeWidth="1.1" />
      <circle cx="60" cy="60" r="30.5" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="1.2 2" />
      <text x="60" y="63" textAnchor="middle" fill="currentColor" fontFamily="var(--font-grotesk)" fontWeight="700" fontSize="25" letterSpacing="-1">
        {l > 0 ? `L${l}` : "L0"}
      </text>
      <text x="60" y="75.5" textAnchor="middle" fill="currentColor" fontFamily="var(--font-mono)" fontSize="5.6" letterSpacing="1.2">
        {l === 2 ? "ADVANCED" : l === 1 ? "REAL PERSON" : "UNVERIFIED"}
      </text>
      <path d="M44 48.5h32" stroke="currentColor" strokeWidth=".6" opacity=".7" />
    </svg>
  );
}
