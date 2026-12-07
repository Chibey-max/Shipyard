import { DECIMALS, MAINNET, TESTNET } from "@shipyard-me/sdk";

/** MCP resource: the network facts, so an agent reads them instead of guessing. */
export const NETWORK_REFERENCE = {
  testnet: TESTNET,
  mainnet: { ...MAINNET, note: "Read-only in Shipyard. Never deploy or send funds here." },
  constants: {
    denom: "umec",
    decimals: DECIMALS,
    oneMecInUmec: "100000000",
    addressPrefix: "me",
    sameBytes: "me1... and 0x... are the same 20 bytes; convert, never derive a new key",
    keyPath: "m/44'/118'/0'/0/n",
    gasPrice: "0.02umec",
    networkFeeUmec: "10000",
    gasLimit: 500000,
    meIdRest: "/metaearth/did/did?address=<me1 address>",
    meIdLevels: { 1: "Real person", 2: "Advanced" },
    meIdNotFound: "codespace did, code 111. Any other error is an error, not 'no ME ID'.",
    rust: "Rust 1.78, cosmwasm-std 1.5.x, wasm32-unknown-unknown, wasm-opt -Oz --signext-lowering",
    solidity: "solc 0.8.24, evm_version paris",
  },
};

/** MCP resource: the traps that break a first ME app, each with Shipyard's fix. */
export const TRAPS = `# ME Network traps

1. **Decimals.** MEC has 8 decimals (1 MEC = 100,000,000 umec), not 18. Use mecToUmec, never parseEther.
2. **Mainnet REST port.** Mainnet Hub REST is port 11317. Port 1317 on the same host answers for an old chain.
3. **Sub-accounts.** The ME ID query answers for main addresses only. A linked 0x sub-account reads as "no ME ID"; look up the main me1 address and check its sub_account.
4. **Only ACTIVE counts.** An inactive ME ID is not verified. "Not found" is codespace did, code 111; any other error is an error.
5. **Solidity cannot read ME ID.** Use MeIdRegistry with a 2 of 3 attestation (the attest tool) and the onlyMeId or withMeId modifiers.
6. **Wasm features.** Build with Rust 1.78 and run wasm-opt -Oz --signext-lowering, or the upload fails validation.
7. **Address prefix.** Addresses start with me1, and the key path is m/44'/118'/0'/0/n.
8. **Testnet only.** Shipyard deploys to testnet (mechain_400-1, EVM chain 400) and refuses mainnet.
`;
