import { DECIMALS } from "./networks.ts";

const SCALE = 10n ** BigInt(DECIMALS);

/**
 * "1.5" MEC -> 150000000n umec. Exact: no floating point. Rejects more than 8 decimals
 * rather than rounding.
 */
export function mecToUmec(mec: string | number | bigint): bigint {
  if (typeof mec === "bigint") return mec * SCALE;
  const s = typeof mec === "number" ? numberToPlain(mec) : mec.trim();
  const m = /^(-)?(\d*)(?:\.(\d*))?$/.exec(s);
  if (!m || (m[2] === "" && (m[3] ?? "") === "")) throw new Error(`not an MEC amount: "${mec}"`);
  const frac = m[3] ?? "";
  if (frac.length > DECIMALS) throw new Error(`MEC has ${DECIMALS} decimals; "${mec}" has ${frac.length}`);
  const v = BigInt(m[2] || "0") * SCALE + BigInt(frac.padEnd(DECIMALS, "0") || "0");
  return m[1] ? -v : v;
}

function numberToPlain(n: number): string {
  if (!Number.isFinite(n)) throw new Error(`not an MEC amount: ${n}`);
  return n.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 });
}

/** 150000000n umec -> "1.5" MEC (trailing zeros trimmed). */
export function umecToMec(umec: bigint | string | number): string {
  let v = BigInt(umec);
  const neg = v < 0n;
  if (neg) v = -v;
  const whole = v / SCALE;
  const frac = (v % SCALE).toString().padStart(DECIMALS, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""}`;
}

/** "1.5 MEC" style label. */
export function formatMec(umec: bigint | string | number): string {
  return `${umecToMec(umec)} MEC`;
}
