// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MeIdGated} from "../MeIdGated.sol";
import {IMeIdRegistry} from "../IMeIdRegistry.sol";
import {MeIdAttestation} from "../MeIdAttestation.sol";

/// @title One-person-one-vote poll (Shipyard template TPL-02)
/// @notice Each verified person votes once, however many wallets they hold: the vote takes the seat of
///         the voter's DID, so a second wallet with the same ME ID is rejected.
contract OneHumanOneVotePoll is MeIdGated {
    string public question;
    string[] private _options;
    uint256[] private _tally;
    uint8 public immutable minLevel;
    uint64 public immutable endsAt;

    /// @dev wallet => option + 1 (0 = has not voted)
    mapping(address => uint256) private _voteOf;

    event Voted(address indexed voter, bytes32 indexed didHash, uint256 option);

    error BadPoll();
    error PollClosed(uint64 endsAt);
    error NoSuchOption(uint256 option);
    error AlreadyVoted(address voter);

    /// @param endsAt_ unix seconds after which voting stops; 0 for no end
    constructor(
        IMeIdRegistry registry_,
        string memory question_,
        string[] memory options_,
        uint8 minLevel_,
        uint64 endsAt_
    ) MeIdGated(registry_) {
        if (options_.length < 2 || options_.length > 10 || minLevel_ == 0) revert BadPoll();
        if (endsAt_ != 0 && endsAt_ <= block.timestamp) revert BadPoll();
        question = question_;
        _options = options_;
        _tally = new uint256[](options_.length);
        minLevel = minLevel_;
        endsAt = endsAt_;
    }

    /// @notice Vote with a wallet already verified in the registry.
    function vote(uint256 option) external onlyMeId(minLevel) {
        _vote(option);
    }

    /// @notice Verify and vote in one transaction, with a fresh 2 of 3 proof from the attesters.
    function voteWithProof(uint256 option, MeIdAttestation calldata att, bytes[] calldata sigs)
        external
        withMeId(att, sigs, minLevel)
    {
        _vote(option);
    }

    function _vote(uint256 option) private {
        if (endsAt != 0 && block.timestamp >= endsAt) revert PollClosed(endsAt);
        if (option >= _options.length) revert NoSuchOption(option);
        if (_voteOf[msg.sender] != 0) revert AlreadyVoted(msg.sender);
        bytes32 did = _callerDid();
        oneHumanOneSeat(did); // reverts with SeatTaken for a second wallet of the same person
        _voteOf[msg.sender] = option + 1;
        _tally[option] += 1;
        emit Voted(msg.sender, did, option);
    }

    function options() external view returns (string[] memory) {
        return _options;
    }

    function results() external view returns (uint256[] memory) {
        return _tally;
    }

    /// @return voted whether `voter` has voted, and for which option
    function voteOf(address voter) external view returns (bool voted, uint256 option) {
        uint256 v = _voteOf[voter];
        return (v != 0, v == 0 ? 0 : v - 1);
    }

    /// @notice True while votes are accepted.
    function isOpen() external view returns (bool) {
        return endsAt == 0 || block.timestamp < endsAt;
    }
}
