// The bot's view of ME testnet and the attesters. The bot never signs: the attesters check the wallet
// proof and the ME ID, and the bot only reads their signed answer.
import { AttestClient, AttestError, TESTNET, isEvmAddress, readMeId, sameAccount, toEvm, toMe1, type AttestRequest, type AttestResult, type Fetch, type MeId } from "@shipyard-me/sdk";
import { keccak256, toUtf8Bytes } from "ethers";

/** ME's gateways answer 403 to requests without a User-Agent, and Workers' fetch sends none. */
export const uaFetch: Fetch = (input, init = {}) => {
  const headers = new Headers(init.headers);
  if (!headers.has("user-agent")) headers.set("user-agent", "shipyard-bot");
  return fetch(input, { ...init, headers });
};

export const HTTP = { fetch: uaFetch, timeoutMs: 20_000 };

export function attestClient(signers: string): AttestClient {
  return new AttestClient(
    signers.split(",").map((s) => s.trim()).filter(Boolean),
    HTTP,
  );
}

/** Same as the attester's didHash and MeIdRegistry's: keccak256 of the DID text. */
export const didHash = (did: string) => keccak256(toUtf8Bytes(did));

export async function meId(address: string): Promise<MeId> {
  return readMeId(address, TESTNET, HTTP);
}

type DidInfo = { did: string; address: string; status: string; kycLevel: string; sub_account?: string };

/**
 * The ME ID's main me1 address for a wallet: the wallet itself when it holds the ME ID, or the main
 * account it is the linked sub-account of. ME's query cannot go from a sub-account to its main
 * address (docs/findings.md, section 2), so the second case searches the list of ME IDs, as the
 * website's Check page does. Returns null when the wallet has no ME ID either way.
 */
export async function mainFor(address: string): Promise<string | null> {
  const own = await meId(address);
  if (own.status !== "none") return own.address;
  const res = await uaFetch(`${TESTNET.rest}/metaearth/did/did_infos?pagination.limit=1000`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`ME Hub answered ${res.status} for the ME ID list`);
  const list = ((await res.json()) as { infos?: DidInfo[] }).infos ?? [];
  const hit = list.find((i) => i.sub_account && sameAccount(i.sub_account, address));
  return hit ? toMe1(hit.address) : null;
}

/** The request the attesters sign for: me1 proofs vouch for the main account's 0x form. */
export function attestRequest(address: string, main: string | null, minLevel: number, nonce: string, issuedAt: number, proof: AttestRequest["proof"]): AttestRequest {
  const evm = isEvmAddress(address);
  return {
    address,
    subject: evm ? address : toEvm(main ?? address),
    ...(main && !sameAccount(main, address) ? { main } : {}),
    minLevel,
    nonce,
    issuedAt,
    proof,
  };
}

export type Outcome = { ok: true; result: AttestResult } | { ok: false; code: string; message: string };

/** Asks the three attesters. The first refusal that is not "unreachable" is the reason shown to the user. */
export async function attest(client: AttestClient, req: AttestRequest): Promise<Outcome> {
  try {
    return { ok: true, result: await client.attest(req) };
  } catch (e) {
    if (e instanceof AttestError) {
      const f = e.failures.find((x) => x.code !== "UNREACHABLE") ?? e.failures[0];
      return { ok: false, code: f?.code ?? "ATTEST", message: f?.message ?? e.message };
    }
    return { ok: false, code: "UNREACHABLE", message: (e as Error).message };
  }
}

/** What a refusal means to the person, in one sentence. */
export function reason(code: string, minLevel: number): string {
  switch (code) {
    case "NO_ME_ID":
      return "This wallet has no ME ID. Get a testnet ME ID in ME Pass, then try again.";
    case "INACTIVE":
      return "This wallet's ME ID is inactive, and only an active ME ID counts.";
    case "LEVEL_TOO_LOW":
      return `This group needs ME ID level ${minLevel} or higher.`;
    case "NOT_LINKED":
      return "This wallet is neither the ME ID's main address nor its linked sub-account.";
    case "PROOF_INVALID":
      return "The signature does not match the wallet.";
    case "TRANSFER_NOT_SEEN":
      return "The transfer did not arrive in time.";
    case "STALE_REQUEST":
      return "The proof request is too old. Start again.";
    case "HUB_ERROR":
    case "UNREACHABLE":
      return "The ME testnet or the signers did not answer. Try again in a minute.";
    default:
      return `The signers refused (${code}).`;
  }
}
