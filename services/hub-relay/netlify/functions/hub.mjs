// Read-only ME Hub relay. ME testnet's gateway answers 403 to every request from Cloudflare's network,
// so the Cloudflare signer reads ME Hub through this function. It forwards GET requests for the three
// paths an attester reads and nothing else: no writes, no other hosts, no secrets.
const HUB = "https://beta-hub-1317.explorer-testnet.me";
const ALLOWED = ["/metaearth/did/did", "/cosmos/tx/v1beta1/txs", "/cosmos/base/tendermint/v1beta1/node_info"];
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export default async (req) => {
  const url = new URL(req.url);
  if (url.pathname === "/health") return json(200, { ok: true, relays: HUB, paths: ALLOWED });
  if (req.method !== "GET") return json(405, { error: "read-only relay: GET only" });
  if (!ALLOWED.some((p) => url.pathname === p)) return json(404, { error: `not relayed: ${url.pathname}` });
  try {
    const r = await fetch(HUB + url.pathname + url.search, {
      headers: { accept: "application/json", "user-agent": "shipyard-hub-relay/0.1.0" },
      signal: AbortSignal.timeout(20_000),
    });
    return new Response(await r.text(), { status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/json" } });
  } catch (e) {
    return json(502, { error: `ME Hub did not answer: ${e?.message ?? e}` });
  }
};

export const config = { path: "/*" };
