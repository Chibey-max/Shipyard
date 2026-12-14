import type { Metadata } from "next";
import "../../doctor-room.css";
import "../../check-room.css";
import { Suspense } from "react";
import { ContractSees, HubCard, HubSkeleton, InvalidAddress, SeesSkeleton } from "@/components/check/result";
import { CheckShell } from "@/components/check/shell";
import { parseAddress } from "@/lib/check";
import { shorten } from "@/lib/me";

type Props = { params: Promise<{ address: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const raw = decodeURIComponent((await params).address);
  const a = parseAddress(raw);
  return {
    title: a ? `${shorten(a.me1, 8, 5)} on ME testnet | Shipyard Check` : "Not an address | Shipyard Check",
    description: "ME ID status, level and Solidity proof for this wallet, read live from ME testnet.",
  };
}

/** The shareable result: /check/<me1 or 0x address>. */
export default async function CheckAddressPage({ params }: Props) {
  const raw = decodeURIComponent((await params).address);
  const addr = parseAddress(raw);
  return (
    <CheckShell initial={raw}>
      {addr ? (
        <>
          <Suspense fallback={<HubSkeleton />}>
            <HubCard addr={addr} />
          </Suspense>
          <Suspense fallback={<SeesSkeleton />}>
            <ContractSees addr={addr} />
          </Suspense>
        </>
      ) : (
        <InvalidAddress input={raw} />
      )}
    </CheckShell>
  );
}
