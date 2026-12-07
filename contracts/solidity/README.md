# ME ID Kit for Solidity

ME's EVM cannot read the identity module, so Solidity contracts cannot see ME ID directly. This kit
bridges that: three independent attesters read the ME ID from ME Hub and sign an EIP-712 statement,
`MeIdRegistry` stores it once 2 of 3 agree, and your contract gates on it with one modifier.

```solidity
import {MeIdGated} from "@shipyard-me/contracts/MeIdGated.sol";
import {IMeIdRegistry} from "@shipyard-me/contracts/IMeIdRegistry.sol";

contract Poll is MeIdGated {
    constructor(IMeIdRegistry registry) MeIdGated(registry) {}

    function vote(uint8 option) external onlyMeId(1) {
        oneHumanOneSeat(_callerDid()); // a second wallet of the same person reverts
        // one verified person, one vote
    }
}
```

## Contracts

| File | What it is |
| --- | --- |
| `src/MeIdAttestation.sol` | `MeIdAttestation` struct and the EIP-712 type hashes (SOL-01) |
| `src/MeIdRegistry.sol` | Threshold-signed registry: `submit`, `revoke`, `rotateAttester`, `levelOf`, `isVerified`, `didOf` (SOL-02, SOL-03) |
| `src/IMeIdRegistry.sol` | Interface, events and errors |
| `src/MeIdGated.sol` | `onlyMeId(minLevel)`, `withMeId(att, sigs, minLevel)`, `oneHumanOneSeat(didHash)` (SOL-04) |

## Signed statement

```solidity
struct MeIdAttestation {
    address subject;   // EVM address being vouched for
    bytes32 didHash;   // keccak256 of the DID string
    uint8   kycLevel;  // 1 Real-Person, 2 Advanced, up to 5
    uint64  issuedAt;  // unix seconds
    uint64  expiresAt; // at most 30 days after issuedAt
    uint256 nonce;     // single use
}
```

EIP-712 domain: name `Shipyard MeIdRegistry`, version `1`, the chain ID (400 on ME testnet) and the
registry address. Revocation and rotation use their own typed structs under the same domain:
`Revoke(address subject,uint256 nonce)` and
`RotateAttester(address oldAttester,address newAttester,uint256 nonce)`.

## Rules the registry enforces

- At least `threshold` signatures (2 of 3) from current attesters, passed in strictly ascending signer
  address order. Duplicates, unknown signers and malleable signatures revert.
- `issuedAt <= now < expiresAt`, lifetime at most 30 days, level 1 to 5, subject not zero.
- Every nonce is single use across attestations, revocations and rotations.
- Expiry is checked on every read: `levelOf`, `isVerified` and `didOf` return 0 once a proof expires,
  with no transaction needed.
- `revoke` clears the proof and blocks any proof issued at or before the revocation.
- There is no owner. Revoking and rotating an attester need the same 2 of 3 signatures.

## Test

```bash
git submodule update --init --recursive
forge test
forge coverage --report summary --no-match-coverage 'test|lib'
```

CI fails if `MeIdRegistry.sol` line coverage drops below 95% (SOL-05).

The target EVM is `paris` until the day-1 PUSH0 check on ME testnet confirms Shanghai
(see `docs/findings.md`). OpenZeppelin is pinned to v5.1.0, the last release that compiles for Paris
without `mcopy`.
