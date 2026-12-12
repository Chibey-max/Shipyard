# Doctor casebook

Common errors developers hit on ME Network, with the cause and the fix on ME testnet. Doctor's
knowledge index reads this file next to ME's own repositories and the upstream code ME runs
(Cosmos SDK 0.47 fork, wasmd 0.43 with wasmvm 1.4, ME's Ethermint fork on go-ethereum 1.10.26,
OpenZeppelin Contracts). Each entry names the upstream file that raises the error, so an answer can
cite the code as well as this page. ME-specific facts come from `docs/findings.md` and were checked
on testnet.

ME testnet facts used below: chain ID `mechain_400-1`, EVM chain ID 400 (hex 0x190), coin MEC with
8 decimals (1 MEC = 100000000 umec, EVM balances show umec times 10^10), REST
https://beta-hub-1317.explorer-testnet.me, RPC https://beta-hub-26657.explorer-testnet.me, EVM
JSON-RPC https://beta-hub-8545.explorer-testnet.me, explorer https://www.explorer-testnet.me,
faucet https://www.mec.me/en-US/faucet. ME Hub's CLI binary is `med`. Blocks come about every 5
seconds.

## account sequence mismatch, expected N, got M: incorrect account sequence

Seen as: `account sequence mismatch, expected 12, got 11: incorrect account sequence`, code 32
(codespace sdk). Raised by `x/auth/ante/sigverify.go` in the Cosmos SDK (`ErrWrongSequence`).

Cause: the transaction was signed with a sequence number that is not the account's current one.
Usually two transactions were sent from the same account at once, a script reused a cached
sequence, or an earlier transaction landed after the signer read the sequence.

Fix:
- Read the current sequence: `GET https://beta-hub-1317.explorer-testnet.me/cosmos/auth/v1beta1/accounts/<me1 address>`
  (or `med query auth account <me1 address> --node https://beta-hub-26657.explorer-testnet.me`).
- Re-sign with that sequence. CosmJS `SigningCosmWasmClient` reads it for you on each call; do not
  cache it between transactions.
- Send transactions from one account one after another: wait for each to be included (about 5
  seconds) before signing the next, or use one account per worker.

## signature verification failed; please verify account number, sequence and chain-id

Seen as: `signature verification failed; please verify account number (N), sequence (M) and chain-id (mechain_400-1): unauthorized`,
code 4 (codespace sdk). Raised by `x/auth/ante/sigverify.go`.

Cause: the signature does not match what the chain expected. On ME the usual reasons are a wrong
chain ID (it must be `mechain_400-1`), a wrong account number or sequence, or an ME Pass /
MetaMask key (eth_secp256k1) signed with CosmJS's default secp256k1 signer, which derives a
different address and signature (findings section 9).

Fix:
- Sign with chain ID `mechain_400-1`.
- For keys from ME Pass or MetaMask, use an Ethermint signer: public key type
  `/ethermint.crypto.v1.ethsecp256k1.PubKey`, signature over keccak256 of the sign doc. Shipyard's
  SDK does this.
- Re-read account number and sequence from `/cosmos/auth/v1beta1/accounts/<address>` before signing.

## insufficient fee: fee must greater than or equal 10000umec

Seen as: `fee must greater than or equal 10000umec: got 7644umec: insufficient fee`, or
`insufficient fees; got: ... required: ...`, code 13 (codespace sdk). Fee checks live in
`x/auth/ante/fee.go` and `x/auth/ante/validator_tx_fee.go`.

Cause: every Cosmos transaction on ME must pay at least 10,000 umec, whatever its gas, and at least
0.02 umec per gas. CosmJS's `"auto"` fee (gas x 1.4 x 0.02umec) falls under the floor for small
transactions.

Fix:
- Pay `max(gasLimit x 0.02, 10000)` umec. In CosmJS pass an explicit `StdFee`, for example
  `{ amount: [{ denom: "umec", amount: "10000" }], gas: "500000" }` raised to cover gas x 0.02.
- With `med`: `--gas-prices 0.02umec`, or `--fees 10000umec` when gas x 0.02 comes to less (the CLI takes one of the two, not both).

## out of gas in location: ... gasWanted: N, gasUsed: M: out of gas

Seen as: `out of gas in location: wasm contract; gasWanted: 200000, gasUsed: 200345: out of gas`,
code 11 (codespace sdk).

Cause: the gas limit was lower than the transaction needed. Wasm uploads, instantiations and
execute messages that write a lot of state use more than a default 200,000.

Fix:
- Simulate first and multiply: CosmJS `"auto"` gas with a multiplier of 1.4 or more, or
  `--gas auto --gas-adjustment 1.4` with `med`.
- Wasm uploads need millions of gas: simulate them and add the multiplier rather than guessing.
- Remember the fee must still be at least 10,000 umec (see insufficient fee).

## insufficient funds: spendable balance is smaller than

Seen as: `spendable balance 0umec is smaller than 10000umec: insufficient funds`, code 5
(codespace sdk). Raised by `x/bank/keeper/send.go`.

Cause: the account does not hold enough MEC for the amount plus the fee. Remember MEC has 8
decimals: 1 MEC is 100000000 umec, not 10^18.

Fix:
- Check the balance: `GET https://beta-hub-1317.explorer-testnet.me/cosmos/bank/v1beta1/balances/<me1 address>` on the REST endpoint.
- Claim testnet MEC at https://www.mec.me/en-US/faucet (one claim per address per 24 hours).
- Convert amounts with 8 decimals (1 MEC = 100000000 umec).

## account does not exist on chain / account not found

Seen as CosmJS `Account does not exist on chain. Send some tokens there before trying to query sequence.`,
or `account me1... not found: key not found` / `unknown address`.

Cause: a new address has no on-chain account until it first receives tokens, so there is no
account number or sequence to sign with.

Fix:
- Send testnet MEC to the address first: https://www.mec.me/en-US/faucet.
- Then retry. Check with `GET https://beta-hub-1317.explorer-testnet.me/cosmos/auth/v1beta1/accounts/<me1 address>`.

## tx already exists in cache / mempool is full

Seen as: `tx already exists in cache`, code 19, or `mempool is full`, code 20 (codespace sdk).

Cause: code 19 means the exact same signed bytes were broadcast twice (a retry of a transaction
that was already accepted). Code 20 means the node's mempool is full for now.

Fix:
- For code 19, do not resend: look the transaction up by hash at
  `GET https://beta-hub-1317.explorer-testnet.me/cosmos/tx/v1beta1/txs/<hash>` or on the explorer; it is probably already in a block.
- For code 20, wait a few blocks and send again with the next sequence.

## Transaction was submitted but was not yet found on the chain

Seen as CosmJS `TimeoutError: Transaction with ID <hash> was submitted but was not yet found on the chain. You might want to check later.`

Cause: the transaction was accepted into the mempool but the client stopped waiting before it was
included. ME testnet gateways can be slow; a block takes about 5 seconds and reads can take over
10 seconds.

Fix:
- Look the hash up before resending: `GET https://beta-hub-1317.explorer-testnet.me/cosmos/tx/v1beta1/txs/<hash>`
  or the explorer at https://www.explorer-testnet.me.
- Raise the client's broadcast timeout (CosmJS `broadcastTimeoutMs`, for example 60000).
- Only resend if the hash is still unknown after a minute, and re-read the sequence first.

## decoding bech32 failed / invalid address

Seen as: `decoding bech32 failed: invalid checksum`, `invalid Bech32 prefix; expected me, got cosmos`,
or `invalid address`, code 7 (codespace sdk).

Cause: the address is mistyped, has the wrong prefix, or is a 0x address where an me1 address is
needed. ME addresses start with `me1`; the same key also has a 0x address with the same 20 bytes.

Fix:
- Use the me1 form for Cosmos messages and REST paths, the 0x form for the EVM.
- Convert between them with Shipyard: `shipyard convert <address>`.

## 403 Forbidden from the ME testnet endpoints

Seen as: `403 Forbidden`, ethers `server response 403`, or `could not detect network` against
`*.explorer-testnet.me`.

Cause: the ME testnet gateways refuse requests without a `User-Agent` header. ethers in Node sends
none (findings section 6).

Fix:
- Send a User-Agent. ethers v6: `const req = new FetchRequest(url); req.setHeader("user-agent", "my-app"); new JsonRpcProvider(req, 400)`.
- Shipyard's SDK `evmProvider()` does this already.

## nonce too low / invalid nonce; got N, expected M

Seen as: `nonce too low: address 0x..., tx: 5 state: 7`, or from ME's Ethermint ante handler
`invalid nonce; got 5, expected 7: invalid sequence`. `nonce too high` is the opposite case.

Cause: an EVM transaction used a nonce the account already spent (too low) or skipped ahead (too
high). Common after resetting a local chain in MetaMask, sending from two scripts at once, or
hard-coding a nonce. On ME the EVM nonce is the Cosmos account sequence of the same key.

Fix:
- Let the wallet or library pick the nonce (ethers: leave `nonce` out, or read
  `provider.getTransactionCount(address, "pending")`).
- In MetaMask: Settings > Advanced > Clear activity tab data for the account, then resend.
- Send transactions from one account one after another.

## insufficient funds for gas * price + value

Seen as: `insufficient funds for gas * price + value: address 0x... have 0 want 1000000`
(go-ethereum `core/error.go`, `ErrInsufficientFunds`).

Cause: the account cannot pay value plus gas limit times gas price. On the EVM side ME balances
use 18 decimals: 1 MEC shows as 10^18 wei, so umec times 10^10.

Fix:
- Fund the 0x address's me1 twin at https://www.mec.me/en-US/faucet (same key, same 20 bytes).
- Check with `eth_getBalance` on https://beta-hub-8545.explorer-testnet.me, divide by 10^18 for MEC.

## intrinsic gas too low / gas required exceeds allowance

Seen as: `intrinsic gas too low` (go-ethereum `core/error.go`), or `gas required exceeds allowance (N)`
from `eth_estimateGas`.

Cause: the gas limit is below the base cost of the transaction (intrinsic), or the call needs more
gas than the limit or the balance allows. `gas required exceeds allowance` often hides a revert
during estimation.

Fix:
- Do not hard-code a gas limit; let ethers estimate it, or set a generous one (a large deploy on ME
  used 1.65M gas).
- If estimation fails, run the call with `eth_call` (ethers `contract.fn.staticCall(...)`) to see
  the revert reason.

## max fee per gas less than block base fee / transaction underpriced

Seen as: `max fee per gas less than block base fee: address 0x..., maxFeePerGas: 1 baseFee: 7`,
`transaction underpriced`, or `replacement transaction underpriced`.

Cause: the fee offered is under the current base fee (ME's feemarket module sets it; it was 7 wei
on testnet on Dec 8), or a replacement for a pending transaction did not raise the fee enough.

Fix:
- Read fees from the node instead of hard-coding them: ethers `provider.getFeeData()`.
- To replace a stuck transaction, resend with the same nonce and a higher fee, or wait for it.
- Check ME's base fee: `GET https://beta-hub-1317.explorer-testnet.me/ethermint/feemarket/v1/params`.

## invalid chain id for signer / chain ID mismatch

Seen as: `invalid chain id for signer`, `chainId mismatch`, MetaMask `The chain ID returned by the RPC URL does not match`,
or `network changed: 1 => 400`.

Cause: the wallet or script signs for a different EVM chain. ME testnet's EVM chain ID is 400
(hex 0x190). Unprotected (pre-EIP-155) transactions are refused (`allow_unprotected_txs` is false).

Fix:
- Use chain ID 400 with RPC https://beta-hub-8545.explorer-testnet.me, currency symbol MEC.
- In ethers pass the network: `new JsonRpcProvider(req, 400)`.

## execution reverted (no reason) / missing revert data / CALL_EXCEPTION

Seen as: `execution reverted`, ethers `missing revert data`, `CALL_EXCEPTION`, or
`Transaction has been reverted by the EVM` with no reason string.

Cause: the contract reverted. With no reason string the revert used a custom error, a bare
`revert()`/`require(cond)`, or ran out of gas inside the call. The revert data's first 4 bytes say
which: `0x08c379a0` is `Error(string)`, `0x4e487b71` is `Panic(uint256)`, anything else is a
custom error selector.

Fix:
- Re-run the call with `eth_call` (ethers `contract.fn.staticCall(...)`) to get the revert data.
- Decode it with the contract ABI (`contract.interface.parseError(data)`), or look up the selector
  below.
- Compare the arguments and the caller with the contract's `require` checks.

## Pausable: paused / EnforcedPause()

Seen as: `execution reverted: Pausable: paused` (OpenZeppelin 4.x `security/Pausable.sol`) or
custom error `EnforcedPause()`, selector `0xd93c0665` (OpenZeppelin 5.x `utils/Pausable.sol`).
`Pausable: not paused` / `ExpectedPause()` (`0x8dfc202b`) is the opposite case.

Cause: the function has the `whenNotPaused` modifier and the contract is paused. Someone with the
pauser role (often the owner) called `pause()`.

Fix:
- Check the state: call `paused()` on the contract.
- If you control it, call `unpause()` from the pauser or owner account (for example ethers
  `await contract.unpause()` on https://beta-hub-8545.explorer-testnet.me, chain 400).
- Otherwise wait for the owner to unpause; there is no way around the modifier.

## Ownable: caller is not the owner / OwnableUnauthorizedAccount

Seen as: `Ownable: caller is not the owner` (OpenZeppelin 4.x `access/Ownable.sol`) or
`OwnableUnauthorizedAccount(address)`, selector `0x118cdaa7` (5.x). Role-based contracts give
`AccessControl: account 0x... is missing role 0x...` (4.x) or
`AccessControlUnauthorizedAccount(address,bytes32)`, selector `0xe2517d3f` (5.x).

Cause: an `onlyOwner` or `onlyRole` function was called from an account that is not the owner or
does not hold the role.

Fix:
- Check `owner()` (or `hasRole(role, account)`) and send from that account.
- In 5.x the owner is the `initialOwner` passed to the `Ownable` constructor; a deploy script that
  passed another address made that address the owner.
- Transfer ownership or grant the role from the current owner if needed.

## ERC20: insufficient allowance / ERC20: transfer amount exceeds balance

Seen as: `ERC20: insufficient allowance`, `ERC20: transfer amount exceeds balance` (OpenZeppelin
4.x `token/ERC20/ERC20.sol`), or `ERC20InsufficientAllowance(address,uint256,uint256)` selector
`0xfb8f41b2` and `ERC20InsufficientBalance(address,uint256,uint256)` selector `0xe450d38c` (5.x).

Cause: `transferFrom` was called for more than the owner approved to the spender, or the sender
holds fewer tokens than the amount. Token amounts use the token's own `decimals()` (often 18),
not MEC's 8.

Fix:
- Call `approve(spender, amount)` from the token owner before `transferFrom`, and check
  `allowance(owner, spender)`.
- Check `balanceOf(sender)` and scale amounts by the token's `decimals()`.

## ReentrancyGuard: reentrant call

Seen as: `ReentrancyGuard: reentrant call` (OpenZeppelin 4.x) or `ReentrancyGuardReentrantCall()`,
selector `0x3ee5aeb5` (5.x).

Cause: a `nonReentrant` function was entered again before it returned, usually through an external
call (a token transfer hook or a call to a contract that calls back).

Fix:
- Do not call back into the contract from a hook; move state changes before external calls
  (checks, effects, interactions).
- If two of your own `nonReentrant` functions call each other, make the inner one `private`
  without the modifier.

## Panic(uint256) codes: 0x11 overflow, 0x12 division by zero, 0x32 out of bounds

Seen as: `panic: arithmetic underflow or overflow (0x11)`, `reverted with panic code 0x11`, or
revert data starting `0x4e487b71`.

Cause: Solidity 0.8 checks failed. Codes: 0x01 assert failed, 0x11 arithmetic overflow or
underflow, 0x12 division or modulo by zero, 0x21 invalid enum value, 0x22 bad storage byte array,
0x31 pop on an empty array, 0x32 array index out of bounds, 0x41 too much memory, 0x51 call to a
zero-initialized function.

Fix:
- Find the arithmetic or index the panic code names and check its inputs. 0x11 is often a
  subtraction like `balance - amount` with `amount > balance`, or amounts scaled with the wrong
  decimals.
- Reproduce it in a Foundry test (`forge test -vvvv`) to get the line.

## max code size exceeded / contract creation code storage out of gas

Seen as: `max code size exceeded` or `contract creation code storage out of gas`
(go-ethereum `core/vm/errors.go`).

Cause: the deployed bytecode is over the EIP-170 limit of 24,576 bytes, or the gas limit could not
pay for storing it (200 gas per byte).

Fix:
- Turn on the optimizer (`optimizer = true`, `optimizer_runs = 200` in foundry.toml) and remove
  unused code, or split the contract into libraries.
- Give the deploy enough gas; let ethers or Foundry estimate it.

## Internal JSON-RPC error (MetaMask)

Seen as: MetaMask `Internal JSON-RPC error.` with a `data` object.

Cause: MetaMask wraps the node's real error. The useful part is `error.data.message` (or
`error.info.error.data` in ethers v6).

Fix:
- Log the whole error object and read `data.message`; then look that message up here (it is
  usually a revert reason, a nonce or a fee error).
- Make sure MetaMask is on chain 400 with RPC https://beta-hub-8545.explorer-testnet.me.

## Wasm contract requires unavailable capabilities: cosmwasm_1_5

Seen as: `Error calling the VM: Error during static Wasm validation: Wasm contract requires unavailable capabilities: {"cosmwasm_1_5"}`
on upload (store code).

Cause: ME Hub runs wasmd 0.43 with wasmvm 1.4.1 and enables wasmd's `AllCapabilities()`:
`iterator`, `staking`, `stargate`, `cosmwasm_1_1` to `cosmwasm_1_4` (me-hub `app/keepers/keepers.go`).
A contract built with the cosmwasm-std feature `cosmwasm_1_5` (or later) asks for a capability ME
does not have.

Fix:
- In Cargo.toml use `cosmwasm-std = { version = "1.5", features = ["cosmwasm_1_4"] }` at most, or no
  `cosmwasm_1_x` feature at all.
- Rebuild and upload again.

## Wasm contract missing a required marker export: interface_version

Seen as: `Error during static Wasm validation: Wasm contract missing a required marker export: interface_version_*`
or `Wasm contract doesn't have required export: "instantiate"`.

Cause: the uploaded file is not a CosmWasm contract build: the crate is not a `cdylib`, the entry
points are missing or behind a disabled feature (`library`), or the wrong `.wasm` was uploaded.

Fix:
- In Cargo.toml set `[lib] crate-type = ["cdylib", "rlib"]`.
- Mark entry points with `#[cfg_attr(not(feature = "library"), entry_point)]` and build without
  the `library` feature: `cargo build --release --target wasm32-unknown-unknown`.
- Upload the optimized file from `target/wasm32-unknown-unknown/release/`, after
  `wasm-opt -Oz --signext-lowering`.

## uncompress wasm archive: max 819200 bytes / wasm code too large

Seen as: `uncompress wasm archive: max 819200 bytes: exceeds limit` or `cannot be longer than 819200 bytes`.

Cause: wasmd's `MaxWasmSize` is 800 KB (`x/wasm/types/validation.go`). A Rust 1.78 release build
with debug info is about 1.6 MB (findings section 7).

Fix:
- In Cargo.toml `[profile.release]` set `strip = true`, `opt-level = "z"`, `lto = true`,
  `codegen-units = 1`, `panic = "abort"`, `debug = false`.
- Run `wasm-opt -Oz --signext-lowering --strip-debug` on the output (about 220 KB for Shipyard's
  contracts).

## Error parsing into type ...: unknown variant

Seen as: `Error parsing into type my_contract::msg::ExecuteMsg: unknown variant 'do_thing', expected one of ...`
(cosmwasm-std `StdError::ParseErr`).

Cause: the JSON message does not match the contract's message enum. CosmWasm uses snake_case
variant names (`#[cw_serde]`), so `{"DoThing":{}}` or a missing wrapper object fails.

Fix:
- Send `{"do_thing": { ... }}` with the snake_case name and fields as the contract's schema shows.
- Generate the schema (`cargo schema`) or read `msg.rs` for the exact names; check the error's
  "expected one of" list.

## Overflow: Cannot Sub with A and B

Seen as: `Overflow: Cannot Sub with 1 and 2` (cosmwasm-std `StdError::Overflow`, `OverflowError`).

Cause: a `checked_sub` (or `Uint128` subtraction) in the contract went below zero, for example
spending more than a stored balance.

Fix:
- Check the stored value before subtracting and return a clear contract error instead.
- Remember amounts on ME are umec with 8 decimals.

## execute wasm contract failed / instantiate wasm contract failed

Seen as: `failed to execute message; message index: 0: <inner error>: execute wasm contract failed`,
code 5 (codespace wasm), or code 4 for instantiate (wasmd `x/wasm/types/errors.go`).

Cause: the contract returned an error. The text before `: execute wasm contract failed` is the
contract's own error (its `ContractError` message or a `StdError`).

Fix:
- Read the inner message: it is the real cause. Look it up in the contract's `error.rs`.
- Query the contract's state with `GET https://beta-hub-1317.explorer-testnet.me/cosmwasm/wasm/v1/contract/<me1 contract>/smart/<base64 query>`
  to check the precondition that failed.

## No such contract / no such code

Seen as: `Querier system error: No such contract: me1...`, `no such contract`, code 22, or
`no such code`, code 28 (codespace wasm).

Cause: the contract address or code ID does not exist on the chain you are talking to: a typo, a
local or other chain's address, or the store or instantiate transaction failed.

Fix:
- Check the address: `GET https://beta-hub-1317.explorer-testnet.me/cosmwasm/wasm/v1/contract/<me1 contract>`.
- List your code IDs: `GET https://beta-hub-1317.explorer-testnet.me/cosmwasm/wasm/v1/code` and check the upload transaction succeeded.

## migrate wasm contract failed: unauthorized

Seen as: `migrate wasm contract failed`, code 11, with `unauthorized` (codespace wasm).

Cause: only the contract's admin can migrate it. A contract instantiated without `--admin` (or
`admin: undefined` in CosmJS) can never be migrated.

Fix:
- Check the admin: `GET https://beta-hub-1317.explorer-testnet.me/cosmwasm/wasm/v1/contract/<me1 contract>` (`contract_info.admin`).
- Send the migrate from that account; for a contract with no admin, instantiate a new one with an
  admin.

## unauthorized: can not instantiate / upload not allowed

Seen as: `can not instantiate: unauthorized` or `can not create code: unauthorized` (codespace wasm).

Cause: the code's instantiate permission or the chain's upload permission excludes the sender. On
ME testnet both `code_upload_access` and `instantiate_default_permission` are `Everybody`
(`GET https://beta-hub-1317.explorer-testnet.me/cosmwasm/wasm/v1/codes/params`, Dec 11, 2026), so the cause is a code stored with a
restricted `instantiate_permission`.

Fix:
- Check the code's permission: `GET https://beta-hub-1317.explorer-testnet.me/cosmwasm/wasm/v1/code/<code id>` (`instantiate_permission`).
- Store the code again without a restriction, or instantiate from an allowed address.

## fixed deposit config status inactive / fixed deposit not found (staking)

Seen as: `fixed deposit config status inactive` (code 1128), `fixed deposit count under config not
found` (1122), `fixed deposit not found` (1115), `fixed deposit not reach deadline` (1116) or
`fixed deposit payee error` (1117), codespace `staking`, usually wrapped in `do fixed deposit error`
(1113) or `do fixed withdraw error` (1114).

Cause: ME's `x/wstaking` module (registered under the name `staking`) checks each fixed deposit against the config for your ME ID's
region and the term you chose (`x/wstaking/keeper/msg_server_fixed_deposit.go`):
- 1122: your region has no config for that term.
- 1128: the config exists but its status is not `FIXED_DEPOSIT_CFG_ACTIVE`, so new deposits on that
  term are closed.
- 1115: no deposit has that ID. 1117: the deposit belongs to another account (only the depositor
  can withdraw). 1116: the term has not ended yet; a term is counted in days.
- The principal must be at least 0.01 MEC (1000000umec), in umec.

Fix:
- List the configs per region: `GET https://beta-hub-1317.explorer-testnet.me/metaearth/wstaking/fixed_deposit_cfg`. On Dec 12, 2026 testnet
  had an active term `1` in regions `chn` and `me_earth`, and none in `ind` or `experience_region`.
- Your region is the one your ME ID was verified in (`MustGetKycRegionIdByAccount`); you cannot pick
  another. Add `?regionIds=<your region>` to the query above to see only your own.
- Pick a term whose status is `FIXED_DEPOSIT_CFG_ACTIVE` in your region, then deposit again with
  `med tx staking deposit-fixed <principal> <term> --from <key> --fees 10000umec --chain-id mechain_400-1`.
- If your region has no active term, no deposit is possible there until ME activates one; ask in
  ME's developer chat.
- To withdraw, check the deposit first: `GET https://beta-hub-1317.explorer-testnet.me/metaearth/wstaking/fixed_deposit_by_acct/<me1 address>/NOT_EXPIRED`,
  and send `med tx staking withdraw-fixed <id>` from the depositor once it has expired.
