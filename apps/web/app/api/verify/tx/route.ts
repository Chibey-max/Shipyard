import { explorerTx, RestClient, TESTNET } from "@shipyard-me/sdk";

export const dynamic = "force-dynamic";

const withUa: typeof fetch = (url, init) => fetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), "user-agent": "me-testnet-client" }, cache: "no-store" });

/** GET ?hash=0x...: the explorer link for an EVM transaction. The explorer only opens Cosmos hashes, so this finds it. */
export async function GET(req: Request) {
  const hash = new URL(req.url).searchParams.get("hash") ?? "";
  if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) return Response.json({ error: "Send an EVM transaction hash: 0x and 64 hex characters." }, { status: 400 });
  const rest = new RestClient(TESTNET, { fetch: withUa, timeoutMs: 12_000 });
  // the transaction may take a block or two to be indexed
  for (let i = 0; i < 4; i++) {
    try {
      const cosmos = await rest.cosmosHashForEvmTx(hash);
      if (cosmos) return Response.json({ cosmos, href: explorerTx(TESTNET, cosmos) });
    } catch {
      // the gateway drops a request now and then: try again
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  return Response.json({ cosmos: null, href: null });
}
