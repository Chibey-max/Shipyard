export interface Output {
  /** what --json prints */
  json: unknown;
  /** what a person sees */
  text: string;
  /** false makes the process exit 1 (for example a failed transaction) */
  ok?: boolean;
}

export function render(out: Output, asJson: boolean): string {
  return asJson ? JSON.stringify(out.json, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2) : out.text;
}
