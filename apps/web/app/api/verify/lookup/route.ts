import { parseAddress, readHub, readRegistry } from "@/lib/check";
import { convertAddress } from "@shipyard-me/sdk";

export const dynamic = "force-dynamic";

/**
 * GET ?address=me1...|0x...: what Verify's second step shows. The ME ID that counts for this wallet (its own,
 * or its main account's when it is a linked sub-account), and the MeIdRegistry proof of every 0x address that
 * ME ID may vouch for, so the page can tell "already verified" and "proof expired" apart from a first proof.
 */
export async function GET(req: Request) {
  const input = new URL(req.url).searchParams.get("address") ?? "";
  const a = parseAddress(input);
  if (!a) return Response.json({ code: "BAD_REQUEST", error: "That is not an me1 or 0x address." }, { status: 400 });

  const hub = await readHub(a.me1);
  if (!hub.ok) return Response.json({ code: "HUB_ERROR", error: hub.error }, { status: 502 });

  const own = hub.meId.status !== "none";
  const linked = !own && hub.linkedTo ? hub.linkedTo : null;
  const meId = own ? hub.meId : linked ? linked.meId : null;
  const main = linked ? linked.main : a.me1;
  const sub = meId?.subAccount ? meId.subAccount : null;

  const evms = [...new Set([a.evm, convertAddress(main).evm, ...(sub ? [convertAddress(sub).evm] : [])])];
  const reads = await Promise.all(evms.map((e) => readRegistry(e as `0x${string}`)));
  const proofs = Object.fromEntries(evms.map((e, i) => [e, reads[i]!.ok ? { level: reads[i]!.level, record: reads[i]!.record, revokedAt: reads[i]!.revokedAt } : null]));

  return Response.json(
    {
      me1: a.me1,
      evm: a.evm,
      meId: meId ? { did: meId.did, status: meId.status, level: meId.level, subAccount: meId.subAccount } : null,
      main,
      sub,
      proofs,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
