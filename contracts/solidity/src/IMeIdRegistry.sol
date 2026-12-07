// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MeIdAttestation} from "./MeIdAttestation.sol";

/// @notice Read and write surface of the Shipyard ME ID registry.
interface IMeIdRegistry {
    /// @notice Stored proof for one address.
    struct Record {
        bytes32 didHash;
        uint8 kycLevel;
        uint64 issuedAt;
        uint64 expiresAt;
    }

    event Attested(
        address indexed subject, bytes32 indexed didHash, uint8 kycLevel, uint64 expiresAt, uint256 nonce
    );
    event Revoked(address indexed subject, uint256 nonce);
    event AttesterAdded(address indexed attester);
    event AttesterRotated(address indexed oldAttester, address indexed newAttester, uint256 nonce);

    error TooFewSignatures(uint256 have, uint256 need);
    error UnknownSigner(address signer);
    error InvalidSignature(uint256 index);
    error SignersNotSorted(address previous, address next);
    error Expired(uint64 expiresAt, uint256 nowTs);
    error NotYetValid(uint64 issuedAt, uint256 nowTs);
    error LifetimeTooLong(uint64 issuedAt, uint64 expiresAt);
    error InvalidLevel(uint8 kycLevel);
    error InvalidSubject();
    error NonceUsed(uint256 nonce);
    error IssuedBeforeRevocation(uint64 issuedAt, uint64 revokedAt);
    error NotAttester(address account);
    error AlreadyAttester(address account);
    error BadAttesterSet();

    function submit(MeIdAttestation calldata att, bytes[] calldata sigs) external;
    function revoke(address subject, uint256 nonce, bytes[] calldata sigs) external;
    function rotateAttester(address oldAttester, address newAttester, uint256 nonce, bytes[] calldata sigs)
        external;

    function levelOf(address account) external view returns (uint8);
    function isVerified(address account, uint8 minLevel) external view returns (bool);
    function didOf(address account) external view returns (bytes32);
    function recordOf(address account) external view returns (Record memory);
    function isAttester(address account) external view returns (bool);
    function attesters() external view returns (address[] memory);
    function threshold() external view returns (uint256);
    function nonceUsed(uint256 nonce) external view returns (bool);
    function attestationDigest(MeIdAttestation calldata att) external view returns (bytes32);
}
