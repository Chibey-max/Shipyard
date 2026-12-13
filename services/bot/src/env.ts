// What the Worker is given: the D1 database, two secrets and a few settings (wrangler.toml).

/** The part of Cloudflare's D1 API the bot uses. Tests run the same SQL on node:sqlite through test/d1.ts. */
export interface D1Result<T> {
  results: T[];
  meta: { changes: number };
}
export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result<never>>;
}
export interface D1Database {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<D1Result<unknown>[]>;
}

export interface Env {
  DB: D1Database;
  /** from BotFather */
  TELEGRAM_BOT_TOKEN: string;
  /** Telegram sends it back in X-Telegram-Bot-Api-Secret-Token; it also guards /setup */
  TELEGRAM_WEBHOOK_SECRET: string;
  /** the three attester URLs, comma separated; the first also relays */
  SIGNERS: string;
  DOCTOR_URL: string;
  /** tests only: a local stand-in for https://api.telegram.org */
  TELEGRAM_API_ROOT?: string;
}

export const now = () => Math.floor(Date.now() / 1000);

/** Join requests not proven within this time are declined (BOT-01). Also the ME Pass transfer window. */
export const REQUEST_SECONDS = 600;
/** An unused `shipyard login --telegram` code stops working after this (BOT-05). */
export const LINK_CODE_SECONDS = 600;
/** At most one `shipyard announce` post a minute per group (SIG-02). */
export const ANNOUNCE_GAP_SECONDS = 60;

/** The Telegram Bot API client options: the real API, or the tests' stand-in. */
export const apiOptions = (env: Env) => (env.TELEGRAM_API_ROOT ? { apiRoot: env.TELEGRAM_API_ROOT } : undefined);
