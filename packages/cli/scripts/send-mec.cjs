// Sends testnet MEC with a memo from the wallet in SECOND_MNEMONIC.
// Usage: node scripts/send-mec.cjs <to me1...> <amount in MEC> <memo>
const { DirectSecp256k1HdWallet } = require("@cosmjs/proto-signing");
const { SigningStargateClient } = require("@cosmjs/stargate");

const [to, mec, memo = ""] = process.argv.slice(2);
if (!process.env.SECOND_MNEMONIC || !to || !mec) {
  console.error("Usage: node scripts/send-mec.cjs <to> <amount MEC> <memo>  (load SECOND_MNEMONIC first)");
  process.exit(1);
}
// MEC has 8 decimals: 1 MEC = 100,000,000 umec. String math, so no float rounding.
const [whole, frac = ""] = mec.split(".");
if (frac.length > 8) throw new Error("MEC has at most 8 decimals");
const umec = (BigInt(whole || "0") * 100_000_000n + BigInt(frac.padEnd(8, "0"))).toString();

(async () => {
  const wallet = await DirectSecp256k1HdWallet.fromMnemonic(process.env.SECOND_MNEMONIC, { prefix: "me" });
  const [account] = await wallet.getAccounts();
  const client = await SigningStargateClient.connectWithSigner("https://beta-hub-26657.explorer-testnet.me", wallet);
  console.log(`Sending ${mec} MEC (${umec} umec) from ${account.address} to ${to}, memo ${memo}`);
  const fee = { amount: [{ denom: "umec", amount: "10000" }], gas: "200000" }; // ME's minimum fee
  const r = await client.sendTokens(account.address, to, [{ denom: "umec", amount: umec }], fee, memo);
  console.log(r.code === 0 ? `Success, block ${r.height}` : `Failed, code ${r.code}: ${r.rawLog}`);
  console.log(`Tx ${r.transactionHash}`);
})();
