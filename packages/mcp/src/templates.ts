/** The contract templates Shipyard ships (PRD TPL-01 to TPL-04). create-me-dapp turns them into projects. */
export type Language = "rust" | "solidity";

export interface Template {
  id: string;
  name: string;
  requirement: string;
  languages: Language[];
  summary: string;
  /** what the agent can change with --args at deploy time */
  instantiate: string;
}

export const TEMPLATES: Template[] = [
  {
    id: "membership",
    name: "ME ID membership",
    requirement: "TPL-01",
    languages: ["rust"],
    summary: "Only verified humans join; one ME ID, one seat.",
    instantiate: '{"min_level":"one","max_members":100}',
  },
  {
    id: "poll",
    name: "One-human-one-vote poll",
    requirement: "TPL-02",
    languages: ["solidity"],
    summary: "Each ME ID votes once, however many wallets it has. Uses MeIdRegistry and oneHumanOneSeat.",
    instantiate: '[registry, "question", ["yes","no"], closesAt, minLevel]',
  },
  {
    id: "escrow",
    name: "Escrow",
    requirement: "TPL-03",
    languages: ["rust"],
    summary: "Payment held until release or refund; buyer and seller both need an ME ID.",
    instantiate: '{"min_level":"one"}',
  },
  {
    id: "savings-circle",
    name: "Savings circle",
    requirement: "TPL-04",
    languages: ["rust"],
    summary: "Members take turns receiving the pot; one human, one seat; a fixed-deposit bond backs each seat.",
    instantiate: '{"contribution":"100000000","round_seconds":604800,"max_members":5,"min_bond":"500000000","min_level":"one"}',
  },
];

export function findTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
