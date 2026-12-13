// The shipyard config file (CLI-08): defaults for the network, the attesters and Doctor, so they need
// not be typed on every command. Keys and mnemonics are never stored here; they stay in the
// environment. Order of precedence: flags, then environment variables, then this file.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { CliError } from "./context.ts";

/** Each setting and the environment variable it stands in for. */
export const SETTINGS = {
  network: { env: "SHIPYARD_NETWORK", about: "testnet or mainnet (mainnet is read-only)", check: (v: string) => ["testnet", "mainnet"].includes(v) },
  signers: { env: "SHIPYARD_SIGNERS", about: "the three attester URLs, comma separated", check: (v: string) => v.split(",").every((u) => /^https?:\/\/\S+$/.test(u.trim())) },
  relayer: { env: "SHIPYARD_RELAYER", about: "attester URL that relays proofs on chain", check: (v: string) => /^https?:\/\/\S+$/.test(v) },
  botUrl: { env: "SHIPYARD_BOT_URL", about: "the Shipyard Telegram bot, for login --telegram, notify and announce", check: (v: string) => /^https?:\/\/\S+$/.test(v) },
  doctorUrl: { env: "SHIPYARD_DOCTOR_URL", about: "Doctor API for errors no rule knows", check: (v: string) => /^https?:\/\/\S+$/.test(v) },
  color: { env: "SHIPYARD_COLOR", about: "auto, always or never", check: (v: string) => ["auto", "always", "never"].includes(v) },
} as const;

export type Setting = keyof typeof SETTINGS;
export type Config = Partial<Record<Setting, string>>;

export function configPath(env: NodeJS.ProcessEnv): string {
  if (env.SHIPYARD_CONFIG) return env.SHIPYARD_CONFIG;
  const base = process.platform === "win32" ? (env.APPDATA ?? join(homedir(), "AppData", "Roaming")) : (env.XDG_CONFIG_HOME ?? join(homedir(), ".config"));
  return join(base, "shipyard", "config.json");
}

export function readConfig(file: string): Config {
  if (!existsSync(file)) return {};
  try {
    const raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(raw).filter(([k, v]) => k in SETTINGS && typeof v === "string")) as Config;
  } catch {
    throw new CliError(`the config file is not valid JSON: ${file}`, "CONFIG", "Fix it by hand, or delete it and use shipyard config set again.");
  }
}

function isSetting(key: string | undefined): key is Setting {
  return key !== undefined && key in SETTINGS;
}

function unknownKey(key: string | undefined): CliError {
  return new CliError(key ? `unknown setting: ${key}` : "name a setting", "INPUT", `Settings: ${Object.keys(SETTINGS).join(", ")}. Keys and mnemonics stay in environment variables, never in the config file.`);
}

/** The environment with config values filled in where the environment has none. */
export function withConfig(env: NodeJS.ProcessEnv, config: Config): NodeJS.ProcessEnv {
  const out = { ...env };
  for (const [k, v] of Object.entries(config) as [Setting, string][]) {
    const name = SETTINGS[k].env;
    if (out[name] === undefined || out[name] === "") out[name] = v;
  }
  return out;
}

/** shipyard config [list | get <key> | set <key> <value> | unset <key> | path] */
export function configCommand(env: NodeJS.ProcessEnv, args: string[]): { json: unknown; text: string } {
  const file = configPath(env);
  const [action = "list", key, value] = args;
  const config = readConfig(file);
  const save = (c: Config) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(c, null, 2) + "\n");
  };
  switch (action) {
    case "path":
      return { json: { path: file }, text: file };
    case "list": {
      const rows = (Object.keys(SETTINGS) as Setting[]).map((k) => {
        const fromEnv = env[SETTINGS[k].env];
        const v = fromEnv || config[k];
        return { key: k, value: v ?? null, from: fromEnv ? "env" : config[k] ? "config" : "default" };
      });
      const text = [`Config file: ${file}`, ...rows.map((r) => `  ${r.key.padEnd(10)} ${r.value ?? "(default)"}${r.from === "env" ? `  [from ${SETTINGS[r.key].env}]` : ""}`)].join("\n");
      return { json: { path: file, settings: rows }, text };
    }
    case "get": {
      if (!isSetting(key)) throw unknownKey(key);
      const v = env[SETTINGS[key].env] || config[key] || null;
      return { json: { key, value: v }, text: v ?? "(not set)" };
    }
    case "set": {
      if (!isSetting(key)) throw unknownKey(key);
      if (value === undefined) throw new CliError(`give a value for ${key}`, "INPUT", `${key}: ${SETTINGS[key].about}`);
      if (!SETTINGS[key].check(value)) throw new CliError(`not a valid ${key}: ${value}`, "INPUT", `${key}: ${SETTINGS[key].about}`);
      save({ ...config, [key]: value });
      return { json: { key, value, path: file }, text: `Set ${key} = ${value} in ${file}` };
    }
    case "unset": {
      if (!isSetting(key)) throw unknownKey(key);
      const { [key]: _gone, ...rest } = config;
      save(rest);
      return { json: { key, value: null, path: file }, text: `Removed ${key} from ${file}` };
    }
    default:
      throw new CliError(`unknown config action: ${action}`, "INPUT", "Use shipyard config list, get, set, unset or path.");
  }
}
