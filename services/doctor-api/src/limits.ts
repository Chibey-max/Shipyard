// Keeps Doctor inside Groq's free tier (DOC-05): 30 AI requests a minute, 1,000 a day and 200,000
// tokens a day, all reset at midnight UTC. Rule answers and cached answers never count. Each IP also
// gets a small per-minute allowance so one caller cannot spend the day's budget.
import { createHash } from "node:crypto";

export interface Limits {
  perMinute: number;
  perDay: number;
  tokensPerDay: number;
  perIpPerMinute: number;
}

export const FREE_TIER: Limits = { perMinute: 30, perDay: 1_000, tokensPerDay: 200_000, perIpPerMinute: 10 };

const day = (now: number) => Math.floor(now / 86_400_000);

export class Budget {
  private minute: number[] = [];
  private ips = new Map<string, number[]>();
  private today = -1;
  requests = 0;
  tokens = 0;

  constructor(
    readonly limits: Limits = FREE_TIER,
    private readonly clock: () => number = Date.now,
  ) {}

  private roll(now: number) {
    if (day(now) !== this.today) {
      this.today = day(now);
      this.requests = 0;
      this.tokens = 0;
    }
    this.minute = this.minute.filter((t) => now - t < 60_000);
  }

  /** Per-IP check for every request, AI or not. */
  allowIp(ip: string): boolean {
    const now = this.clock();
    const list = (this.ips.get(ip) ?? []).filter((t) => now - t < 60_000);
    if (list.length >= this.limits.perIpPerMinute) {
      this.ips.set(ip, list);
      return false;
    }
    list.push(now);
    this.ips.set(ip, list);
    if (this.ips.size > 10_000) this.ips.clear();
    return true;
  }

  /** Takes one AI request from the budget, or returns false when a limit is reached. */
  take(): boolean {
    const now = this.clock();
    this.roll(now);
    if (this.minute.length >= this.limits.perMinute || this.requests >= this.limits.perDay || this.tokens >= this.limits.tokensPerDay) return false;
    this.minute.push(now);
    this.requests++;
    return true;
  }

  spend(tokens: number) {
    this.roll(this.clock());
    this.tokens += tokens;
  }

  status() {
    const now = this.clock();
    this.roll(now);
    return {
      requestsToday: this.requests,
      tokensToday: this.tokens,
      lastMinute: this.minute.length,
      limits: this.limits,
    };
  }
}

/** The same error with different hashes, addresses or numbers shares one cache entry. */
export function fingerprint(mode: string, text: string): string {
  const norm = text
    .toLowerCase()
    .replace(/0x[0-9a-f]+/g, "0x#")
    .replace(/\b[0-9a-f]{32,}\b/g, "#hash")
    .replace(/\bme1[0-9a-z]{30,}\b/g, "me1#")
    .replace(/\d+/g, "#")
    .replace(/\s+/g, " ")
    .trim();
  return createHash("sha256").update(`${mode}\n${norm}`).digest("hex");
}
