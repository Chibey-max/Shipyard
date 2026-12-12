/** The contract templates Shipyard ships (PRD TPL-01 to TPL-04). create-me-dapp turns them into projects. */
export type Language = "rust" | "solidity";

export interface Template {
  id: string;
  name: string;
  requirement: string;
  languages: Language[];
  summary: string;
  /** Deploy args per language: the instantiate message (Rust) or constructor args (Solidity). */
  instantiate: Partial<Record<Language, string>>;
}

export const TEMPLATES: Template[] = [
  {
    id: "membership",
    name: "ME ID membership",
    requirement: "TPL-01",
    languages: ["rust", "solidity"],
    summary: "Only verified humans join; one ME ID, one seat.",
    instantiate: { rust: '{"min_level":"one"}', solidity: "[registry, minLevel]" },
  },
  {
    id: "poll",
    name: "One-human-one-vote poll",
    requirement: "TPL-02",
    languages: ["solidity"],
    summary: "Each ME ID votes once, however many wallets it has. Uses MeIdRegistry and oneHumanOneSeat.",
    instantiate: { solidity: '[registry, "question", ["yes","no"], minLevel, endsAt]' },
  },
  {
    id: "escrow",
    name: "Escrow",
    requirement: "TPL-03",
    languages: ["rust"],
    summary: "Payment held until release or refund; buyer and seller both need an ME ID.",
    instantiate: { rust: '{"min_level":"one"}' },
  },
  {
    id: "savings-circle",
    name: "Savings circle",
    requirement: "TPL-04",
    languages: ["rust"],
    summary: "Members take turns receiving the pot; one human, one seat; a fixed-deposit bond backs each seat.",
    instantiate: {
      rust: '{"min_level":"one","contribution":"100000000","max_members":5,"round_seconds":604800,"bond_min":"500000000"}',
    },
  },
];

export function findTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
