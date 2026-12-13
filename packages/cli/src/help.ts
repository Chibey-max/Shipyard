// Help text (CLI-08): one overview, and a page per command for `shipyard help <command>`.
import type { Style } from "./style.ts";

export const COMMANDS: Record<string, { usage: string; summary: string; details: string[] }> = {
  meid: { usage: "shipyard meid <address>", summary: "ME ID level and status (me1 or 0x)", details: ["Only an ACTIVE ME ID counts as verified.", "A linked 0x sub-account reads as no ME ID: look up its main me1 address."] },
  balance: { usage: "shipyard balance <address>", summary: "Balance in MEC (8 decimals)", details: ["1 MEC = 100,000,000 umec."] },
  tx: { usage: "shipyard tx <hash>", summary: "Transaction result and explorer link", details: ["Takes a Cosmos hash or an EVM 0x hash.", "A failed transaction exits 1; run shipyard doctor --tx <hash> for the cause."] },
  convert: { usage: "shipyard convert <address>", summary: "me1 <-> 0x (same 20 bytes)", details: ["Only the encoding differs; never hash one to get the other."] },
  compile: { usage: "shipyard compile", summary: "forge build, or cargo wasm + wasm-opt --signext-lowering", details: ["Warns when a wasm is over ME's 800 KB upload limit."] },
  test: { usage: "shipyard test", summary: "forge test or cargo test", details: ["deploy refuses to run until these pass."] },
  deploy: {
    usage: "shipyard deploy [--contract <name>] [--args <json>] [--label <text>] [--yes]",
    summary: "Testnet only; runs tests first; writes deployments.json",
    details: ["Keys come from SHIPYARD_EVM_KEY (Solidity) or SHIPYARD_MNEMONIC (CosmWasm). Use throwaway testnet keys.", "Asks before sending unless --yes. Refuses mainnet and failing tests."],
  },
  attest: {
    usage: "shipyard attest <address> [--subject 0x..] [--main me1..] [--min-level n] [--transfer] [--relay]",
    summary: "2 of 3 ME ID proof for MeIdRegistry",
    details: ["Signs with SHIPYARD_EVM_KEY or SHIPYARD_MNEMONIC to prove the wallet; --transfer proves it with a tiny MEC transfer instead.", "Attester URLs come from SHIPYARD_SIGNERS or shipyard config set signers."],
  },
  verify: {
    usage: "shipyard verify [--offline] [--save] [--claims <file>] [--snapshot <file>]",
    summary: "Re-check every deployment, proof and template Shipyard cites",
    details: [
      "Reads each address, transaction and expected answer in Shipyard's claims (evidence/claims.json) from ME testnet, and exits 1 if any no longer holds.",
      "--offline checks the same claims against the saved snapshot, with no network. --save writes a fresh snapshot after a live run that fully passes.",
    ],
  },
  doctor: {
    usage: 'shipyard doctor [folder | "<error>" | --tx <hash>] [--offline]',
    summary: "Find ME traps in a project, or the cause and fix of an error",
    details: [
      "No argument scans this folder; a folder argument scans that project.",
      "Rules answer known traps offline. Errors no rule knows go to the Doctor API, which searches ME's code and cites its sources. --offline skips it.",
      "Doctor says it is not sure rather than guess.",
    ],
  },
  login: {
    usage: "shipyard login --telegram",
    summary: "Pair with the Shipyard Telegram bot",
    details: ["Shows a one-time code: send /link <code> to the bot within 10 minutes.", "Then deploy, test and attest report to your chat. shipyard logout --telegram forgets the link on this machine."],
  },
  notify: { usage: 'shipyard notify "<text>"', summary: "Message yourself on Telegram", details: ["Needs shipyard login --telegram first."] },
  announce: {
    usage: 'shipyard announce --group <name> "<text>"',
    summary: "Post to a Telegram group that allowed it",
    details: ["The group's admin runs /allow there first, and you must be an admin of that group.", "At most one post a minute per group."],
  },
  config: {
    usage: "shipyard config [list | get <key> | set <key> <value> | unset <key> | path]",
    summary: "Defaults for network, signers, relayer, botUrl, doctorUrl and color",
    details: ["Flags beat environment variables, which beat the config file.", "Keys and mnemonics are never stored in the config file."],
  },
};

export function overview(s: Style, version: string): string {
  const w = Math.max(...Object.values(COMMANDS).map((c) => c.usage.split(" [")[0]!.length));
  return [
    `${s.bold("shipyard")} ${version}: build on ME Network testnet`,
    "",
    ...Object.values(COMMANDS).map((c) => `  ${c.usage.split(" [")[0]!.padEnd(w)}  ${c.summary}`),
    "",
    `Options   --json  --network testnet|mainnet  --no-color  --version  --help`,
    `More      shipyard help <command>`,
    `Start     npx create-me-dapp my-app`,
  ].join("\n");
}

export function commandHelp(name: string, s: Style): string | null {
  const c = COMMANDS[name];
  if (!c) return null;
  return [s.bold(c.usage), "", c.summary + ".", ...c.details.map((d) => `  ${d}`)].join("\n");
}
