// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {MeIdRegistry} from "../../src/MeIdRegistry.sol";
import {MeIdAttestation} from "../../src/MeIdAttestation.sol";

/// @dev Deploys a 2-of-3 registry with known attester keys and signs proofs for tests.
abstract contract RegistryFixture is Test {
    MeIdRegistry internal registry;

    uint256[3] internal keys;
    address[3] internal signers; // sorted ascending by address

    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    bytes32 internal constant ALICE_DID = keccak256("did:me:alice");
    bytes32 internal constant BOB_DID = keccak256("did:me:bob");

    uint256 internal nextNonce = 1;

    function setUp() public virtual {
        vm.warp(1_765_000_000); // Dec 2025, so issuedAt arithmetic never underflows
        uint256[3] memory k = [uint256(0xA11CE), uint256(0xB0B), uint256(0xC0FFEE)];
        // sort keys by address so sigs can be passed in ascending signer order
        for (uint256 i; i < 3; ++i) {
            for (uint256 j = i + 1; j < 3; ++j) {
                if (vm.addr(k[j]) < vm.addr(k[i])) (k[i], k[j]) = (k[j], k[i]);
            }
        }
        address[] memory set = new address[](3);
        for (uint256 i; i < 3; ++i) {
            keys[i] = k[i];
            signers[i] = vm.addr(k[i]);
            set[i] = signers[i];
        }
        registry = new MeIdRegistry(set, 2);
    }

    function _att(address subject, bytes32 did, uint8 level) internal returns (MeIdAttestation memory a) {
        a = MeIdAttestation({
            subject: subject,
            didHash: did,
            kycLevel: level,
            issuedAt: uint64(block.timestamp),
            expiresAt: uint64(block.timestamp + 30 days),
            nonce: nextNonce++
        });
    }

    function _sign(uint256 key, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        return abi.encodePacked(r, s, v);
    }

    /// signs with the attesters at the given indexes, in the order given
    function _sigs(bytes32 digest, uint256 i, uint256 j) internal view returns (bytes[] memory s) {
        s = new bytes[](2);
        s[0] = _sign(keys[i], digest);
        s[1] = _sign(keys[j], digest);
    }

    function _sigsAtt(MeIdAttestation memory a) internal view returns (bytes[] memory) {
        return _sigs(registry.attestationDigest(a), 0, 1);
    }

    function _verify(address subject, bytes32 did, uint8 level) internal returns (MeIdAttestation memory a) {
        a = _att(subject, did, level);
        registry.submit(a, _sigsAtt(a));
    }
}
