// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IMeIdRegistry} from "./IMeIdRegistry.sol";
import {MeIdAttestation} from "./MeIdAttestation.sol";

/// @title MeIdGated
/// @notice Inherit to gate functions on ME ID through a Shipyard MeIdRegistry.
///
///     contract Poll is MeIdGated {
///         constructor(IMeIdRegistry r) MeIdGated(r) {}
///         function vote(uint8 option) external onlyMeId(1) { ... }
///     }
abstract contract MeIdGated {
    /// @notice The registry this contract trusts.
    IMeIdRegistry public immutable meIdRegistry;

    /// @dev seat scope => DID hash => wallet holding the seat
    mapping(bytes32 => mapping(bytes32 => address)) private _seats;

    event SeatClaimed(bytes32 indexed scope, bytes32 indexed didHash, address indexed holder);

    error NotVerified(address account, uint8 have, uint8 need);
    error SubjectNotSender(address subject, address sender);
    error NoMeId(address account);
    error SeatTaken(bytes32 didHash, address holder);

    constructor(IMeIdRegistry registry_) {
        meIdRegistry = registry_;
    }

    /// @notice Only callers with a live proof at `minLevel` or higher already in the registry.
    modifier onlyMeId(uint8 minLevel) {
        _requireMeId(msg.sender, minLevel);
        _;
    }

    /// @notice Submits the caller's proof to the registry if needed, then checks it, in one transaction.
    /// @dev The proof must be for msg.sender. If the caller is already verified at `minLevel` the proof is
    ///      not submitted, so a used nonce in `att` does not block them.
    modifier withMeId(MeIdAttestation calldata att, bytes[] calldata sigs, uint8 minLevel) {
        if (att.subject != msg.sender) revert SubjectNotSender(att.subject, msg.sender);
        if (!meIdRegistry.isVerified(msg.sender, minLevel)) meIdRegistry.submit(att, sigs);
        _requireMeId(msg.sender, minLevel);
        _;
    }

    /// @notice Claims the one seat for `didHash` for msg.sender. A second wallet of the same person
    ///         (same DID) reverts with SeatTaken. Calling again from the holder is a no-op.
    /// @dev `didHash` must be the caller's live DID hash in the registry.
    function oneHumanOneSeat(bytes32 didHash) internal {
        _claimSeat(bytes32(0), didHash);
    }

    /// @notice Same as oneHumanOneSeat, with separate seats per `scope` (for example one per poll).
    function oneHumanOneSeatIn(bytes32 scope, bytes32 didHash) internal {
        _claimSeat(scope, didHash);
    }

    /// @notice The caller's live DID hash; reverts with NoMeId when there is none.
    function _callerDid() internal view returns (bytes32 didHash) {
        didHash = meIdRegistry.didOf(msg.sender);
        if (didHash == bytes32(0)) revert NoMeId(msg.sender);
    }

    /// @notice Wallet holding the seat for `didHash` in the default scope, or address(0).
    function seatHolder(bytes32 didHash) public view returns (address) {
        return _seats[bytes32(0)][didHash];
    }

    /// @notice Wallet holding the seat for `didHash` in `scope`, or address(0).
    function seatHolderIn(bytes32 scope, bytes32 didHash) public view returns (address) {
        return _seats[scope][didHash];
    }

    function _requireMeId(address account, uint8 minLevel) private view {
        if (!meIdRegistry.isVerified(account, minLevel)) {
            revert NotVerified(account, meIdRegistry.levelOf(account), minLevel);
        }
    }

    function _claimSeat(bytes32 scope, bytes32 didHash) private {
        if (didHash == bytes32(0) || meIdRegistry.didOf(msg.sender) != didHash) revert NoMeId(msg.sender);
        address holder = _seats[scope][didHash];
        if (holder == msg.sender) return;
        if (holder != address(0)) revert SeatTaken(didHash, holder);
        _seats[scope][didHash] = msg.sender;
        emit SeatClaimed(scope, didHash, msg.sender);
    }
}
