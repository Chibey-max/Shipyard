// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {RegistryFixture} from "./utils/RegistryFixture.sol";
import {MeIdAttestation} from "../src/MeIdAttestation.sol";
import {MeIdGated} from "../src/MeIdGated.sol";
import {MeIdMembership} from "../src/templates/MeIdMembership.sol";

contract MeIdMembershipTest is RegistryFixture {
    MeIdMembership internal club;
    address internal aliceSecondWallet = makeAddr("alice2");

    function setUp() public override {
        super.setUp();
        club = new MeIdMembership(registry, 1);
    }

    function test_verifiedPersonJoins() public {
        _verify(alice, ALICE_DID, 2);
        vm.expectEmit(true, true, false, true, address(club));
        emit MeIdMembership.Joined(alice, ALICE_DID, 2);
        vm.prank(alice);
        club.join();

        assertTrue(club.isMember(alice));
        assertTrue(club.isActiveMember(alice));
        assertEq(club.memberCount(), 1);
        MeIdMembership.Member memory m = club.memberOf(alice);
        assertEq(m.didHash, ALICE_DID);
        assertEq(m.level, 2);
        assertEq(m.joinedAt, block.timestamp);
        assertEq(club.seatHolder(ALICE_DID), alice);
    }

    function test_unverifiedIsRefused() public {
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NotVerified.selector, alice, 0, 1));
        vm.prank(alice);
        club.join();
        assertFalse(club.isMember(alice));
    }

    function test_levelIsEnforced() public {
        MeIdMembership advanced = new MeIdMembership(registry, 2);
        _verify(alice, ALICE_DID, 1);
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NotVerified.selector, alice, 1, 2));
        vm.prank(alice);
        advanced.join();
    }

    function test_secondWalletOfSamePersonIsRefused() public {
        _verify(alice, ALICE_DID, 1);
        _verify(aliceSecondWallet, ALICE_DID, 1);
        vm.prank(alice);
        club.join();

        vm.expectRevert(abi.encodeWithSelector(MeIdGated.SeatTaken.selector, ALICE_DID, alice));
        vm.prank(aliceSecondWallet);
        club.join();
        assertEq(club.memberCount(), 1);
    }

    function test_differentPeopleEachJoin() public {
        _verify(alice, ALICE_DID, 1);
        _verify(bob, BOB_DID, 1);
        vm.prank(alice);
        club.join();
        vm.prank(bob);
        club.join();
        assertEq(club.memberCount(), 2);
    }

    function test_joinTwiceReverts() public {
        _verify(alice, ALICE_DID, 1);
        vm.prank(alice);
        club.join();
        vm.expectRevert(abi.encodeWithSelector(MeIdMembership.AlreadyMember.selector, alice));
        vm.prank(alice);
        club.join();
    }

    function test_leaveAndRejoinFromSameWalletOnly() public {
        _verify(alice, ALICE_DID, 1);
        _verify(aliceSecondWallet, ALICE_DID, 1);
        vm.prank(alice);
        club.join();

        vm.expectEmit(true, false, false, false, address(club));
        emit MeIdMembership.Left(alice);
        vm.prank(alice);
        club.leave();
        assertFalse(club.isMember(alice));
        assertEq(club.memberCount(), 0);

        // the seat stays with the first wallet
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.SeatTaken.selector, ALICE_DID, alice));
        vm.prank(aliceSecondWallet);
        club.join();

        vm.prank(alice);
        club.join();
        assertTrue(club.isMember(alice));
        assertEq(club.memberCount(), 1);
    }

    function test_leaveWhenNotMemberReverts() public {
        vm.expectRevert(abi.encodeWithSelector(MeIdMembership.NotMember.selector, bob));
        vm.prank(bob);
        club.leave();
    }

    function test_joinWithProofInOneTransaction() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = _sigsAtt(a);
        vm.prank(alice);
        club.joinWithProof(a, s);
        assertTrue(club.isMember(alice));
        assertTrue(registry.isVerified(alice, 1));

        MeIdAttestation memory b = _att(aliceSecondWallet, ALICE_DID, 1);
        bytes[] memory sb = _sigsAtt(b);
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.SeatTaken.selector, ALICE_DID, alice));
        vm.prank(aliceSecondWallet);
        club.joinWithProof(b, sb);
    }

    function test_expiredProofIsNoLongerActive() public {
        _verify(alice, ALICE_DID, 1);
        vm.prank(alice);
        club.join();
        vm.warp(block.timestamp + 31 days);
        assertTrue(club.isMember(alice));
        assertFalse(club.isActiveMember(alice));
    }

    function test_constructorRefusesLevelZero() public {
        vm.expectRevert(MeIdMembership.BadLevel.selector);
        new MeIdMembership(registry, 0);
    }
}
