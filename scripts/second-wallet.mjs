#!/usr/bin/env node
// Second-wallet run on ME testnet: one ME ID, two wallets, one seat.
//
//   set -a; . ~/.config/shipyard/second-wallet.env; set +a
//   node scripts/second-wallet.mjs [status|link|cw|poll|unlinked|all]
//
// SECOND_MNEMONIC is a throwaway testnet wallet. From it:
//   main         me1... (cosmos key, m/44'/118'/0'/0/0), holds the testnet ME ID
//   sub-account  me1... / 0x... (eth key, same private key), linked with MsgCreateSubAccount
//
// Steps:
//   link      main links the sub-account (x/kyc MsgCreateSubAccount)
//   cw        main joins the CosmWasm membership; the sub-account tries JoinAsSubAccount
//             and the contract refuses: "this ME ID already holds a seat"
//   poll      the sub-account gets a 2 of 3 proof (relayed), votes, then tries to vote again
//   unlinked  a fresh wallet claims the same ME ID; the attesters refuse NOT_LINKED
//
// Every step writes what happened to evidence/second-wallet-run.json. Testnet only.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cli = createRequire(join(root, "packages/cli/package.json"));
const pnpm = (pkg, ver) => createRequire(join(root, `node_modules/.pnpm/${pkg.replace("/", "+")}@${ver}/node_modules/${pkg}/package.json`))(pkg);

const { HDNodeWallet, Wallet, Contract, JsonRpcProvider, FetchRequest, keccak256, getBytes, Signature, Interface } = cli("ethers");
const { DirectSecp256k1HdWallet, Registry } = cli("@cosmjs/proto-signing");
const { SigningStargateClient, StargateClient } = cli("@cosmjs/stargate");
const { toBech32, toBase64, toUtf8 } = pnpm("@cosmjs/encoding", "0.38.1");
const typesReq = createRequire(join(root, "node_modules/.pnpm/cosmjs-types@0.11.0/node_modules/cosmjs-types/package.json"));
const { TxBody, AuthInfo, SignDoc, TxRaw } = typesReq("cosmjs-types/cosmos/tx/v1beta1/tx");
const { MsgExecuteContract } = typesReq("cosmjs-types/cosmwasm/wasm/v1/tx");
const { SignMode } = typesReq("cosmjs-types/cosmos/tx/signing/v1beta1/signing");
const { Any } = typesReq("cosmjs-types/google/protobuf/any");
const { BinaryWriter } = typesReq("cosmjs-types/binary");

const NET = {
  chainId: "mechain_400-1",
  rest: "https://beta-hub-1317.explorer-testnet.me",
  rpc: "https://beta-hub-26657.explorer-testnet.me",
  evm: "https://beta-hub-8545.explorer-testnet.me",
};
const UA = { "User-Agent": "shipyard-second-wallet" };
const CW_MEMBERSHIP = "me13c0qymncwge9y7d6jz8eyp5fj9cxm83yezycavf5k4g5t2pywwksmy3p9n";
const POLL = "0xc128B226B6e872c49019C954513449F703171D4c";
const REGISTRY = "0x73A3A48C4f9Ae59E8105Dd06BF786Ccd216b161F";
const FEE = { amount: [{ denom: "umec", amount: "10000" }], gas: "400000" };
const OUT = join(root, "evidence/second-wallet-run.json");

// MsgCreateSubAccount{creator=1, sub_account=2, sub_account_pubkey=3} (metaearth.kyc)
const CREATE_SUB = "/metaearth.kyc.MsgCreateSubAccount";
const MsgCreateSubAccount = {
  encode(m, w = BinaryWriter.create()) {
    if (m.creator) w.uint32(10).string(m.creator);
    if (m.subAccount) w.uint32(18).string(m.subAccount);
    if (m.subAccountPubkey) w.uint32(26).string(m.subAccountPubkey);
    return w;
  },
  decode() { throw new Error("not needed"); },
  fromPartial: (m) => ({ creator: m.creator ?? "", subAccount: m.subAccount ?? "", subAccountPubkey: m.subAccountPubkey ?? "" }),
};

const mnemonic = process.env.SECOND_MNEMONIC;
if (!mnemonic) { console.error("Set SECOND_MNEMONIC (set -a; . ~/.config/shipyard/second-wallet.env; set +a)"); process.exit(1); }
const node = HDNodeWallet.fromPhrase(mnemonic, "", "m/44'/118'/0'/0/0");
const pubKey = getBytes(node.publicKey); // compressed secp256k1, 33 bytes
const cosmos = await DirectSecp256k1HdWallet.fromMnemonic(mnemonic, { prefix: "me" });
const [{ address: main }] = await cosmos.getAccounts();
const subHex = node.address;
const sub = toBech32("me", getBytes(subHex));

const record = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : { network: NET.chainId, main, subAccount: sub, subAccountHex: subHex, steps: [] };
function save(step, data) {
  const entry = { step, at: new Date().toISOString(), ...data };
  record.steps.push(entry);
  writeFileSync(OUT, JSON.stringify(record, null, 2) + "\n");
  console.log(JSON.stringify(entry, null, 2));
}

async function get(path) {
  const r = await fetch(NET.rest + path, { headers: UA });
  return r.json();
}
const meId = (a) => get(`/metaearth/did/did?address=${a}`);
const balance = async (a) => (await get(`/cosmos/bank/v1beta1/balances/${a}`)).balances?.find((b) => b.denom === "umec")?.amount ?? "0";
const evmReq = new FetchRequest(NET.evm); evmReq.setHeader("User-Agent", UA["User-Agent"]);
const evm = new JsonRpcProvider(evmReq, 400, { staticNetwork: true });
const pollAbi = [
  "function vote(uint256 option)",
  "function results() view returns (uint256[])",
  "function voteOf(address) view returns (bool voted, uint256 option)",
  "error AlreadyVoted(address voter)",
  "error SeatTaken(bytes32 didHash, address holder)",
  "error NotVerified(address account, uint8 level, uint8 minLevel)",
];
const pollIface = new Interface(pollAbi);

async function status() {
  const [m, s, bm, bs, reg] = await Promise.all([
    meId(main), meId(sub), balance(main), balance(sub),
    new Contract(REGISTRY, ["function levelOf(address) view returns (uint8)"], evm).levelOf(subHex),
  ]);
  const info = { main, subAccount: sub, subAccountHex: subHex, mainMeId: m.didInfo ?? m.data ?? m, subMeId: s.message ?? s, mainUmec: bm, subUmec: bs, subRegistryLevel: Number(reg) };
  console.log(JSON.stringify(info, null, 2));
  return info;
}

async function mainClient() {
  const registry = new Registry([[CREATE_SUB, MsgCreateSubAccount], ["/cosmwasm.wasm.v1.MsgExecuteContract", MsgExecuteContract]]);
  return SigningStargateClient.connectWithSigner(NET.rpc, cosmos, { registry });
}

async function link() {
  const pk = JSON.stringify({ "@type": "/ethermint.crypto.v1.ethsecp256k1.PubKey", key: toBase64(pubKey) });
  const client = await mainClient();
  const r = await client.signAndBroadcast(main, [{ typeUrl: CREATE_SUB, value: { creator: main, subAccount: sub, subAccountPubkey: pk } }], FEE, "shipyard: link sub-account");
  save("link", { from: main, subAccount: sub, txHash: r.transactionHash, code: r.code, log: r.code ? r.rawLog : undefined, meIdAfter: await meId(main) });
}

function wasmExec(sender, msg) {
  return { typeUrl: "/cosmwasm.wasm.v1.MsgExecuteContract", value: { sender, contract: CW_MEMBERSHIP, msg: toUtf8(JSON.stringify(msg)), funds: [] } };
}

/** Sign a Cosmos tx with the sub-account's eth key: ethsecp256k1 pubkey, keccak256 over the SignDoc. */
async function broadcastAsSub(msgs, memo) {
  const acct = (await get(`/cosmos/auth/v1beta1/accounts/${sub}`)).account;
  const base = acct.base_account ?? acct;
  const body = TxBody.encode(TxBody.fromPartial({
    messages: msgs.map((m) => Any.fromPartial({ typeUrl: m.typeUrl, value: MsgExecuteContract.encode(MsgExecuteContract.fromPartial(m.value)).finish() })),
    memo,
  })).finish();
  const pk = Any.fromPartial({ typeUrl: "/ethermint.crypto.v1.ethsecp256k1.PubKey", value: Uint8Array.from([10, pubKey.length, ...pubKey]) });
  const authInfo = AuthInfo.encode(AuthInfo.fromPartial({
    signerInfos: [{ publicKey: pk, modeInfo: { single: { mode: SignMode.SIGN_MODE_DIRECT } }, sequence: BigInt(base.sequence ?? 0) }],
    fee: { amount: FEE.amount, gasLimit: BigInt(FEE.gas) },
  })).finish();
  const doc = SignDoc.encode({ bodyBytes: body, authInfoBytes: authInfo, chainId: NET.chainId, accountNumber: BigInt(base.account_number) }).finish();
  const sig = node.signingKey.sign(keccak256(doc));
  const raw = TxRaw.encode({ bodyBytes: body, authInfoBytes: authInfo, signatures: [getBytes(Signature.from(sig).serialized).slice(0, 64)] }).finish();
  const client = await StargateClient.connect(NET.rpc);
  try {
    const r = await client.broadcastTx(raw);
    return { txHash: r.transactionHash, code: r.code, log: r.rawLog };
  } catch (e) {
    return { error: String(e.message ?? e) };
  }
}

async function cw() {
  const client = await mainClient();
  const seat = async (a) => (await get(`/cosmwasm/wasm/v1/contract/${CW_MEMBERSHIP}/smart/${toBase64(toUtf8(JSON.stringify({ member: { address: a } })))}`));
  const j = await client.signAndBroadcast(main, [wasmExec(main, { join: {} })], FEE, "shipyard: main joins");
  save("cw-main-join", { from: main, contract: CW_MEMBERSHIP, txHash: j.transactionHash, code: j.code, log: j.code ? j.rawLog : undefined, seat: await seat(main) });
  const s = await broadcastAsSub([wasmExec(sub, { join_as_sub_account: { main } })], "shipyard: sub-account tries a second seat");
  save("cw-sub-join-refused", { from: sub, contract: CW_MEMBERSHIP, ...s, seat: await seat(sub) });
}

function shipyard(args, env) {
  const r = spawnSync(process.execPath, [join(root, "packages/cli/bin/shipyard.mjs"), ...args, "--json"], { env: { ...process.env, ...env }, encoding: "utf8" });
  try { return JSON.parse(r.stdout); } catch { return { stdout: r.stdout, stderr: r.stderr, status: r.status }; }
}

async function poll() {
  const proof = shipyard(["attest", subHex, "--main", main, "--relay"], { SHIPYARD_EVM_KEY: node.privateKey });
  save("poll-attest-sub", { subject: subHex, main, signers: proof.signers, failures: proof.failures, txHash: proof.txHash, explorer: proof.explorer, error: proof.error });
  const voter = new Wallet(node.privateKey, evm);
  const c = new Contract(POLL, pollAbi, voter);
  const tx = await c.vote(1);
  const rc = await tx.wait();
  save("poll-sub-vote", { from: subHex, poll: POLL, option: 1, txHash: tx.hash, status: rc.status, results: (await c.results()).map(String) });
  try {
    await c.vote.staticCall(2);
    save("poll-sub-vote-again", { from: subHex, refused: false });
  } catch (e) {
    const data = e.data ?? e.info?.error?.data;
    let decoded; try { decoded = pollIface.parseError(data); } catch {}
    save("poll-sub-vote-again", { from: subHex, refused: true, revert: data?.slice(0, 10), error: decoded ? `${decoded.name}(${decoded.args.join(", ")})` : String(e.shortMessage ?? e.message) });
  }
}

async function unlinked() {
  const stranger = Wallet.createRandom();
  const r = shipyard(["attest", stranger.address, "--main", main], { SHIPYARD_EVM_KEY: stranger.privateKey });
  save("unlinked-refused", { wallet: stranger.address, claimedMain: main, error: r.error, signers: r.signers });
}

const step = process.argv[2] ?? "status";
const steps = { status, link, cw, poll, unlinked, all: async () => { await link(); await cw(); await poll(); await unlinked(); await status(); } };
if (!steps[step]) { console.error(`unknown step ${step}; one of ${Object.keys(steps).join(", ")}`); process.exit(1); }
await steps[step]();
