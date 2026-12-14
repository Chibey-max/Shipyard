import type { Metadata } from "next";
import "../doctor-room.css";
import "../check-room.css";
import { RecentChecks } from "@/components/check/check-form";
import { CheckShell } from "@/components/check/shell";

export const metadata: Metadata = {
  title: "Check an ME ID | Shipyard",
  description: "Look up any wallet's ME ID on ME testnet, and what Rust and Solidity contracts see for it.",
};

/** Real testnet wallets, one per state Check can show. */
const SAMPLES = [
  { label: "Active ME ID, level 2", address: "me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl" },
  { label: "Sub-account linked to a main wallet", address: "me1ya7xmdc765w9nwaqw3fvmr2tn73xh2d5f3vyrc" },
  { label: "Wallet with no ME ID", address: "me1penezqay9fp9fl2y2we02za79jvz97lynscn6y" },
];

export default function CheckPage() {
  return (
    <CheckShell autoFocus>
      <RecentChecks samples={SAMPLES} />
    </CheckShell>
  );
}
