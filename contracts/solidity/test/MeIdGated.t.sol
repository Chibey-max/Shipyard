// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {RegistryFixture} from "./utils/RegistryFixture.sol";
import {IMeIdRegistry} from "../src/IMeIdRegistry.sol";
import {MeIdAttestation} from "../src/MeIdAttestation.sol";
import {MeIdGated} from "../src/MeIdGated.sol";

/// @dev Minimal app using every MeIdGated helper.
contract Club is MeIdGated {
    uint256 public entered;
    mapping(address => bool) public isMember;

    constructor(IMeIdRegistry r) MeIdGated(r) {}

    function enter() external onlyMeId(2) {
        entered++;
    }

    function enterWithProof(MeIdAttestation calldata att, bytes[] calldata sigs)
        external
        withMeId(att, sigs, 1)
    {
        entered++;
    }

    function join() external onlyMeId(1) {
        oneHumanOneSeat(_callerDid());
        isMember[msg.sender] = true;
    }

    function joinRoom(bytes32 room) external onlyMeId(1) {
        oneHumanOneSeatIn(room, _callerDid());
    }

    function joinAs(bytes32 didHash) external {
        oneHumanOneSeat(didHash);
    }

    function callerDid() external view returns (bytes32) {
        return _callerDid();
    }
}

contract MeIdGatedTest is RegistryFixture {
    Club internal club;
    address internal aliceSecondWallet = makeAddr("alice2");

    function setUp() public override {
        super.setUp();
        club = new Club(registry);
    }

    function test_registryIsExposed() public view {
        assertEq(address(club.meIdRegistry()), address(registry));
    }

    // ------------------------------------------------------------ onlyMeId

    function test_onlyMeId_allowsVerifiedAtLevel() public {
        _verify(alice, ALICE_DID, 2);
        vm.prank(alice);
        club.enter();
        assertEq(club.entered(), 1);
    }

    function test_onlyMeId_blocksUnverified() public {
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NotVerified.selector, alice, 0, 2));
        vm.prank(alice);
        club.enter();
    }

    function test_onlyMeId_blocksLevelTooLow() public {
        _verify(alice, ALICE_DID, 1);
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NotVerified.selector, alice, 1, 2));
        vm.prank(alice);
        club.enter();
    }

    function test_onlyMeId_blocksExpiredAndRevoked() public {
        MeIdAttestation memory a = _verify(alice, ALICE_DID, 2);
        vm.warp(a.expiresAt);
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NotVerified.selector, alice, 0, 2));
        vm.prank(alice);
        club.enter();

        _verify(bob, BOB_DID, 2);
        registry.revoke(bob, 999, _sigs(registry.revokeDigest(bob, 999), 0, 1));
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NotVerified.selector, bob, 0, 2));
        vm.prank(bob);
        club.enter();
    }

    // ------------------------------------------------------------ withMeId

    function test_withMeId_submitsAndChecksInOneTx() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = _sigsAtt(a);
        vm.prank(alice);
        club.enterWithProof(a, s);
        assertEq(club.entered(), 1);
        assertTrue(registry.isVerified(alice, 1));
    }

    function test_withMeId_skipsSubmitWhenAlreadyVerified() public {
        MeIdAttestation memory a = _verify(alice, ALICE_DID, 1);
        bytes[] memory s = _sigsAtt(a); // nonce already used; must not be resubmitted
        vm.prank(alice);
        club.enterWithProof(a, s);
        assertEq(club.entered(), 1);
    }

    function test_withMeId_rejectsSomeoneElsesProof() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = _sigsAtt(a);
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.SubjectNotSender.selector, alice, bob));
        vm.prank(bob);
        club.enterWithProof(a, s);
    }

    function test_withMeId_bubblesRegistryErrors() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = new bytes[](1);
        s[0] = _sign(keys[0], registry.attestationDigest(a));
        vm.expectRevert(abi.encodeWithSelector(IMeIdRegistry.TooFewSignatures.selector, 1, 2));
        vm.prank(alice);
        club.enterWithProof(a, s);
    }

    // ------------------------------------------------------------ oneHumanOneSeat

    function test_oneHumanOneSeat_blocksSecondWalletOfSameDid() public {
        _verify(alice, ALICE_DID, 1);
        _verify(aliceSecondWallet, ALICE_DID, 1);

        vm.prank(alice);
        club.join();
        assertEq(club.seatHolder(ALICE_DID), alice);

        vm.expectRevert(abi.encodeWithSelector(MeIdGated.SeatTaken.selector, ALICE_DID, alice));
        vm.prank(aliceSecondWallet);
        club.join();
    }

    function test_oneHumanOneSeat_sameWalletIsNoOp() public {
        _verify(alice, ALICE_DID, 1);
        vm.startPrank(alice);
        club.join();
        club.join();
        vm.stopPrank();
        assertEq(club.seatHolder(ALICE_DID), alice);
    }

    function test_oneHumanOneSeat_emits() public {
        _verify(alice, ALICE_DID, 1);
        vm.expectEmit(true, true, true, false, address(club));
        emit MeIdGated.SeatClaimed(bytes32(0), ALICE_DID, alice);
        vm.prank(alice);
        club.join();
    }

    function test_oneHumanOneSeat_differentPeopleBothJoin() public {
        _verify(alice, ALICE_DID, 1);
        _verify(bob, BOB_DID, 1);
        vm.prank(alice);
        club.join();
        vm.prank(bob);
        club.join();
        assertTrue(club.isMember(alice));
        assertTrue(club.isMember(bob));
    }

    function test_oneHumanOneSeatIn_scopesAreSeparate() public {
        _verify(alice, ALICE_DID, 1);
        _verify(aliceSecondWallet, ALICE_DID, 1);
        vm.prank(alice);
        club.joinRoom("room-1");
        vm.prank(aliceSecondWallet);
        club.joinRoom("room-2");
        assertEq(club.seatHolderIn("room-1", ALICE_DID), alice);
        assertEq(club.seatHolderIn("room-2", ALICE_DID), aliceSecondWallet);

        vm.expectRevert(abi.encodeWithSelector(MeIdGated.SeatTaken.selector, ALICE_DID, alice));
        vm.prank(aliceSecondWallet);
        club.joinRoom("room-1");
    }

    function test_oneHumanOneSeat_rejectsSpoofedDid() public {
        _verify(bob, BOB_DID, 1);
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NoMeId.selector, bob));
        vm.prank(bob);
        club.joinAs(ALICE_DID); // not bob's DID

        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NoMeId.selector, alice));
        vm.prank(alice);
        club.joinAs(bytes32(0));
    }

    function test_callerDid_revertsWithoutProof() public {
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NoMeId.selector, alice));
        vm.prank(alice);
        club.callerDid();
    }
}
