import { Wallet } from "ethers";
import { Secp256k1HdWallet, type StdSignDoc } from "@cosmjs/amino";
import {
  AttestClient,
  AttestError,
  BECH32_PREFIX,
  explorerEvmTx,
  isEvmAddress,
  isMe1,
  sameAccount,
  toMe1,
  type AttestRequest,
  type AttestResult,
  type Proof,
} from "@shipyard-me/sdk";
import { CliError, type Context } from "../context.ts";
import type { Output } from "../output.ts";
import { cosmosHashFor } from "./deploy.ts";

export interface AttestOptions {
  /** comma-separated signer URLs; defaults to SHIPYARD_SIGNERS */
  signers?: string;
  /** EVM address to vouch for (required for me1 proofs) */
  subject?: string;
  /** main me1 address when the 0x wallet is its sub-account */
  main?: string;
  minLevel?: number;
  /** prove a me1 address with an ME Pass style micro-transfer */
  transfer?: boolean;
  /** submit the proof to the registry through the relayer */
  relay?: boolean;
  /** seconds between checks while waiting for a transfer (tests use 0) */
  pollSeconds?: number;
  /** resume an earlier transfer challenge (same nonce and issuedAt give the same memo) */
  session?: { nonce: string; issuedAt: number };
  /** false: check the transfer once and return "pending" instead of polling (for agents) */
  wait?: boolean;
}

/** The ADR-36 document Keplr's signArbitrary signs; the attester rebuilds the same bytes. */
export function adr36Doc(signer: string, data: string): StdSignDoc {
  return {
    chain_id: "",
    account_number: "0",
    sequence: "0",
    fee: { gas: "0", amount: [] },
    msgs: [{ type: "sign/MsgSignData", value: { signer, data: Buffer.from(data, "utf8").toString("base64") } }],
    memo: "",
  };
}

/** Shipyard's three live testnet attesters. Render first: it is also the relayer for --relay. */
export const TESTNET_SIGNERS = [
  "https://shipyard-attester-render.onrender.com",
  "https://shipyard-attester.shipyard-me-attester.workers.dev",
  "https://shipyard-attester.vercel.app",
];

/** shipyard attest <address> (CLI-05): get a 2 of 3 proof the registry accepts. */
export async function attest(ctx: Context, address: string | undefined, opts: AttestOptions = {}): Promise<Output> {
  if (!address || !(isEvmAddress(address) || isMe1(address))) throw new CliError("give a me1 or 0x address", "INPUT");
  const urls = (opts.signers ?? ctx.env.SHIPYARD_SIGNERS ?? (ctx.net.name === "testnet" ? TESTNET_SIGNERS.join(",") : "")).split(",").map((s) => s.trim()).filter(Boolean);
  if (urls.length < 2) {
    throw new CliError("need the attester URLs", "NO_SIGNERS", "Set SHIPYARD_SIGNERS to the three signer URLs, comma-separated.");
  }
  const client = new AttestClient(urls, { fetch: ctx.fetch, relayerUrl: ctx.env.SHIPYARD_RELAYER });
  const { nonce, issuedAt } = opts.session ?? AttestClient.session();
  const { message, transfer } = await client.challenge(address, nonce, issuedAt);

  let proof: Proof;
  if (opts.transfer) {
    if (!transfer) throw new CliError("these signers do not accept micro-transfers", "NO_TRANSFER");
    ctx.log(
      [
        "Prove this wallet with a tiny transfer (ME Pass works):",
        `  To      ${transfer.to}`,
        `  Amount  ${transfer.amountMec} MEC (${transfer.amountUmec} umec), exactly`,
        `  Memo    ${transfer.memo}`,
        `  Before  ${new Date(transfer.expiresAt * 1000).toISOString()}`,
      ].join("\n"),
    );
    proof = { type: "transfer" };
  } else if (isEvmAddress(address)) {
    const key = ctx.env.SHIPYARD_EVM_KEY;
    if (!key) throw new CliError("no key to sign with", "NO_KEY", "Set SHIPYARD_EVM_KEY to the private key of this 0x address, or use --transfer.");
    const wallet = new Wallet(key);
    if (!sameAccount(wallet.address, address)) throw new CliError(`SHIPYARD_EVM_KEY is for ${wallet.address}, not ${address}`, "WRONG_KEY");
    proof = { type: "personal_sign", signature: await wallet.signMessage(message) };
  } else {
    const mnemonic = ctx.env.SHIPYARD_MNEMONIC;
    if (!mnemonic) throw new CliError("no key to sign with", "NO_KEY", "Set SHIPYARD_MNEMONIC for this me1 address, or use --transfer.");
    const wallet = await Secp256k1HdWallet.fromMnemonic(mnemonic, { prefix: BECH32_PREFIX });
    const [acct] = await wallet.getAccounts();
    if (acct!.address !== address) throw new CliError(`SHIPYARD_MNEMONIC is for ${acct!.address}, not ${address}`, "WRONG_KEY");
    const { signature } = await wallet.signAmino(address, adr36Doc(address, message));
    proof = { type: "keplr", signature: signature.signature, pubKey: signature.pub_key.value };
  }

  const req: AttestRequest = { address, nonce, issuedAt, proof, minLevel: opts.minLevel ?? 1 };
  if (opts.subject) req.subject = opts.subject;
  if (opts.main) req.main = opts.main;
  if (isMe1(address) && !req.subject) {
    throw new CliError("which EVM address should the proof vouch for?", "INPUT", "Pass --subject 0x... (this address or its linked sub-account).");
  }

  let result: AttestResult;
  if (opts.transfer && opts.wait === false) {
    try {
      result = await client.attest(req);
    } catch (e) {
      if (!(e instanceof AttestError && e.failures.some((f) => f.code === "TRANSFER_NOT_SEEN")) || Date.now() / 1000 > transfer!.expiresAt) {
        throw toCliError(e);
      }
      return {
        ok: false,
        json: { pending: true, transfer, session: { nonce, issuedAt } },
        text: `Waiting for ${transfer!.amountMec} MEC to ${transfer!.to} with memo ${transfer!.memo}. Call again with the same session once it is sent.`,
      };
    }
  } else {
    result = await attestUntilSeen(ctx, client, req, opts, transfer?.expiresAt);
  }
  const out: Record<string, unknown> = { ...result };
  const lines = [
    `Proof signed by ${result.signers.length} of ${urls.length} signers`,
    `Subject   ${result.attestation.subject}`,
    `Level     ${result.attestation.kycLevel}`,
    `Expires   ${new Date(result.attestation.expiresAt * 1000).toISOString()}`,
    `Nonce     ${result.attestation.nonce}`,
  ];
  for (const f of result.failures) lines.push(`Signer down or refused: ${f.url} (${f.code})`);
  if (opts.relay) {
    const { txHash } = await client.relay(result);
    out.txHash = txHash;
    out.explorer = explorerEvmTx(ctx.net, await cosmosHashFor(ctx, txHash), toMe1(result.attestation.subject));
    lines.push(`Submitted to MeIdRegistry: ${txHash}`, `Explorer  ${out.explorer}`);
  } else {
    lines.push("", "Use it with withMeId(att, sigs, minLevel), or submit it with --relay.");
  }
  return { json: out, text: lines.join("\n") };
}

async function attestUntilSeen(
  ctx: Context,
  client: AttestClient,
  req: AttestRequest,
  opts: AttestOptions,
  expiresAt?: number,
): Promise<AttestResult> {
  for (;;) {
    try {
      return await client.attest(req);
    } catch (e) {
      const waiting = e instanceof AttestError && opts.transfer && e.failures.some((f) => f.code === "TRANSFER_NOT_SEEN");
      if (!waiting || (expiresAt !== undefined && Date.now() / 1000 > expiresAt)) throw toCliError(e);
      ctx.log("Waiting for the transfer...");
      await new Promise((r) => setTimeout(r, (opts.pollSeconds ?? 10) * 1000));
    }
  }
}

function toCliError(e: unknown): unknown {
  if (!(e instanceof AttestError)) return e;
  const code = e.failures.find((f) => f.code !== "UNREACHABLE")?.code ?? "SIGNERS_DOWN";
  return new CliError(e.message, code, hintFor(code));
}

function hintFor(code: string): string | undefined {
  switch (code) {
    case "NO_ME_ID":
      return "This address has no ME ID. Sub-account? Pass --main me1... Testnet ME IDs: https://www.mec.me/en-US/faucet";
    case "INACTIVE":
      return "Only an active ME ID counts. Re-verify in ME Pass.";
    case "LEVEL_TOO_LOW":
      return "Raise the ME ID level in ME Pass, or lower --min-level.";
    case "TRANSFER_NOT_SEEN":
      return "The transfer did not arrive in 10 minutes. Start again for a new code.";
    case "SIGNERS_DOWN":
      return "Fewer than 2 signers answered. Check SHIPYARD_SIGNERS and each signer's /health.";
    default:
      return undefined;
  }
}
