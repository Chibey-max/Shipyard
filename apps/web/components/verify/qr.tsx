import { encode } from "uqr";
import { cn } from "@/lib/utils";

/** A QR code drawn as one SVG path, in the text colour on the surface, so it follows the theme. */
export function Qr({ value, label, className }: { value: string; label: string; className?: string }) {
  const { data, size } = encode(value, { ecc: "M", border: 2 });
  let d = "";
  data.forEach((row, y) => row.forEach((on, x) => on && (d += `M${x} ${y}h1v1h-1z`)));
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges" className={cn("block rounded-[3px] bg-[#f4efe8] text-[#15110e]", className)}>
      <path d={d} fill="currentColor" />
    </svg>
  );
}
