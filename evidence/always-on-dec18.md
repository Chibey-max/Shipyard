# Always-on hosting, Dec 18 2026

Render's free plan sleeps after 15 idle minutes and gives a workspace 750 hours a month. On Dec 18
both Render services (signer 1 and relayer, Doctor API) stopped answering with `x-render-routing: no-deploy`.
Every Shipyard service now runs on a serverless free plan that does not sleep.

| Service | Before | Now |
| --- | --- | --- |
| Signer 1 `0xE555…52b5` | Render | Netlify Functions, `https://shipyard-signer-1.netlify.app` |
| Signer 2 `0x0c2d…B21F` | Cloudflare Workers | unchanged; reads ME Hub through `https://shipyard-hub-relay.netlify.app` |
| Signer 3 `0x3285…a7e1` | Vercel | unchanged, and now also the relayer `0x43e5…F0a3` (60 s per request) |
| Doctor API | Render | Vercel, `https://shipyard-doctor.vercel.app` (prebuilt, index of 10,503 chunks) |

The keys did not change: each was copied from Render's environment into the new host's environment
and never written to the repo. The registry's attester set is the same.

## Checks after the move (UTC)

| Check | Result |
| --- | --- |
| `GET /health?deep=1` on all three signers | `ok: true`, `hub: ok`; Vercel reports `relayer: 0x43e5c98b19C9f0A5dFcAF45154282103C2eaF0a3` |
| Signer 1 cold request | about 1.2 s; five POSTs in a row each under 1 s |
| `shipyard attest 0xFB2f… --main me15p7… --relay` | 3 of 3 signed; relayed by Vercel, tx `0x62f9a8f00a1818035765bd49bac77aa6554bf1e7c257c3c9f2f17a8750db97b4`; proof now expires 2027-01-17 |
| `shipyard attest me15p7… --subject 0xFB2f…` (Keplr-style proof) | 3 of 3 signed |
| Doctor `POST /diagnose`, rule case (`Invalid opcode 0xc0`) | answered by rule SIGNEXT |
| Doctor `POST /diagnose`, no-rule cases | answered from ME's code and docs with Groq |

## New demo poll with no end date

The first poll (`0xc128B226B6e872c49019C954513449F703171D4c`) closes on Jan 7 2027, possibly before judging
ends. A second poll from the same template has no end date, so the live demo never closes.

| Step | Transaction | Result |
| --- | --- | --- |
| Deploy `OneHumanOneVotePoll(registry, "Which Shipyard tool should we polish next?", [Doctor, MCP server, Templates], 1, 0)` | EVM `0x11e6e5d6299d64fc2196222056fc8af104d7e1aeb9869f0a0c15bd6ab1a21f45`, Cosmos `47C4664A56692087EE8D8A40FC1BB59F39200A21F71D4EC00CEB38DA414A0B86` | `0x760bBD83154c07A03666e77F59D7BF670271fDc9`; `isOpen` true, `endsAt` 0 |
| Throwaway sub-account `0xFB2f…4bd9` votes `0` | `0xe85a63c52101be806414a543f896b614c131b96e2a550d9f68d1bd713e26f8b3` | success, block 5917684; results `[1, 0, 0]` |
| Same wallet votes again | (dry run) | reverts with `AlreadyVoted` |

The 59 claims in `claims.json` still name the first poll, which stays on chain with its two votes.
