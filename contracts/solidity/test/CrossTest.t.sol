// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {MeIdRegistry} from "../src/MeIdRegistry.sol";
import {MeIdAttestation, MeIdTypes} from "../src/MeIdAttestation.sol";

/// @notice SOL-01 done-when: the registry's typed-data hash matches the attester's.
/// @dev test/vectors/attestation.json is written by the attester (services/attester/scripts/gen-vectors.ts)
///      and checked there too, so a change on either side breaks one of the two test suites.
contract CrossTest is Test {
    string internal json;
    MeIdRegistry internal registry;
    MeIdAttestation internal att;

    function setUp() public {
        json = vm.readFile(string.concat(vm.projectRoot(), "/test/vectors/attestation.json"));
        vm.chainId(vm.parseJsonUint(json, ".chainId"));
        address[] memory attesters = vm.parseJsonAddressArray(json, ".attesters");
        address at = vm.parseJsonAddress(json, ".registry");
        deployCodeTo("MeIdRegistry.sol:MeIdRegistry", abi.encode(attesters, uint256(2)), at);
        registry = MeIdRegistry(at);
        att = MeIdAttestation({
            subject: vm.parseJsonAddress(json, ".attestation.subject"),
            didHash: vm.parseJsonBytes32(json, ".attestation.didHash"),
            kycLevel: uint8(vm.parseJsonUint(json, ".attestation.kycLevel")),
            issuedAt: uint64(vm.parseJsonUint(json, ".attestation.issuedAt")),
            expiresAt: uint64(vm.parseJsonUint(json, ".attestation.expiresAt")),
            nonce: uint256(vm.parseJsonBytes32(json, ".attestation.nonce"))
        });
    }

    function test_domainSeparatorMatchesAttester() public view {
        assertEq(registry.domainSeparator(), vm.parseJsonBytes32(json, ".domainSeparator"));
    }

    function test_structHashMatchesAttester() public view {
        assertEq(MeIdTypes.hash(att), vm.parseJsonBytes32(json, ".structHash"));
    }

    function test_digestMatchesAttester() public view {
        assertEq(registry.attestationDigest(att), vm.parseJsonBytes32(json, ".digest"));
    }

    function test_attesterSignaturesAreAccepted() public {
        vm.warp(att.issuedAt + 60);
        bytes[] memory sigs = vm.parseJsonBytesArray(json, ".signatures");
        registry.submit(att, sigs);
        assertEq(registry.levelOf(att.subject), att.kycLevel);
        assertEq(registry.didOf(att.subject), att.didHash);
    }
}
