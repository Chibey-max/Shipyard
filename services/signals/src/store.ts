// Who watches what, kept in a JSON file so watches survive a restart. The bot writes it through
// add/remove; the worker reads it before every block.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Subscription } from "./match.ts";
import { watchKey, type Watch } from "./watch.ts";

/** A chat may hold this many watches, so one chat cannot load the worker. */
export const MAX_PER_CHAT = 20;

type Saved = { chatId: string; watch: Omit<Watch, "minUmec"> & { minUmec?: string } };

export class WatchStore {
  private subs: Subscription[] = [];

  constructor(private readonly file?: string) {
    if (file && existsSync(file)) {
      const saved = JSON.parse(readFileSync(file, "utf8")) as Saved[];
      this.subs = saved.map((s) => ({ chatId: s.chatId, watch: (s.watch.kind === "transfers" ? { kind: "transfers", minUmec: BigInt(s.watch.minUmec ?? "0") } : s.watch) as Watch }));
    }
  }

  private save() {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.subs, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2));
    renameSync(tmp, this.file);
  }

  all(): Subscription[] {
    return [...this.subs];
  }

  list(chatId: string): Watch[] {
    return this.subs.filter((s) => s.chatId === chatId).map((s) => s.watch);
  }

  /** "added", "exists" or "full" */
  add(chatId: string, watch: Watch): "added" | "exists" | "full" {
    const mine = this.list(chatId);
    if (mine.some((w) => watchKey(w) === watchKey(watch))) return "exists";
    if (mine.length >= MAX_PER_CHAT) return "full";
    this.subs.push({ chatId, watch });
    this.save();
    return "added";
  }

  /** Removes one watch, or every watch of the chat when `watch` is "all". Returns how many went. */
  remove(chatId: string, watch: Watch | "all"): number {
    const before = this.subs.length;
    this.subs = this.subs.filter((s) => s.chatId !== chatId || (watch !== "all" && watchKey(s.watch) !== watchKey(watch)));
    if (this.subs.length !== before) this.save();
    return before - this.subs.length;
  }
}
