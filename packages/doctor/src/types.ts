export const RULE_IDS = [
  "MAINNET_PORT",
  "DECIMALS",
  "KEY_PATH",
  "PREFIX",
  "CHAIN_ID",
  "HTTP_RPC",
  "STARGATE_OFF",
  "QUERY_NOT_ALLOWED",
  "DID_NOT_FOUND",
  "DID_INACTIVE",
  "RUST_EDITION",
  "SIGNEXT",
  "CRATE_NAMES",
  "EVM_TARGET",
  "GAS_PRICE",
  "FAUCET",
  "SOLIDITY_ME_ID",
  "ADDRESS_CONVERT",
  "NO_TEST_ME_ID",
  "FLOAT_OPS",
  "BOND_NOT_SCT",
] as const;

export type RuleId = (typeof RULE_IDS)[number];

/** A project file Doctor reads; `path` is relative to the project root. */
export interface ProjectFile {
  path: string;
  text: string;
}

/** Where a rule matched: an error snippet, or a file and line. */
export interface Evidence {
  text: string;
  file?: string;
  line?: number;
}

export interface Rule {
  id: RuleId;
  title: string;
  cause: string;
  fix: string[];
  /** links behind the cause and fix */
  sources: string[];
  /** higher wins when one error matches several rules (default 50) */
  priority?: number;
  /** returns the matching snippet of an error message, or null */
  matchError?: (text: string) => string | null;
  /** returns evidence for every place in the project that has the trap */
  scan?: (files: ProjectFile[]) => Evidence[];
}

export interface Diagnosis {
  /** false: no rule matched, so Doctor does not guess */
  known: boolean;
  rule?: RuleId;
  title?: string;
  cause: string;
  fix: string[];
  sources: string[];
  evidence: Evidence[];
  /** other rules that also matched, lower priority first excluded */
  also: RuleId[];
}

export interface Finding {
  rule: RuleId;
  title: string;
  cause: string;
  fix: string[];
  sources: string[];
  evidence: Evidence[];
}
