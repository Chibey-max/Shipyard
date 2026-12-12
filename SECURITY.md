# Security

## Reporting a problem

Please do not open a public issue for a security problem. Use GitHub's private vulnerability
reporting on this repository (Security tab, "Report a vulnerability"). We aim to answer within 3 days.

Most important to us: a way to get `MeIdRegistry` to store an attestation without 2 real attester
signatures, to replay or extend a proof, to get an attester to sign for a wallet the requester does
not own, or to make any part of Shipyard treat a missing or inactive ME ID as verified.

## Design choices

- **Testnet only.** `shipyard deploy` and the MCP `deploy` tool refuse mainnet and refuse to run
  when the project's tests fail. Use throwaway testnet keys; never put a mainnet key in `.env`.
- **2 of 3 attesters.** No single signer can vouch alone. Each signer reads ME Hub on its own and
  shares no state with the others. Rotating or revoking needs 2 of 3 as well.
- **Proofs expire** after 30 days, carry a one-time nonce, and are bound by EIP-712 to the chain ID
  and the registry address.
- **No personal data.** Only the DID hash leaves an attester. Logs hold addresses, transaction
  hashes and outcome codes, never IPs, DIDs or signatures.
- **Fail closed.** If ME Hub errors, the answer is an error, never "verified" and never "no ME ID".
- **Rate limits** per IP and per address on every signer.

## Supported versions

Only the latest release on `main` gets fixes during the hackathon.
