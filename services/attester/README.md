# Shipyard attester

Reads a wallet's ME ID from ME Hub and signs an EIP-712 `MeIdAttestation` that
`MeIdRegistry` accepts once 2 of 3 attesters agree. Run three copies on three hosts with three
keys; each reads the chain on its own and shares no state with the others.

Built on Hono, so the same app runs on Node (`src/server.ts`), Netlify Functions
(`netlify/functions/signer.mjs`, signer 1), Cloudflare Workers (`src/worker.ts`, needs `nodejs_compat`,
signer 2) and Vercel (`src/vercel.ts`, signer 3 and the relayer). None of the three sleeps on its free plan.

Deploy signer 1: `pnpm netlify-build`, then from this folder
`netlify deploy --prod --no-build --dir "$PWD/public" --functions "$PWD/netlify/functions"`.

## Flow

1. The client picks a random 32-byte `nonce` and `issuedAt` (now, in unix seconds).
2. `GET /challenge?address=&nonce=&issuedAt=` returns the message to sign and, for ME Pass, the
   transfer to send. Every signer returns the same answer.
3. The wallet proves ownership one of three ways (ATT-02):
   - MetaMask: `personal_sign` of the message, `proof: { type: "personal_sign", signature }`
   - Keplr: `signArbitrary(chainId, me1, message)`, `proof: { type: "keplr", signature, pubKey }`
   - ME Pass: send the exact tiny amount with the memo code to `TRANSFER_ADDRESS` within
     10 minutes, `proof: { type: "transfer" }`
4. `POST /attest` to at least two signers. Each checks the proof, reads the ME ID, checks it is
   active and at `minLevel`, and signs.
5. `POST /relay` with the attestation and the signatures. The relayer wallet pays for
   `MeIdRegistry.submit`, so users need no MEC (ATT-03).

## API

`POST /attest`

```json
{
  "address": "0x... (MetaMask) or me1... (Keplr, ME Pass)",
  "subject": "0x... EVM address to vouch for (defaults to address when it is 0x)",
  "main": "me1... main ME ID address, when address is its linked sub-account",
  "minLevel": 1,
  "nonce": "0x<64 hex>",
  "issuedAt": 1790000000,
  "proof": { "type": "personal_sign", "signature": "0x..." }
}
```

Returns `{ signer, signature, digest, attestation, domain }` (plus `txHash` for transfers).
`attestation.expiresAt` is `issuedAt` plus 30 days. Only the DID hash leaves the signer.

Errors are `{ error: { code, message, ... } }`:

| Code | HTTP | Meaning |
| --- | --- | --- |
| `BAD_REQUEST`, `STALE_REQUEST` | 400 | Malformed, or `issuedAt` in the future or over 15 minutes old |
| `PROOF_INVALID` | 401 | Signature does not match the address |
| `TRANSFER_NOT_SEEN` | 404 | Not on chain yet; `expiresAt` and `expired` say whether to keep waiting |
| `NO_ME_ID` | 404 | No ME ID (ME Hub `did` code 111) |
| `INACTIVE`, `LEVEL_TOO_LOW`, `NOT_LINKED` | 403 | ME ID inactive, level below `minLevel` (`have`, `need`), or wallet not the main address or its sub-account |
| `HUB_ERROR` | 502 | ME Hub failed. Never treated as "verified" or "no ME ID" |
| `RATE_LIMITED` | 429 | With `retry-after` |

`POST /relay` `{ attestation, signatures: [...] }` returns `{ txHash, signers }`. Signatures may
arrive in any order with junk mixed in; the relayer recovers, drops non-attesters and duplicates,
sorts by signer, and simulates the call before sending.

`GET /health` returns the signer address, chain, registry and version. `?deep=1` also pings
ME Hub and returns 503 when it is down (ATT-05, the website's "signer down" state).

## Sub-accounts

ME Hub's ME ID query only answers for main addresses (`docs/findings.md`, section 2). A MetaMask
wallet that is a linked sub-account passes `main`; the signer checks that the main address's
ME ID lists it as `sub_account`. Keplr and ME Pass users prove the main address and name the
linked EVM address as `subject`.

## Privacy and limits (ATT-04)

Logs hold addresses, transaction hashes and outcome codes only: no IPs, DIDs or signatures.
Rate limits: 30 requests a minute per IP and 10 per address, in memory.

## Run

```bash
cp .env.example .env   # fill in keys and REGISTRY_ADDRESS
pnpm start
pnpm test              # unit tests; the Anvil end-to-end test runs when anvil and forge build output exist
pnpm vectors           # regenerate contracts/solidity/test/vectors/attestation.json
```

The EIP-712 cross-test (SOL-01): `test/eip712.test.ts` and `contracts/solidity/test/CrossTest.t.sol`
check the same vector, so a hash change on either side fails a test.
