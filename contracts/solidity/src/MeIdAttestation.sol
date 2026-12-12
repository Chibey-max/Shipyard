// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice A statement by an attester that `subject` controls a wallet linked to an ACTIVE ME ID.
/// @dev Signed as EIP-712 typed data under the domain
///      { name: "Shipyard MeIdRegistry", version: "1", chainId, verifyingContract: registry }.
struct MeIdAttestation {
    /// The EVM address being vouched for.
    address subject;
    /// keccak256 of the ME ID's DID string. The DID itself never goes on chain.
    bytes32 didHash;
    /// KYC level read from ME Hub: 1 Real-Person, 2 Advanced, up to 5.
    uint8 kycLevel;
    /// Unix seconds when the attesters read the ME ID.
    uint64 issuedAt;
    /// Unix seconds after which the proof no longer counts (30 days after issuedAt by default).
    uint64 expiresAt;
    /// Single-use value chosen by the requester; the registry rejects any reuse.
    uint256 nonce;
}

/// @notice EIP-712 type strings and struct hashes shared by the registry and its tests.
library MeIdTypes {
    bytes32 internal constant ATTESTATION_TYPEHASH = keccak256(
        "MeIdAttestation(address subject,bytes32 didHash,uint8 kycLevel,uint64 issuedAt,uint64 expiresAt,uint256 nonce)"
    );

    bytes32 internal constant REVOKE_TYPEHASH = keccak256("Revoke(address subject,uint256 nonce)");

    bytes32 internal constant ROTATE_TYPEHASH =
        keccak256("RotateAttester(address oldAttester,address newAttester,uint256 nonce)");

    function hash(MeIdAttestation memory att) internal pure returns (bytes32) {
        return keccak256(
            abi.encode(
                ATTESTATION_TYPEHASH,
                att.subject,
                att.didHash,
                att.kycLevel,
                att.issuedAt,
                att.expiresAt,
                att.nonce
            )
        );
    }

    function hashRevoke(address subject, uint256 nonce) internal pure returns (bytes32) {
        return keccak256(abi.encode(REVOKE_TYPEHASH, subject, nonce));
    }

    function hashRotate(address oldAttester, address newAttester, uint256 nonce)
        internal
        pure
        returns (bytes32)
    {
        return keccak256(abi.encode(ROTATE_TYPEHASH, oldAttester, newAttester, nonce));
    }
}
