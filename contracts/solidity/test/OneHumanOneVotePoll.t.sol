// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {RegistryFixture} from "./utils/RegistryFixture.sol";
import {IMeIdRegistry} from "../src/IMeIdRegistry.sol";
import {MeIdAttestation} from "../src/MeIdAttestation.sol";
import {MeIdGated} from "../src/MeIdGated.sol";
import {OneHumanOneVotePoll} from "../src/templates/OneHumanOneVotePoll.sol";

contract OneHumanOneVotePollTest is RegistryFixture {
    OneHumanOneVotePoll internal poll;
    address internal aliceSecondWallet = makeAddr("alice2");

    function setUp() public override {
        super.setUp();
        poll = _newPoll(1, uint64(block.timestamp + 7 days));
    }

    function _newPoll(uint8 minLevel, uint64 endsAt) internal returns (OneHumanOneVotePoll) {
        string[] memory opts = new string[](3);
        opts[0] = "Rust templates";
        opts[1] = "More Solidity templates";
        opts[2] = "Mainnet support";
        return new OneHumanOneVotePoll(registry, "What should Shipyard build next?", opts, minLevel, endsAt);
    }

    function test_metadata() public view {
        assertEq(poll.question(), "What should Shipyard build next?");
        assertEq(poll.options().length, 3);
        assertEq(poll.minLevel(), 1);
        assertTrue(poll.isOpen());
        assertEq(poll.results().length, 3);
    }

    function test_verifiedPersonVotesOnce() public {
        _verify(alice, ALICE_DID, 1);
        vm.expectEmit(true, true, false, true, address(poll));
        emit OneHumanOneVotePoll.Voted(alice, ALICE_DID, 2);
        vm.prank(alice);
        poll.vote(2);

        assertEq(poll.results()[2], 1);
        (bool voted, uint256 option) = poll.voteOf(alice);
        assertTrue(voted);
        assertEq(option, 2);

        vm.expectRevert(abi.encodeWithSelector(OneHumanOneVotePoll.AlreadyVoted.selector, alice));
        vm.prank(alice);
        poll.vote(1);
    }

    /// SOL-04 done-when: a second wallet with the same DID is blocked.
    function test_secondWalletOfSamePersonIsBlocked() public {
        _verify(alice, ALICE_DID, 1);
        _verify(aliceSecondWallet, ALICE_DID, 1);
        vm.prank(alice);
        poll.vote(0);

        vm.expectRevert(abi.encodeWithSelector(MeIdGated.SeatTaken.selector, ALICE_DID, alice));
        vm.prank(aliceSecondWallet);
        poll.vote(1);
        assertEq(poll.results()[0], 1);
        assertEq(poll.results()[1], 0);
    }

    function test_differentPeopleEachVote() public {
        _verify(alice, ALICE_DID, 1);
        _verify(bob, BOB_DID, 2);
        vm.prank(alice);
        poll.vote(0);
        vm.prank(bob);
        poll.vote(0);
        assertEq(poll.results()[0], 2);
    }

    function test_unverifiedIsBlocked() public {
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NotVerified.selector, alice, 0, 1));
        vm.prank(alice);
        poll.vote(0);
        (bool voted,) = poll.voteOf(alice);
        assertFalse(voted);
    }

    function test_levelIsEnforced() public {
        OneHumanOneVotePoll advanced = _newPoll(2, 0);
        _verify(alice, ALICE_DID, 1);
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.NotVerified.selector, alice, 1, 2));
        vm.prank(alice);
        advanced.vote(0);
    }

    function test_voteWithProofInOneTransaction() public {
        MeIdAttestation memory a = _att(alice, ALICE_DID, 1);
        bytes[] memory s = _sigsAtt(a);
        vm.prank(alice);
        poll.voteWithProof(1, a, s);
        assertEq(poll.results()[1], 1);
        assertTrue(registry.isVerified(alice, 1));

        // the second wallet arrives with its own valid proof and is still blocked
        MeIdAttestation memory b = _att(aliceSecondWallet, ALICE_DID, 1);
        bytes[] memory sb = _sigsAtt(b);
        vm.expectRevert(abi.encodeWithSelector(MeIdGated.SeatTaken.selector, ALICE_DID, alice));
        vm.prank(aliceSecondWallet);
        poll.voteWithProof(1, b, sb);
    }

    function test_badOptionAndClosedPoll() public {
        _verify(alice, ALICE_DID, 1);
        vm.expectRevert(abi.encodeWithSelector(OneHumanOneVotePoll.NoSuchOption.selector, 3));
        vm.prank(alice);
        poll.vote(3);

        uint64 end = poll.endsAt();
        vm.warp(end);
        // proof is still valid (30 days); the poll is not
        assertFalse(poll.isOpen());
        vm.expectRevert(abi.encodeWithSelector(OneHumanOneVotePoll.PollClosed.selector, end));
        vm.prank(alice);
        poll.vote(0);
    }

    function test_openEndedPollNeverCloses() public {
        OneHumanOneVotePoll open = _newPoll(1, 0);
        vm.warp(block.timestamp + 365 days);
        assertTrue(open.isOpen());
    }

    function test_constructorValidates() public {
        string[] memory one = new string[](1);
        vm.expectRevert(OneHumanOneVotePoll.BadPoll.selector);
        new OneHumanOneVotePoll(registry, "q", one, 1, 0);

        string[] memory eleven = new string[](11);
        vm.expectRevert(OneHumanOneVotePoll.BadPoll.selector);
        new OneHumanOneVotePoll(registry, "q", eleven, 1, 0);

        string[] memory two = new string[](2);
        vm.expectRevert(OneHumanOneVotePoll.BadPoll.selector);
        new OneHumanOneVotePoll(registry, "q", two, 0, 0);

        vm.expectRevert(OneHumanOneVotePoll.BadPoll.selector);
        new OneHumanOneVotePoll(registry, "q", two, 1, uint64(block.timestamp));
    }

    function testFuzz_tallyMatchesVotes(uint8 a, uint8 b) public {
        a = uint8(bound(a, 0, 2));
        b = uint8(bound(b, 0, 2));
        _verify(alice, ALICE_DID, 1);
        _verify(bob, BOB_DID, 1);
        vm.prank(alice);
        poll.vote(a);
        vm.prank(bob);
        poll.vote(b);
        uint256[] memory r = poll.results();
        assertEq(r[0] + r[1] + r[2], 2);
        assertEq(r[a] >= 1, true);
        assertEq(r[b] >= 1, true);
    }
}
