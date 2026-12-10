import { emitKeypressEvents } from "node:readline";
import { createInterface } from "node:readline/promises";

export interface Choice<T> {
  value: T;
  label: string;
  hint?: string;
}

/** The questions create-me-dapp asks. Tests swap in a scripted one. */
export interface Prompter {
  text(question: string, initial: string, validate: (v: string) => string | null): Promise<string>;
  select<T>(question: string, choices: Choice<T>[]): Promise<T>;
}

export interface Style {
  bold(s: string): string;
  dim(s: string): string;
  accent(s: string): string;
  ok(s: string): string;
  error(s: string): string;
}

export function style(color: boolean): Style {
  const wrap = (open: string, close: string) => (s: string) => (color ? `\x1b[${open}m${s}\x1b[${close}m` : s);
  return {
    bold: wrap("1", "22"),
    dim: wrap("2", "22"),
    // Copper, the Shipyard accent.
    accent: wrap("38;5;173", "39"),
    ok: wrap("32", "39"),
    error: wrap("31", "39"),
  };
}

/** Arrow-key menus and a line editor on a real terminal. */
export function terminalPrompter(input: NodeJS.ReadStream, output: NodeJS.WriteStream, s: Style): Prompter {
  const answered = (q: string, a: string) => output.write(`${s.ok("✔")} ${s.bold(q)}  ${a}\n`);

  return {
    async text(question, initial, validate) {
      const rl = createInterface({ input, output });
      try {
        for (;;) {
          const raw = (await rl.question(`${s.accent("?")} ${s.bold(question)} ${s.dim(`(${initial})`)} `)).trim();
          const value = raw || initial;
          const problem = validate(value);
          if (!problem) {
            output.write("\x1b[1A\x1b[2K");
            answered(question, value);
            return value;
          }
          output.write(`  ${s.error(problem)}\n`);
        }
      } finally {
        rl.close();
      }
    },

    select<T>(question: string, choices: Choice<T>[]) {
      return new Promise<T>((resolve, reject) => {
        let index = 0;
        const width = Math.max(...choices.map((c) => c.label.length));
        // A wrapped line would throw off the redraw, so hints stop at the terminal's edge.
        const room = (output.columns || 80) - width - 7;
        const fit = (h: string) => (h.length <= room ? h : `${h.slice(0, Math.max(0, room - 1)).trimEnd()}…`);
        const lines = () =>
          choices.map((c, i) => {
            const label = c.label.padEnd(width);
            const hint = c.hint && room > 8 ? `  ${s.dim(fit(c.hint))}` : "";
            return i === index ? `  ${s.accent("›")} ${s.accent(label)}${hint}` : `    ${label}${hint}`;
          });
        const render = (first: boolean) => {
          if (!first) output.write(`\x1b[${choices.length}A`);
          output.write(lines().map((l) => `\x1b[2K${l}`).join("\n") + "\n");
        };
        const done = () => {
          input.off("keypress", onKey);
          input.setRawMode(false);
          input.pause();
          output.write(`\x1b[${choices.length + 1}A\x1b[0J\x1b[?25h`);
        };
        const onKey = (_: string, key: { name?: string; ctrl?: boolean }) => {
          if (key.ctrl && key.name === "c") {
            done();
            reject(new Error("cancelled"));
            return;
          }
          if (key.name === "up" || key.name === "k") index = (index - 1 + choices.length) % choices.length;
          else if (key.name === "down" || key.name === "j" || key.name === "tab") index = (index + 1) % choices.length;
          else if (key.name === "return" || key.name === "enter") {
            done();
            answered(question, choices[index]!.label);
            resolve(choices[index]!.value);
            return;
          }
          render(false);
        };
        output.write(`${s.accent("?")} ${s.bold(question)} ${s.dim("(arrows, enter)")}\x1b[?25l\n`);
        render(true);
        emitKeypressEvents(input);
        input.setRawMode(true);
        input.resume();
        input.on("keypress", onKey);
      });
    },
  };
}
