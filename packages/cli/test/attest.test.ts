import { describe, expect, it } from "vitest";
import { Wallet } from "ethers";
import { Secp256k1HdWallet } from "@cosmjs/amino";
import { createApp } from "../../../services/attester/src/app.ts";
import { HubClient } from "../../../services/attester/src/hub.ts";
import { FakeHub, TRANSFER_TO, testConfig } from "../../../services/attester/test/helpers.ts";
import { TEST_KEYS } from "../../../services/attester/test/vector.ts";
import { TESTNET_SIGNERS } from "../src/commands/attest.ts";
import { run } from "../src/main.ts";
import { ctx } from "./helpers.ts";

const URLS = ["https://s0.test", "https://s1.test", "https://s2.test"];

/** Three real signer apps on the real clock; fetch routes each URL to its app. */
function signers(hub: FakeHub, down = new Set<number>()) {
  const apps = TEST_KEYS.map((key) =>
    createApp({ config: testConfig({ signerKey: key }), hub: new HubClient("https://hub.test", hub.fetch), wallet: new Wallet(key), log: () => {} }),
  );
  return (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const i = URLS.findIndex((u) => new URL(u).host === url.host);
    if (i < 0 || down.has(i)) throw new TypeError("fetch failed");
    const { signal: _s, ...rest } = init ?? {};
    return apps[i]!.request(url.pathname + url.search, rest);
  }) as typeof fetch;
}

const env = (e: Record<string, string>) => ({ SHIPYARD_SIGNERS: URLS.join(","), ...e });

describe("shipyard attest (CLI-05)", () => {
  it("0x wallet with personal_sign: 2 of 3 proof, one signer down", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    hub.setMeId(user.address, { did: "did:me:cli", kycLevel: "KYC_LEVEL_TWO" });
    const r = await run(["attest", user.address, "--min-level", "2", "--json"], ctx({ fetch: signers(hub, new Set([2])), env: env({ SHIPYARD_EVM_KEY: user.privateKey }) }));
    expect(r.code, r.stdout).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.attestation).toMatchObject({ subject: user.address, kycLevel: 2 });
    expect(out.signatures).toHaveLength(2);
    expect(out.failures).toMatchObject([{ code: "UNREACHABLE" }]);
  });

  it("me1 wallet signs ADR-36 with CosmJS and the attester accepts it", async () => {
    const hub = new FakeHub();
    const w = await Secp256k1HdWallet.generate(12, { prefix: "me" });
    const [acct] = await w.getAccounts();
    const evm = Wallet.createRandom().address;
    hub.setMeId(acct!.address, { did: "did:me:keplr", sub_account: evm });
    const r = await run(["attest", acct!.address, "--subject", evm, "--json"], ctx({ fetch: signers(hub), env: env({ SHIPYARD_MNEMONIC: w.mnemonic }) }));
    expect(r.code, r.stdout).toBe(0);
    expect(JSON.parse(r.stdout).attestation.subject).toBe(evm);
  });

  it("micro-transfer: waits until the transfer is on chain", async () => {
    const hub = new FakeHub();
    const owner = (await (await Secp256k1HdWallet.generate(12, { prefix: "me" })).getAccounts())[0]!.address;
    const evm = Wallet.createRandom().address;
    hub.setMeId(owner, { did: "did:me:pass", sub_account: evm });
    const lines: string[] = [];
    // the user "sends" the transfer as soon as the CLI prints the instructions
    const log = (l: string) => {
      lines.push(l);
      if (l.includes("Memo")) {
        const memo = /Memo\s+(\S+)/.exec(l)![1]!;
        const amount = BigInt(/\((\d+) umec\)/.exec(l)![1]!);
        hub.addTransfer(owner, TRANSFER_TO, amount, memo, Math.floor(Date.now() / 1000));
      }
    };
    const r = await run(["attest", owner, "--subject", evm, "--transfer", "--json"], ctx({ fetch: signers(hub), env: env({}), log }));
    expect(r.code, r.stdout).toBe(0);
    expect(lines.join("\n")).toContain("Prove this wallet with a tiny transfer");
    expect(JSON.parse(r.stdout).attestation.subject).toBe(evm);
  });

  it("explains refusals and setup mistakes", async () => {
    const hub = new FakeHub();
    const user = Wallet.createRandom();
    const noId = await run(["attest", user.address], ctx({ fetch: signers(hub), env: env({ SHIPYARD_EVM_KEY: user.privateKey }) }));
    expect(noId.code).toBe(1);
    expect(noId.stdout).toContain("NO_ME_ID");
    expect(noId.stdout).toContain("--main");

    const wrongKey = await run(["attest", user.address, "--json"], ctx({ fetch: signers(hub), env: env({ SHIPYARD_EVM_KEY: Wallet.createRandom().privateKey }) }));
    expect(JSON.parse(wrongKey.stdout).error.code).toBe("WRONG_KEY");

    const noSigners = await run(["attest", user.address, "--json"], ctx({ env: { SHIPYARD_SIGNERS: "" } }));
    expect(JSON.parse(noSigners.stdout).error.code).toBe("NO_SIGNERS");

    // with nothing set, testnet uses Shipyard's three live attesters
    const asked: string[] = [];
    const record = (async (input: string | URL) => {
      asked.push(new URL(String(input)).origin);
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await run(["attest", user.address, "--json"], ctx({ fetch: record, env: { SHIPYARD_EVM_KEY: user.privateKey } }));
    expect(new Set(asked)).toEqual(new Set(TESTNET_SIGNERS));

    hub.setMeId(user.address, { did: "did:me:down" });
    const twoDown = await run(["attest", user.address, "--json"], ctx({ fetch: signers(hub, new Set([0, 1])), env: env({ SHIPYARD_EVM_KEY: user.privateKey }) }));
    expect(JSON.parse(twoDown.stdout).error.code).toBe("SIGNERS_DOWN");

    const me1 = await run(["attest", "me1wzvhjux9rqfdcwspp37srdgwp5tac7wgc9jya3", "--json"], ctx({ fetch: signers(hub), env: env({}) }));
    expect(JSON.parse(me1.stdout).error.code).toBe("NO_KEY");
  });
});

describe("shipyard attest without waiting (for agents)", () => {
  it("returns pending with a session, then finishes when called again", async () => {
    const { attest } = await import("../src/commands/attest.ts");
    const hub = new FakeHub();
    const owner = (await (await Secp256k1HdWallet.generate(12, { prefix: "me" })).getAccounts())[0]!.address;
    const evm = Wallet.createRandom().address;
    hub.setMeId(owner, { did: "did:me:agent", sub_account: evm });
    const c = ctx({ fetch: signers(hub), env: env({}) });
    const first = await attest(c, owner, { subject: evm, transfer: true, wait: false });
    expect(first.ok).toBe(false);
    const pending = first.json as { pending: boolean; transfer: { to: string; memo: string; amountUmec: string }; session: { nonce: string; issuedAt: number } };
    expect(pending.pending).toBe(true);
    hub.addTransfer(owner, pending.transfer.to, BigInt(pending.transfer.amountUmec), pending.transfer.memo, Math.floor(Date.now() / 1000));
    const second = await attest(c, owner, { subject: evm, transfer: true, wait: false, session: pending.session });
    expect(second.ok).toBeUndefined();
    expect((second.json as { attestation: { subject: string } }).attestation.subject).toBe(evm);
  });
});
