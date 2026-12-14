import type { Metadata } from "next";
import { VerifyRoom } from "@/components/deck/verify-room";
import { VerifyFlow } from "@/components/verify/verify-flow";
import "../doctor-room.css";
import "../verify-room.css";

export const metadata: Metadata = {
  title: "Verify your ME ID | Shipyard",
  description: "Prove a real person holds this wallet: two of three signers check your ME ID on ME Hub and record the proof for Solidity apps on ME testnet.",
};

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Where the person goes back to after verifying: a path on this site, or an http(s) address. Anything else is dropped. */
function safeReturn(v: string): string | null {
  const s = v.trim();
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** /verify?app=DAO%20Poll&min=1&return=... (WEB-03). Apps send people here with their name, the level they need and a way back. */
export default async function VerifyPage({ searchParams }: { searchParams: Search }) {
  const q = await searchParams;
  const app = one(q.app).replace(/[\u0000-\u001f]/g, "").trim().slice(0, 40) || null;
  const min = Math.min(3, Math.max(1, Number.parseInt(one(q.min), 10) || 1));
  const returnTo = safeReturn(one(q.return));
  return (
    <VerifyRoom>
      <VerifyFlow app={app} min={min} returnTo={returnTo} />
    </VerifyRoom>
  );
}
