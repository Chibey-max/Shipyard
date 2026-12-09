// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MeIdGated} from "../MeIdGated.sol";
import {IMeIdRegistry} from "../IMeIdRegistry.sol";
import {MeIdAttestation} from "../MeIdAttestation.sol";

/// @title ME ID membership (Shipyard template TPL-01)
/// @notice Only verified people join, and each ME ID holds one seat: a second wallet with the same
///         ME ID is refused. Leaving frees the membership but keeps the seat bound to that wallet,
///         so the same person cannot rejoin from another wallet.
contract MeIdMembership is MeIdGated {
    struct Member {
        bytes32 didHash;
        uint8 level;
        uint64 joinedAt;
    }

    /// @notice Lowest ME ID level allowed to join.
    uint8 public immutable minLevel;
    /// @notice Number of current members.
    uint256 public memberCount;

    mapping(address => Member) private _members;

    event Joined(address indexed member, bytes32 indexed didHash, uint8 level);
    event Left(address indexed member);

    error BadLevel();
    error AlreadyMember(address account);
    error NotMember(address account);

    constructor(IMeIdRegistry registry_, uint8 minLevel_) MeIdGated(registry_) {
        if (minLevel_ == 0) revert BadLevel();
        minLevel = minLevel_;
    }

    /// @notice Join with a wallet already verified in the registry.
    function join() external onlyMeId(minLevel) {
        _join();
    }

    /// @notice Verify and join in one transaction, with a fresh 2 of 3 proof from the attesters.
    function joinWithProof(MeIdAttestation calldata att, bytes[] calldata sigs)
        external
        withMeId(att, sigs, minLevel)
    {
        _join();
    }

    /// @notice Give up your membership.
    function leave() external {
        if (_members[msg.sender].joinedAt == 0) revert NotMember(msg.sender);
        delete _members[msg.sender];
        memberCount -= 1;
        emit Left(msg.sender);
    }

    /// @notice True when `account` joined and has not left.
    function isMember(address account) public view returns (bool) {
        return _members[account].joinedAt != 0;
    }

    /// @notice True when `account` is a member and its proof in the registry is still live at
    ///         `minLevel` (not expired, not revoked). Gate member-only features on this.
    function isActiveMember(address account) external view returns (bool) {
        return isMember(account) && meIdRegistry.isVerified(account, minLevel);
    }

    /// @notice The member record for `account`; `joinedAt` is 0 when not a member.
    function memberOf(address account) external view returns (Member memory) {
        return _members[account];
    }

    function _join() private {
        if (isMember(msg.sender)) revert AlreadyMember(msg.sender);
        bytes32 did = _callerDid();
        oneHumanOneSeat(did); // reverts with SeatTaken for a second wallet of the same person
        uint8 level = meIdRegistry.levelOf(msg.sender);
        _members[msg.sender] = Member({didHash: did, level: level, joinedAt: uint64(block.timestamp)});
        memberCount += 1;
        emit Joined(msg.sender, did, level);
    }
}
