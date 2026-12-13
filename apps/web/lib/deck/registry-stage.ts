/**
 * The bridge between the Verify flow and the registry room (lib/deck/verify-scene). The flow says what is happening;
 * the room shows it. Calls made before the room is built (or without WebGL) are kept, the last of each kind, and
 * played once it mounts.
 */
export type SealState = "idle" | "ask" | "ok" | "bad";
export type LedgerEntry = { who: string; level?: number; seals?: number; until?: string };
export type CertData = { who?: string; level?: number; app?: string; until?: string; stamped?: boolean };

type RoomApi = {
  step: (i: number, instant?: boolean) => number;
  ledger: (entry: LedgerEntry | null, found: boolean) => void;
  cert: (d: CertData) => void;
  seal: (i: number, st: SealState) => void;
  stamp: () => void;
  glow: (on: boolean) => void;
  reset: () => void;
};

let room: RoomApi | null = null;
const pending = new Map<string, () => void>();

function call(key: string, f: (r: RoomApi) => void) {
  if (room) return f(room);
  pending.delete(key);
  pending.set(key, () => room && f(room));
}

export const stage = {
  step: (i: number) => call("step", (r) => r.step(i)),
  ledger: (entry: LedgerEntry | null, found: boolean) => call("ledger", (r) => r.ledger(entry, found)),
  cert: (d: CertData) => call("cert", (r) => r.cert(d)),
  seal: (i: number, st: SealState) => call(`seal${i}`, (r) => r.seal(i, st)),
  stamp: () => call("stamp", (r) => r.stamp()),
  glow: (on: boolean) => call("glow", (r) => r.glow(on)),
  reset: () => {
    pending.clear();
    room?.reset();
  },
};

export function attachRoom(api: RoomApi) {
  room = api;
  // the room starts at the step the flow is on, without flying there
  const first = pending.get("step");
  pending.delete("step");
  if (first) {
    const real = api.step;
    api.step = (i) => real(i, true);
    first();
    api.step = real;
  }
  pending.forEach((f) => f());
  pending.clear();
}

export function detachRoom() {
  room = null;
  pending.clear();
}
