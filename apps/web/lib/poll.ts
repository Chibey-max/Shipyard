import { decodeFunctionResult, encodeFunctionData, parseAbi, type DecodeFunctionResultParameters, type EncodeFunctionDataParameters } from "viem";
import { CONTRACTS, evmBatch } from "./chain";

const ABI = parseAbi([
  "function question() view returns (string)",
  "function options() view returns (string[])",
  "function results() view returns (uint256[])",
  "function isOpen() view returns (bool)",
  "function endsAt() view returns (uint64)",
  "function minLevel() view returns (uint8)",
]);

export type PollState = {
  address: string;
  question: string;
  options: { label: string; votes: number }[];
  open: boolean;
  /** ISO time voting stops, or null when the poll never closes */
  endsAt: string | null;
  minLevel: number;
};

const FNS = ["question", "options", "results", "isOpen", "endsAt", "minLevel"] as const;

/** The one-person-one-vote poll as deployed on ME testnet. */
export async function getPoll(): Promise<PollState> {
  const outs = (await evmBatch(
    FNS.map((functionName) => ({ method: "eth_call", params: [{ to: CONTRACTS.poll, data: encodeFunctionData({ abi: ABI, functionName } as EncodeFunctionDataParameters) }, "latest"] })),
    30_000,
  )) as `0x${string}`[];
  const [question, options, results, open, endsAt, minLevel] = FNS.map((functionName, i) => decodeFunctionResult({ abi: ABI, functionName, data: outs[i] } as DecodeFunctionResultParameters));
  return {
    address: CONTRACTS.poll,
    question: question as string,
    options: (options as readonly string[]).map((label, i) => ({ label, votes: Number((results as readonly bigint[])[i] ?? 0n) })),
    open: open as boolean,
    endsAt: (endsAt as bigint) === 0n ? null : new Date(Number(endsAt as bigint) * 1000).toISOString(),
    minLevel: Number(minLevel),
  };
}
