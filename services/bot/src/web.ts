// The MetaMask and Keplr proof page for a join request: /v/<challenge id>. The page asks the wallet to
// sign the attesters' message (free, no transaction) and posts the signature here; the Worker itself
// asks the attesters, so the page never handles a proof the bot has to trust.
import type { Api } from "grammy";
import { TESTNET, isAddressLike, isEvmAddress, isMe1 } from "@shipyard-me/sdk";
import { attestClient, mainFor, reason } from "./chain.ts";
import { now, type Env } from "./env.ts";
import { challenge, group, prove } from "./gate.ts";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function body(req: Request): Promise<Record<string, any> | null> {
  try {
    return (await req.json()) as Record<string, any>;
  } catch {
    return null;
  }
}

export async function webRoute(env: Env, api: Api, req: Request, path: string): Promise<Response | null> {
  const m = /^\/v\/([0-9a-f]{32})(\/challenge|\/proof)?$/.exec(path);
  if (!m) return null;
  const ch = await challenge(env, m[1]!);
  // still open, or started with ME Pass first: switching to MetaMask or Keplr is fine
  const live = ch && ["open", "address", "transfer"].includes(ch.status) && now() <= ch.expires_at;

  if (!m[2]) {
    if (req.method !== "GET") return json({ error: "method" }, 405);
    const g = ch?.chat_id ? await group(env, ch.chat_id) : null;
    return new Response(page({ live: !!live, done: ch?.status === "done", title: g?.title ?? "the group", level: g?.min_level ?? 1, id: m[1]! }), {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY", "referrer-policy": "no-referrer" },
    });
  }
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!ch || !live) return json({ code: "EXPIRED", message: "This link has expired or was already used. Ask to join the group again." }, 410);
  const b = await body(req);
  const address = typeof b?.address === "string" ? b.address.trim() : "";
  if (!isAddressLike(address)) return json({ code: "BAD_REQUEST", message: "Not a wallet address." }, 400);

  if (m[2] === "/challenge") {
    try {
      const c = await attestClient(env.SIGNERS).challenge(address, ch.nonce, ch.issued_at);
      return json({ message: c.message });
    } catch {
      return json({ code: "UNREACHABLE", message: reason("UNREACHABLE", 1) }, 502);
    }
  }

  const p = b?.proof;
  const proof =
    p?.type === "personal_sign" && isEvmAddress(address) && typeof p.signature === "string"
      ? { type: "personal_sign" as const, signature: p.signature }
      : p?.type === "keplr" && isMe1(address) && typeof p.signature === "string" && typeof p.pubKey === "string"
        ? { type: "keplr" as const, signature: p.signature, pubKey: p.pubKey }
        : null;
  if (!proof) return json({ code: "BAD_REQUEST", message: "The proof does not fit the wallet." }, 400);
  let main: string | null;
  try {
    main = await mainFor(address);
  } catch {
    return json({ code: "HUB_ERROR", message: reason("HUB_ERROR", 1) }, 502);
  }
  const g = ch.chat_id ? await group(env, ch.chat_id) : null;
  const out = await prove(env, api, ch, address, main, proof);
  if (out.ok) return json({ ok: true, level: out.result.attestation.kycLevel });
  return json({ code: out.code, message: reason(out.code, g?.min_level ?? 1) }, 400);
}

/** ME testnet for Keplr, with Ethereum-style keys so the me1 address matches MetaMask and ME Pass (as on /verify). */
const KEPLR_CHAIN = {
  chainId: TESTNET.chainId,
  chainName: "ME testnet",
  rpc: TESTNET.rpc,
  rest: TESTNET.rest,
  bip44: { coinType: 60 },
  bech32Config: { bech32PrefixAccAddr: "me", bech32PrefixAccPub: "mepub", bech32PrefixValAddr: "mevaloper", bech32PrefixValPub: "mevaloperpub", bech32PrefixConsAddr: "mevalcons", bech32PrefixConsPub: "mevalconspub" },
  currencies: [{ coinDenom: "MEC", coinMinimalDenom: "umec", coinDecimals: 8 }],
  feeCurrencies: [{ coinDenom: "MEC", coinMinimalDenom: "umec", coinDecimals: 8, gasPriceStep: { low: 0.02, average: 0.02, high: 0.04 } }],
  stakeCurrency: { coinDenom: "MEC", coinMinimalDenom: "umec", coinDecimals: 8 },
  features: ["eth-address-gen", "eth-key-sign"],
};

function page(p: { live: boolean; done: boolean; title: string; level: number; id: string }): string {
  const head = p.done ? "Already verified" : p.live ? "Show the gate your seal" : "This link has closed";
  const sub = p.done
    ? "This proof is done. Go back to Telegram."
    : p.live
      ? `To join <b>${esc(p.title)}</b>, sign one message with the wallet that holds your ME ID (level ${p.level} or higher). Signing is free and sends no transaction.`
      : "Links last 10 minutes and work once. Ask to join the group again for a new one.";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Shipyard gate</title><meta name="robots" content="noindex">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&display=swap" rel="stylesheet">
<style>
:root{--ink:#140a07;--wall:#21120c;--card:#2b1810;--line:#5b3a22;--gold:#d9b46a;--gold2:#f0d79a;--text:#f2e6d0;--dim:#bfa98a;--red:#e0806a;--green:#9fd48a}
*{box-sizing:border-box}html,body{margin:0;min-height:100%}
body{background:radial-gradient(120% 70% at 50% 0%,#3a1f12 0%,var(--ink) 62%);color:var(--text);font:500 19px/1.5 "Cormorant Garamond",Georgia,serif;display:grid;place-items:center;padding:28px 16px}
.door{width:min(440px,100%);background:linear-gradient(180deg,var(--card),var(--wall));border:1px solid var(--line);border-radius:220px 220px 10px 10px;padding:68px 30px 30px;text-align:center;box-shadow:0 30px 80px #000a,inset 0 0 0 6px #1a0d08,inset 0 0 0 7px #6b4527}
.seal{width:64px;height:64px;margin:0 auto 18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,var(--gold2),var(--gold) 45%,#8a6127);display:grid;place-items:center;box-shadow:0 0 0 4px #1a0d08,0 0 0 5px var(--gold),0 0 40px #d9b46a55}
.seal svg{width:30px;height:30px;stroke:#3a2210;fill:none;stroke-width:2}
.k{font:700 12px/1 Cinzel,serif;letter-spacing:.32em;color:var(--gold);text-transform:uppercase}
h1{font:700 27px/1.2 Cinzel,serif;margin:10px 0 12px;color:var(--gold2)}
p{margin:0 0 20px;color:var(--dim)}p b{color:var(--text)}
.btns{display:grid;gap:12px;margin-top:6px}
button{font:700 14px/1 Cinzel,serif;letter-spacing:.14em;text-transform:uppercase;padding:17px 18px;border-radius:4px;border:1px solid var(--gold);background:linear-gradient(180deg,#e6c47c,#b88a3e);color:#24130a;cursor:pointer}
button.alt{background:transparent;color:var(--gold2)}
button:disabled{opacity:.45;cursor:wait}
button:focus-visible{outline:2px solid var(--gold2);outline-offset:3px}
#say{min-height:3em;margin:20px 0 0;font-style:italic;color:var(--dim)}
#say.bad{color:var(--red);font-style:normal}#say.good{color:var(--green);font-style:normal;font-size:21px}
.foot{margin-top:22px;font-size:15px;color:#8f7a5f}
</style></head><body>
<main class="door">
<div class="seal" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="5" y="11" width="14" height="10" rx="1.5"/><path d="M12 15v2.5"/></svg></div>
<div class="k">Shipyard · ME ID gate</div>
<h1>${head}</h1>
<p>${sub}</p>
${
  p.live
    ? `<div class="btns"><button id="mm" type="button">Sign with MetaMask</button><button id="kp" class="alt" type="button">Sign with Keplr</button></div>
<div id="say" role="status" aria-live="polite"></div>`
    : ""
}
<div class="foot">Using ME Pass? Go back to Telegram and choose ME Pass.<br>Nothing about your ME ID is shown to the group.</div>
</main>
${
  p.live
    ? `<script>
var ID=${JSON.stringify(p.id)},CHAIN=${JSON.stringify(KEPLR_CHAIN)},say=document.getElementById("say"),bs=[].slice.call(document.querySelectorAll("button"));
function tell(t,c){say.textContent=t;say.className=c||""}
function busy(b){bs.forEach(function(x){x.disabled=b})}
function hex(s){return"0x"+[].map.call(new TextEncoder().encode(s),function(b){return b.toString(16).padStart(2,"0")}).join("")}
async function post(path,b){var r=await fetch("/v/"+ID+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)});var j=await r.json().catch(function(){return{}});if(!r.ok)throw new Error(j.message||"Something went wrong. Try again.");return j}
async function run(get){busy(true);try{var w=await get();tell("Asking the signers for your message...");var c=await post("/challenge",{address:w.address});tell("Sign the message in your wallet.");var proof=await w.sign(c.message);tell("Checking your ME ID with the three signers. This takes a few seconds...");var r=await post("/proof",{address:w.address,proof:proof});tell("Verified, level "+r.level+". Go back to Telegram: you are in.","good");bs.forEach(function(x){x.remove()})}catch(e){var m=e&&e.message||String(e);if(e&&(e.code===4001||/reject|denied|cancel/i.test(m)))m="Cancelled in the wallet. Nothing was sent.";tell(m,"bad");busy(false)}}
document.getElementById("mm").onclick=function(){run(async function(){var p=window.ethereum;if(!p)throw new Error("MetaMask is not in this browser. Open this link in the MetaMask app's browser, or use Keplr.");var a=(await p.request({method:"eth_requestAccounts"}))[0];return{address:a,sign:async function(m){return{type:"personal_sign",signature:await p.request({method:"personal_sign",params:[hex(m),a]})}}}})};
document.getElementById("kp").onclick=function(){run(async function(){var k=window.keplr;if(!k)throw new Error("Keplr is not in this browser. Open this link in the Keplr app's browser, or use MetaMask.");await k.experimentalSuggestChain(CHAIN);await k.enable(CHAIN.chainId);var key=await k.getKey(CHAIN.chainId);return{address:key.bech32Address,sign:async function(m){var s=await k.signArbitrary(CHAIN.chainId,key.bech32Address,m);return{type:"keplr",signature:s.signature,pubKey:s.pub_key.value}}}})};
</script>`
    : ""
}
</body></html>`;
}
