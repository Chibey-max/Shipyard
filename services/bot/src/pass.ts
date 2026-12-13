// ME Pass proof, entirely in chat: the person gives their me1 address, sends an exact tiny amount with a
// one-time memo to the attesters' address, and the attesters find it on chain. ME publishes no way for a
// site to ask ME Pass for a signature (docs/project-spec.md, "What we found about ME Pass").
import type { Api } from "grammy";
import { isAddressLike, toMe1 } from "@shipyard-me/sdk";
import { attestClient, reason } from "./chain.ts";
import { now, type Env } from "./env.ts";
import { prove, setChallenge, tell, type Challenge } from "./gate.ts";

export async function askAddress(env: Env, api: Api, ch: Challenge): Promise<void> {
  await setChallenge(env, ch.id, { method: "pass", status: "address" });
  await tell(api, ch.tg_user, "Send me your ME Pass wallet address (it starts with me1). Copy it from ME Pass: Wallet, then Receive.");
}

/** The person sent an address. Shows the exact transfer to make. */
export async function giveAddress(env: Env, api: Api, ch: Challenge, text: string): Promise<void> {
  const a = text.trim();
  if (!isAddressLike(a)) {
    await tell(api, ch.tg_user, "That is not a wallet address. Send the me1... address from ME Pass.");
    return;
  }
  const address = toMe1(a);
  let t;
  try {
    t = (await attestClient(env.SIGNERS).challenge(address, ch.nonce, ch.issued_at)).transfer;
  } catch {
    await tell(api, ch.tg_user, reason("UNREACHABLE", 1) + " Send the address again to retry.");
    return;
  }
  if (!t) {
    await tell(api, ch.tg_user, "The signers do not take transfers right now. Use MetaMask or Keplr instead.");
    return;
  }
  await setChallenge(env, ch.id, { address, status: "transfer" });
  const mins = Math.max(1, Math.round((Math.min(t.expiresAt, ch.expires_at) - now()) / 60));
  await tell(
    api,
    ch.tg_user,
    [
      "Send exactly this from that wallet in ME Pass (testnet):",
      "",
      `To:      <code>${t.to}</code>`,
      `Amount:  <code>${t.amountMec}</code> MEC`,
      `Memo:    <code>${t.memo}</code>`,
      "",
      `The amount and the memo must match exactly. Send it within ${mins} minutes; I check every minute, or tap the button once it is sent.`,
    ].join("\n"),
    { parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "I have sent it", callback_data: `sent:${ch.id}` }]] } },
  );
}

/** Asks the attesters whether the transfer arrived. "waiting" while it has not and time is left. */
export async function checkTransfer(env: Env, api: Api, ch: Challenge, loud: boolean): Promise<"done" | "waiting" | "failed"> {
  if (!ch.address) return "failed";
  if (now() > ch.expires_at) {
    await setChallenge(env, ch.id, { status: "expired" });
    return "failed";
  }
  const out = await prove(env, api, ch, ch.address, null, { type: "transfer" });
  if (out.ok) return "done";
  if (out.code === "TRANSFER_NOT_SEEN" || out.code === "HUB_ERROR" || out.code === "UNREACHABLE") {
    if (loud) await tell(api, ch.tg_user, out.code === "TRANSFER_NOT_SEEN" ? "Not on chain yet. Blocks take about 5 seconds and the signers need a moment; I keep checking every minute." : reason(out.code, 1));
    return "waiting";
  }
  // a final refusal was already declined with its reason by prove(); others are worth saying
  if (!["NO_ME_ID", "INACTIVE", "LEVEL_TOO_LOW", "NOT_LINKED"].includes(out.code)) await tell(api, ch.tg_user, reason(out.code, 1));
  return "failed";
}
