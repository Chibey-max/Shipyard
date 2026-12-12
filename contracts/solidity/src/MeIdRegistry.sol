// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {IMeIdRegistry} from "./IMeIdRegistry.sol";
import {MeIdAttestation, MeIdTypes} from "./MeIdAttestation.sol";

/// @title Shipyard MeIdRegistry
/// @notice Stores ME ID proofs signed by a threshold of independent attesters, so Solidity contracts on
///         ME can require a verified human. ME's EVM cannot read the identity module, so attesters read
///         it from ME Hub and sign; this contract accepts a proof only with `threshold` distinct
///         attester signatures, an unexpired lifetime and an unused nonce.
/// @dev Revocation and attester rotation also need `threshold` attester signatures: there is no owner.
contract MeIdRegistry is IMeIdRegistry, EIP712 {
    /// @notice Longest lifetime a proof may claim (PRD: 30 days, then renew on Verify).
    uint64 public constant MAX_LIFETIME = 30 days;
    /// @notice Highest ME ID KYC level on ME Hub (KYC_LEVEL_FIVE).
    uint8 public constant MAX_LEVEL = 5;

    uint256 private immutable _threshold;
    address[] private _attesters;
    mapping(address => bool) private _isAttester;
    mapping(address => Record) private _records;
    mapping(address => uint64) private _revokedAt;
    mapping(uint256 => bool) private _nonceUsed;

    /// @param initialAttesters distinct, non-zero attester addresses (3 for Shipyard)
    /// @param threshold_ signatures needed; must be a strict majority of the set (2 of 3)
    constructor(address[] memory initialAttesters, uint256 threshold_) EIP712("Shipyard MeIdRegistry", "1") {
        uint256 n = initialAttesters.length;
        if (threshold_ == 0 || threshold_ > n || threshold_ * 2 <= n) revert BadAttesterSet();
        for (uint256 i; i < n; ++i) {
            address a = initialAttesters[i];
            if (a == address(0)) revert BadAttesterSet();
            if (_isAttester[a]) revert AlreadyAttester(a);
            _isAttester[a] = true;
            _attesters.push(a);
            emit AttesterAdded(a);
        }
        _threshold = threshold_;
    }

    // ------------------------------------------------------------------ writes

    /// @inheritdoc IMeIdRegistry
    function submit(MeIdAttestation calldata att, bytes[] calldata sigs) external {
        if (att.subject == address(0)) revert InvalidSubject();
        if (att.kycLevel == 0 || att.kycLevel > MAX_LEVEL) revert InvalidLevel(att.kycLevel);
        if (att.issuedAt > block.timestamp) revert NotYetValid(att.issuedAt, block.timestamp);
        if (att.expiresAt <= block.timestamp) revert Expired(att.expiresAt, block.timestamp);
        if (att.expiresAt - att.issuedAt > MAX_LIFETIME) revert LifetimeTooLong(att.issuedAt, att.expiresAt);
        uint64 revokedTs = _revokedAt[att.subject];
        if (att.issuedAt <= revokedTs) revert IssuedBeforeRevocation(att.issuedAt, revokedTs);

        _useNonce(att.nonce);
        _checkSignatures(_hashTypedDataV4(MeIdTypes.hash(att)), sigs);

        _records[att.subject] = Record({
            didHash: att.didHash, kycLevel: att.kycLevel, issuedAt: att.issuedAt, expiresAt: att.expiresAt
        });
        emit Attested(att.subject, att.didHash, att.kycLevel, att.expiresAt, att.nonce);
    }

    /// @inheritdoc IMeIdRegistry
    /// @dev Also blocks any not-yet-submitted proof issued at or before this block.
    function revoke(address subject, uint256 nonce, bytes[] calldata sigs) external {
        _useNonce(nonce);
        _checkSignatures(_hashTypedDataV4(MeIdTypes.hashRevoke(subject, nonce)), sigs);
        delete _records[subject];
        _revokedAt[subject] = uint64(block.timestamp);
        emit Revoked(subject, nonce);
    }

    /// @inheritdoc IMeIdRegistry
    function rotateAttester(address oldAttester, address newAttester, uint256 nonce, bytes[] calldata sigs)
        external
    {
        if (!_isAttester[oldAttester]) revert NotAttester(oldAttester);
        if (newAttester == address(0)) revert BadAttesterSet();
        if (_isAttester[newAttester]) revert AlreadyAttester(newAttester);
        _useNonce(nonce);
        _checkSignatures(_hashTypedDataV4(MeIdTypes.hashRotate(oldAttester, newAttester, nonce)), sigs);

        _isAttester[oldAttester] = false;
        _isAttester[newAttester] = true;
        uint256 n = _attesters.length;
        for (uint256 i; i < n; ++i) {
            if (_attesters[i] == oldAttester) {
                _attesters[i] = newAttester;
                break;
            }
        }
        emit AttesterRotated(oldAttester, newAttester, nonce);
    }

    // ------------------------------------------------------------------ reads

    /// @inheritdoc IMeIdRegistry
    /// @dev 0 when there is no proof, or it expired or was revoked. Expiry is checked on every read.
    function levelOf(address account) public view returns (uint8) {
        Record storage r = _records[account];
        if (r.expiresAt <= block.timestamp) return 0;
        return r.kycLevel;
    }

    /// @inheritdoc IMeIdRegistry
    /// @dev A minLevel of 0 still needs a live proof: unverified accounts are never "verified".
    function isVerified(address account, uint8 minLevel) external view returns (bool) {
        uint8 level = levelOf(account);
        return level != 0 && level >= minLevel;
    }

    /// @inheritdoc IMeIdRegistry
    /// @dev bytes32(0) when there is no live proof.
    function didOf(address account) external view returns (bytes32) {
        Record storage r = _records[account];
        if (r.expiresAt <= block.timestamp) return bytes32(0);
        return r.didHash;
    }

    /// @inheritdoc IMeIdRegistry
    /// @dev Raw stored record, including an expired one. Use levelOf or isVerified for checks.
    function recordOf(address account) external view returns (Record memory) {
        return _records[account];
    }

    function revokedAt(address account) external view returns (uint64) {
        return _revokedAt[account];
    }

    function isAttester(address account) external view returns (bool) {
        return _isAttester[account];
    }

    function attesters() external view returns (address[] memory) {
        return _attesters;
    }

    function threshold() external view returns (uint256) {
        return _threshold;
    }

    function nonceUsed(uint256 nonce) external view returns (bool) {
        return _nonceUsed[nonce];
    }

    /// @inheritdoc IMeIdRegistry
    function attestationDigest(MeIdAttestation calldata att) external view returns (bytes32) {
        return _hashTypedDataV4(MeIdTypes.hash(att));
    }

    function revokeDigest(address subject, uint256 nonce) external view returns (bytes32) {
        return _hashTypedDataV4(MeIdTypes.hashRevoke(subject, nonce));
    }

    function rotateDigest(address oldAttester, address newAttester, uint256 nonce)
        external
        view
        returns (bytes32)
    {
        return _hashTypedDataV4(MeIdTypes.hashRotate(oldAttester, newAttester, nonce));
    }

    /// @notice The EIP-712 domain separator for this chain and this registry address.
    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    // ------------------------------------------------------------------ internal

    function _useNonce(uint256 nonce) private {
        if (_nonceUsed[nonce]) revert NonceUsed(nonce);
        _nonceUsed[nonce] = true;
    }

    /// @dev Signatures must come from distinct attesters in strictly ascending address order, which
    ///      rules out duplicates without extra storage. OpenZeppelin ECDSA rejects malleable signatures.
    function _checkSignatures(bytes32 digest, bytes[] calldata sigs) private view {
        uint256 n = sigs.length;
        if (n < _threshold) revert TooFewSignatures(n, _threshold);
        address previous;
        for (uint256 i; i < n; ++i) {
            (address signer, ECDSA.RecoverError err,) = ECDSA.tryRecover(digest, sigs[i]);
            if (err != ECDSA.RecoverError.NoError) revert InvalidSignature(i);
            if (!_isAttester[signer]) revert UnknownSigner(signer);
            if (signer <= previous) revert SignersNotSorted(previous, signer);
            previous = signer;
        }
    }
}
