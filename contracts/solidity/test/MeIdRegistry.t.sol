// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {RegistryFixture} from "./utils/RegistryFixture.sol";
import {MeIdRegistry} from "../src/MeIdRegistry.sol";
import {IMeIdRegistry} from "../src/IMeIdRegistry.sol";
import {MeIdAttestation, MeIdTypes} from "../src/MeIdAttestation.sol";

contract MeIdRegistryTest is RegistryFixture {
    uint256 internal constant SECP256K1_N =
        0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141;

    // ------------------------------------------------------------ constructor

    function test_constructor_setsAttestersAndThreshold() public view {
        address[] memory set = registry.attesters();
        assertEq(set.length, 3);
        for (uint256 i; i < 3; ++i) {
            assertEq(set[i], signers[i]);
            assertTrue(registry.isAttester(signers[i]));
        }
        assertEq(registry.threshold(), 2);
        assertFalse(registry.isAttester(alice));
    }

    function test_constructor_rejectsBadSets() public {
        address[] memory set = new address[](3);
        set[0] = signers[0];
        set[1] = signers[1];
        set[2] = signers[2];

        vm.expectRevert(IMeIdRegistry.BadAttesterSet.selector);
        new MeIdRegistry(set, 0);
        vm.expectRevert(IMeIdRegistry.BadAttesterSet.selector);
        new MeIdRegistry(set, 4);
        vm.expectRevert(IMeIdRegistry.BadAttesterSet.selector);
        new MeIdRegistry(set, 1); // not a majority

        set[2] = address(0);
        vm.expectRevert(IMeIdRegistry.BadAttesterSet.selector);
        new MeIdRegistry(set, 2);

        set[2] = signers[0];
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.AlreadyAttester.selector, signers[0]));
        new MeIdRegistry(set, 2);
    }

    function test_constructor_emitsAttesterAdded() public {
        address[] memory set = new address[](1);
        set[0] = alice;
        vm.expectEmit(true, false, false, false);
        emit IMeIdRegistry.AttesterAdded(alice);
        new MeIdRegistry(set, 1);
    }

    // ------------------------------------------------------------ EIP-712

    function test_digest_matchesManualEip712() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 2);
        bytes32 domain = keccak256(
            abi.encode(
                keccak256(
                    "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
                ),
                keccak256("Shipyard MeIdRegistry"),
                keccak256("1"),
                block.chainid,
                address(registry)
            )
        );
        assertEq(registry.domainSeparator(), domain);
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256(
                    "MeIdAttestation(address subject,bytes32 didHash,uint8 kycLevel,uint64 issuedAt,uint64 expiresAt,uint256 nonce)"
                ),
                a.subject,
                a.didHash,
                a.kycLevel,
                a.issuedAt,
                a.expiresAt,
                a.nonce
            )
        );
        assertEq(registry.attestationDigest(a), keccak256(abi.encodePacked("\x19\x01", domain, structHash)));
        assertEq(
            registry.revokeDigest(alice, 7),
            keccak256(abi.encodePacked("\x19\x01", domain, MeIdTypes.hashRevoke(alice, 7)))
        );
        assertEq(
            registry.rotateDigest(alice, bob, 7),
            keccak256(abi.encodePacked("\x19\x01", domain, MeIdTypes.hashRotate(alice, bob, 7)))
        );
    }

    // ------------------------------------------------------------ submit

    function test_submit_storesRecordAndEmits() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 2);
        bytes[] memory sigs = _sigsAtt(a);
        vm.expectEmit(true, true, false, true, address(registry));
        emit IMeIdRegistry.Attested(alice, ALICE_DID, 2, a.expiresAt, a.nonce);
        vm.prank(bob); // anyone (the relayer) may submit
        registry.submit(a, sigs);

        assertEq(registry.levelOf(alice), 2);
        assertEq(registry.didOf(alice), ALICE_DID);
        assertTrue(registry.isVerified(alice, 1));
        assertTrue(registry.isVerified(alice, 2));
        assertFalse(registry.isVerified(alice, 3));
        assertTrue(registry.nonceUsed(a.nonce));
        IMeIdRegistry.Record memory r = registry.recordOf(alice);
        assertEq(r.didHash, ALICE_DID);
        assertEq(r.kycLevel, 2);
        assertEq(r.issuedAt, a.issuedAt);
        assertEq(r.expiresAt, a.expiresAt);
    }

    function test_submit_anyTwoOfThree() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        registry.submit(a, _sigs(registry.attestationDigest(a), 1, 2));
        MeIdAttestation memory b = _att(bob, BOB_DID, 1);
        registry.submit(b, _sigs(registry.attestationDigest(b), 0, 2));
        assertTrue(registry.isVerified(alice, 1));
        assertTrue(registry.isVerified(bob, 1));
    }

    function test_submit_allThreeSigners() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes32 d = registry.attestationDigest(a);
        bytes[] memory s = new bytes[](3);
        for (uint256 i; i < 3; ++i) {
            s[i] = _sign(keys[i], d);
        }
        registry.submit(a, s);
        assertEq(registry.levelOf(alice), 1);
    }

    function test_submit_newerProofReplacesOlder() public {
        _verify(alice, ALICE_DID, 1);
        vm.warp(block.timestamp + 1 days);
        _verify(alice, ALICE_DID, 2);
        assertEq(registry.levelOf(alice), 2);
    }

    function test_submit_revertsOnTooFewSignatures() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = new bytes[](1);
        s[0] = _sign(keys[0], registry.attestationDigest(a));
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.TooFewSignatures.selector, 1, 2));
        registry.submit(a, s);

        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.TooFewSignatures.selector, 0, 2));
        registry.submit(a, new bytes[](0));
    }

    function test_submit_revertsOnDuplicateSigner() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = _sigs(registry.attestationDigest(a), 0, 0);
        vm.expectRevert(
            abi.encodeWithSelector(IMeIdRegistry.SignersNotSorted.selector, signers[0], signers[0])
        );
        registry.submit(a, s);
    }

    function test_submit_revertsOnUnsortedSigners() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = _sigs(registry.attestationDigest(a), 1, 0);
        vm.expectRevert(
            abi.encodeWithSelector(IMeIdRegistry.SignersNotSorted.selector, signers[1], signers[0])
        );
        registry.submit(a, s);
    }

    function test_submit_revertsOnUnknownSigner() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes32 d = registry.attestationDigest(a);
        uint256 stranger = 0xBAD;
        bytes[] memory s = new bytes[](2);
        s[0] = _sign(keys[0], d);
        s[1] = _sign(stranger, d);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.UnknownSigner.selector, vm.addr(stranger)));
        registry.submit(a, s);
    }

    function test_submit_revertsOnWrongChainId() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        uint256 realChain = block.chainid;
        vm.chainId(1); // attesters signed for another chain
        bytes[] memory s = _sigsAtt(a);
        vm.chainId(realChain);
        vm.expectPartialRevert(IMeIdRegistry.UnknownSigner.selector);
        registry.submit(a, s);
    }

    function test_submit_revertsOnOtherRegistryDomain() public {
        address[] memory set = registry.attesters();
        MeIdRegistry other = new MeIdRegistry(set, 2);
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = _sigs(other.attestationDigest(a), 0, 1);
        vm.expectPartialRevert(IMeIdRegistry.UnknownSigner.selector);
        registry.submit(a, s);
    }

    function test_submit_revertsOnTamperedField() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = _sigsAtt(a);
        a.kycLevel = 2; // claims a higher level than signed
        vm.expectPartialRevert(IMeIdRegistry.UnknownSigner.selector);
        registry.submit(a, s);
    }

    function test_submit_revertsOnMalformedSignature() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = _sigsAtt(a);
        s[1] = hex"1234";
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.InvalidSignature.selector, 1));
        registry.submit(a, s);
    }

    function test_submit_revertsOnMalleableSignature() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes32 d = registry.attestationDigest(a);
        (uint8 v, bytes32 r, bytes32 sHigh) = vm.sign(keys[0], d);
        sHigh = bytes32(SECP256K1_N - uint256(sHigh));
        v = v == 27 ? 28 : 27;
        bytes[] memory s = new bytes[](2);
        s[0] = abi.encodePacked(r, sHigh, v);
        s[1] = _sign(keys[1], d);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.InvalidSignature.selector, 0));
        registry.submit(a, s);
    }

    function test_submit_revertsOnReplay() public {
        MeIdAttestation memory a = _verify(alice, ALICE_DID, 1);
        bytes[] memory s = _sigsAtt(a);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.NonceUsed.selector, a.nonce));
        registry.submit(a, s);
    }

    function test_submit_revertsOnNonceReusedForOtherSubject() public {
        MeIdAttestation memory a = _verify(alice, ALICE_DID, 1);
        MeIdAttestation memory b = _att(bob, BOB_DID, 1);
        b.nonce = a.nonce;
        bytes[] memory s = _sigsAtt(b);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.NonceUsed.selector, a.nonce));
        registry.submit(b, s);
    }

    function test_submit_revertsWhenExpired() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = _sigsAtt(a);
        vm.warp(a.expiresAt);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.Expired.selector, a.expiresAt, a.expiresAt));
        registry.submit(a, s);
    }

    function test_submit_revertsWhenIssuedInFuture() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        a.issuedAt = uint64(block.timestamp + 1);
        bytes[] memory s = _sigsAtt(a);
        vm.expectRevert(
            abi.encodeWithSelector(IMeIdRegistry.NotYetValid.selector, a.issuedAt, block.timestamp)
        );
        registry.submit(a, s);
    }

    function test_submit_revertsWhenLifetimeTooLong() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        a.expiresAt = a.issuedAt + 30 days + 1;
        bytes[] memory s = _sigsAtt(a);
        vm.expectRevert(
            abi.encodeWithSelector(IMeIdRegistry.LifetimeTooLong.selector, a.issuedAt, a.expiresAt)
        );
        registry.submit(a, s);
    }

    function test_submit_revertsOnInvalidLevel() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 0);
        bytes[] memory s = _sigsAtt(a);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.InvalidLevel.selector, 0));
        registry.submit(a, s);

        a.kycLevel = 6;
        s = _sigsAtt(a);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.InvalidLevel.selector, 6));
        registry.submit(a, s);
    }

    function test_submit_revertsOnZeroSubject() public {
        MeIdAttestation memory a = _att(address(0), ALICE_DID, 1);
        bytes[] memory s = _sigsAtt(a);
        vm.expectRevert(IMeIdRegistry.InvalidSubject.selector);
        registry.submit(a, s);
    }

    // ------------------------------------------------------------ expiry on read

    function test_reads_expireWithoutAnyTransaction() public {
        MeIdAttestation memory a = _verify(alice, ALICE_DID, 2);
        vm.warp(a.expiresAt - 1);
        assertTrue(registry.isVerified(alice, 2));
        vm.warp(a.expiresAt);
        assertEq(registry.levelOf(alice), 0);
        assertEq(registry.didOf(alice), bytes32(0));
        assertFalse(registry.isVerified(alice, 1));
        assertEq(registry.recordOf(alice).kycLevel, 2); // raw record kept
    }

    function test_isVerified_minLevelZeroStillNeedsProof() public {
        assertFalse(registry.isVerified(alice, 0));
        _verify(alice, ALICE_DID, 1);
        assertTrue(registry.isVerified(alice, 0));
    }

    // ------------------------------------------------------------ revoke

    function test_revoke_clearsProof() public {
        _verify(alice, ALICE_DID, 2);
        uint256 nonce = 1000;
        bytes[] memory s = _sigs(registry.revokeDigest(alice, nonce), 0, 2);
        vm.expectEmit(true, false, false, true, address(registry));
        emit IMeIdRegistry.Revoked(alice, nonce);
        registry.revoke(alice, nonce, s);

        assertFalse(registry.isVerified(alice, 1));
        assertEq(registry.levelOf(alice), 0);
        assertEq(registry.didOf(alice), bytes32(0));
        assertEq(registry.revokedAt(alice), block.timestamp);
        assertTrue(registry.nonceUsed(nonce));
    }

    function test_revoke_blocksProofsIssuedBefore() public {
        MeIdAttestation memory old = _att(alice, ALICE_DID, 2);
        bytes[] memory oldSigs = _sigsAtt(old);
        registry.revoke(alice, 1000, _sigs(registry.revokeDigest(alice, 1000), 0, 1));

        vm.expectRevert(
            abi.encodeWithSelector(
                IMeIdRegistry.IssuedBeforeRevocation.selector, old.issuedAt, uint64(block.timestamp)
            )
        );
        registry.submit(old, oldSigs);

        // a fresh proof read after the revocation is accepted
        vm.warp(block.timestamp + 1);
        _verify(alice, ALICE_DID, 1);
        assertTrue(registry.isVerified(alice, 1));
    }

    function test_revoke_needsThreshold() public {
        _verify(alice, ALICE_DID, 2);
        bytes[] memory s = new bytes[](1);
        s[0] = _sign(keys[0], registry.revokeDigest(alice, 1000));
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.TooFewSignatures.selector, 1, 2));
        registry.revoke(alice, 1000, s);
    }

    function test_revoke_rejectsReplayAndUnknownSigner() public {
        bytes[] memory s = _sigs(registry.revokeDigest(alice, 1000), 0, 1);
        registry.revoke(alice, 1000, s);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.NonceUsed.selector, 1000));
        registry.revoke(alice, 1000, s);

        // a signature over a different subject recovers to a stranger
        bytes[] memory forBob = _sigs(registry.revokeDigest(bob, 1001), 0, 1);
        vm.expectPartialRevert(IMeIdRegistry.UnknownSigner.selector);
        registry.revoke(alice, 1001, forBob);
    }

    // ------------------------------------------------------------ rotation

    function test_rotate_replacesAttester() public {
        uint256 newKey = 0xD00D;
        address newAttester = vm.addr(newKey);
        address old = signers[2];
        bytes[] memory s = _sigs(registry.rotateDigest(old, newAttester, 5), 0, 1);
        vm.expectEmit(true, true, false, true, address(registry));
        emit IMeIdRegistry.AttesterRotated(old, newAttester, 5);
        registry.rotateAttester(old, newAttester, 5, s);

        assertFalse(registry.isAttester(old));
        assertTrue(registry.isAttester(newAttester));
        address[] memory set = registry.attesters();
        assertEq(set[2], newAttester);
        assertEq(set.length, 3);

        // the old key no longer counts
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes32 d = registry.attestationDigest(a);
        bytes[] memory withOld = new bytes[](2);
        withOld[0] = _sign(keys[0], d);
        withOld[1] = _sign(keys[2], d);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.UnknownSigner.selector, old));
        registry.submit(a, withOld);

        // the new key does
        (uint256 k1, uint256 k2) = signers[0] < newAttester ? (keys[0], newKey) : (newKey, keys[0]);
        bytes[] memory withNew = new bytes[](2);
        withNew[0] = _sign(k1, d);
        withNew[1] = _sign(k2, d);
        registry.submit(a, withNew);
        assertTrue(registry.isVerified(alice, 1));
    }

    function test_rotate_rotatesFirstSlot() public {
        address newAttester = makeAddr("new");
        registry.rotateAttester(
            signers[0], newAttester, 6, _sigs(registry.rotateDigest(signers[0], newAttester, 6), 1, 2)
        );
        assertEq(registry.attesters()[0], newAttester);
    }

    function test_rotate_needsThreshold() public {
        address newAttester = makeAddr("new");
        bytes[] memory s = new bytes[](1);
        s[0] = _sign(keys[0], registry.rotateDigest(signers[2], newAttester, 5));
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.TooFewSignatures.selector, 1, 2));
        registry.rotateAttester(signers[2], newAttester, 5, s);
    }

    function test_rotate_rejectsBadInputs() public {
        bytes[] memory none = new bytes[](0);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.NotAttester.selector, alice));
        registry.rotateAttester(alice, bob, 5, none);

        vm.expectRevert(IMeIdRegistry.BadAttesterSet.selector);
        registry.rotateAttester(signers[0], address(0), 5, none);

        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.AlreadyAttester.selector, signers[1]));
        registry.rotateAttester(signers[0], signers[1], 5, none);

        address newAttester = makeAddr("new");
        bytes[] memory s = _sigs(registry.rotateDigest(signers[2], newAttester, 5), 0, 1);
        registry.rotateAttester(signers[2], newAttester, 5, s);
        address another = makeAddr("another");
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.NonceUsed.selector, 5));
        registry.rotateAttester(newAttester, another, 5, s);
    }

    // ------------------------------------------------------------ fuzz

    function testFuzz_levelRoundTrip(uint8 level) public {
        level = uint8(bound(level, 1, 5));
        _verify(alice, ALICE_DID, level);
        assertEq(registry.levelOf(alice), level);
        for (uint8 m = 0; m <= 5; ++m) {
            assertEq(registry.isVerified(alice, m), level >= m);
        }
    }

    function testFuzz_invalidLevelsRejected(uint8 level) public {
        vm.assume(level == 0 || level > 5);
        MeIdAttestation memory a = _att(alice, ALICE_DID, level);
        bytes[] memory s = _sigsAtt(a);
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.InvalidLevel.selector, level));
        registry.submit(a, s);
    }

    function testFuzz_expiry(uint64 lifetime, uint64 elapsed) public {
        lifetime = uint64(bound(lifetime, 1, 30 days));
        elapsed = uint64(bound(elapsed, 0, 60 days));
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        a.expiresAt = a.issuedAt + lifetime;
        registry.submit(a, _sigsAtt(a));
        vm.warp(block.timestamp + elapsed);
        assertEq(registry.isVerified(alice, 1), elapsed < lifetime);
    }
}
