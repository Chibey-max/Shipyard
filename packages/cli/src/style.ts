// Colour for people, plain text for machines (CLI-08). Colour is on only in a terminal, and off when
// NO_COLOR is set, CI is set, TERM is dumb, or --no-color or `color never` asks for it.

export interface Style {
  on: boolean;
  bold: (s: string) => string;
  dim: (s: string) => string;
  red: (s: string) => string;
  green: (s: string) => string;
  yellow: (s: string) => string;
  cyan: (s: string) => string;
}

const wrap = (on: boolean, open: number, close: number) => (s: string) => (on ? `\u001b[${open}m${s}\u001b[${close}m` : s);

export function style(on: boolean): Style {
  return {
    on,
    bold: wrap(on, 1, 22),
    dim: wrap(on, 2, 22),
    red: wrap(on, 31, 39),
    green: wrap(on, 32, 39),
    yellow: wrap(on, 33, 39),
    cyan: wrap(on, 36, 39),
  };
}

/** Whether to colour output, from the flags, the config and the environment. */
export function colorEnabled(opts: { isTTY: boolean; env: NodeJS.ProcessEnv; flag?: "always" | "never"; config?: string }): boolean {
  const pick = opts.flag ?? opts.config;
  if (pick === "never") return false;
  if (opts.env.FORCE_COLOR && opts.env.FORCE_COLOR !== "0") return true;
  if (pick === "always") return true;
  if ("NO_COLOR" in opts.env || opts.env.CI || opts.env.TERM === "dumb") return false;
  return opts.isTTY;
}
