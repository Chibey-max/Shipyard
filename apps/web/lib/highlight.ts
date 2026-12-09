import { createCssVariablesTheme, createHighlighter, type Highlighter } from "shiki";

/** Colours come from --shiki-* variables in globals.css, so code follows the site theme. */
const theme = createCssVariablesTheme({ name: "shipyard", variablePrefix: "--shiki-", fontStyle: true });

export const LANGS = ["rust", "solidity", "bash", "json", "typescript", "tsx", "toml", "go"] as const;
export type Lang = (typeof LANGS)[number];

let instance: Promise<Highlighter> | undefined;
function highlighter() {
  instance ??= createHighlighter({ themes: [theme], langs: [...LANGS] });
  return instance;
}

export type Token = { content: string; color?: string; italic?: boolean };

export async function tokenize(code: string, lang: Lang): Promise<Token[][]> {
  const h = await highlighter();
  const { tokens } = h.codeToTokens(code.replace(/\n$/, ""), { lang, theme: "shipyard" });
  return tokens.map((line) => line.map((t) => ({ content: t.content, color: t.color, italic: !!(t.fontStyle && t.fontStyle & 1) })));
}

/** Line diff by longest common subsequence; snippets are short, so O(n·m) is fine. */
export function diffLines(a: string[], b: string[]) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: { kind: " " | "-" | "+"; a?: number; b?: number }[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) out.push({ kind: " ", a: i++, b: j++ });
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ kind: "-", a: i++ });
    else out.push({ kind: "+", b: j++ });
  }
  while (i < n) out.push({ kind: "-", a: i++ });
  while (j < m) out.push({ kind: "+", b: j++ });
  return out;
}
