// Groq's OpenAI-compatible chat API on the free tier (DOC-04). openai/gpt-oss-120b first, then the
// next preferred model the key can actually use (Groq's model list changes; on Dec 11 2026 the key's
// account had no llama-3.3-70b-versatile).

export const MODELS = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "openai/gpt-oss-20b", "llama-3.1-8b-instant"] as const;
const BASE = "https://api.groq.com/openai/v1";

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

export interface Completion {
  model: string;
  content: string;
  tokens: number;
}

export class GroqLimitError extends Error {}

export type Chat = (messages: ChatMessage[]) => Promise<Completion>;

/** At most two models are tried per answer, to stay inside the free tier. */
const TRIES = 2;

/** Longest wait, in seconds, for the first model's rate limit window before trying the next model. */
export const MAX_WAIT_S = 20;

/** How long a key rests on a model after a 429 that names no retry-after. */
const DEFAULT_REST_S = 30;

/**
 * The Groq keys in the environment, in order: GROQ_API_KEY, then GROQ_API_KEY_1 to GROQ_API_KEY_9.
 * Groq's limits are per account, so only keys from different Groq accounts add capacity.
 */
export function groqKeys(env: Record<string, string | undefined>): string[] {
  const names = ["GROQ_API_KEY", ...Array.from({ length: 9 }, (_, i) => `GROQ_API_KEY_${i + 1}`)];
  return [...new Set(names.map((n) => env[n]?.trim() ?? "").filter(Boolean))];
}

/**
 * A chat over one or more Groq keys. For each model, best first, it tries every key before it falls
 * back to a weaker model, so a key that has spent its daily tokens hands over to the next one. A
 * key that gets a 429 rests on that model for as long as Groq's retry-after says.
 */
export function groqChat(
  apiKey: string | readonly string[],
  fetchImpl: typeof fetch = fetch,
  preferred: readonly string[] = MODELS,
  sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  now = () => Date.now(),
): Chat {
  const keys = typeof apiKey === "string" ? [apiKey] : [...apiKey];
  if (!keys.length) throw new Error("no Groq key");
  const available = new Map<number, Promise<string[]>>();
  const restUntil = new Map<string, number>();

  /** The preferred models a key can use, read once from Groq; on any failure, the full list. */
  const models = (k: number) => {
    let p = available.get(k);
    if (!p) {
      p = fetchImpl(`${BASE}/models`, { headers: { authorization: `Bearer ${keys[k]}` }, signal: AbortSignal.timeout(10_000) })
        .then(async (r) => {
          if (!r.ok) return [...preferred];
          const ids = new Set(((await r.json()) as { data?: { id: string }[] }).data?.map((m) => m.id) ?? []);
          const usable = preferred.filter((m) => ids.has(m));
          return usable.length ? usable : [...preferred];
        })
        .catch(() => [...preferred]);
      available.set(k, p);
    }
    return p;
  };

  const call = (k: number, model: string, messages: ChatMessage[], json: boolean) =>
    fetchImpl(`${BASE}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${keys[k]}`, "content-type": "application/json" },
      body: JSON.stringify({ model, messages, temperature: 0.1, max_tokens: 1_200, ...(json ? { response_format: { type: "json_object" } } : {}) }),
      signal: AbortSignal.timeout(40_000),
    }).catch((e: Error) => e);

  const label = (k: number, model: string) => (keys.length > 1 ? `${model} (key ${k + 1})` : model);

  type Try = { done: Completion } | { limited: number } | { error: string };

  /** One model on one key: JSON mode first, then without it if Groq rejects the reply's JSON. */
  const attempt = async (k: number, model: string, messages: ChatMessage[]): Promise<Try> => {
    let res = await call(k, model, messages, true);
    if (!(res instanceof Error) && res.status === 400) {
      const body = await res.text();
      if (!/json_validate_failed/.test(body)) return { error: `${label(k, model)} 400: ${body.slice(0, 160)}` };
      res = await call(k, model, messages, false);
    }
    if (res instanceof Error) return { error: `${label(k, model)}: ${res.message}` };
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after"));
      const s = wait > 0 ? wait : DEFAULT_REST_S;
      restUntil.set(`${k}|${model}`, now() + s * 1_000);
      return { limited: s };
    }
    if (!res.ok) return { error: `${label(k, model)} ${res.status}: ${(await res.text()).slice(0, 160)}` };
    const b = (await res.json()) as { choices?: { message?: { content?: string } }[]; usage?: { total_tokens?: number } };
    return { done: { model, content: b.choices?.[0]?.message?.content ?? "", tokens: b.usage?.total_tokens ?? 0 } };
  };

  return async (messages) => {
    const usable = await Promise.all(keys.map((_, k) => models(k)));
    const list = preferred.filter((m) => usable.some((u) => u.includes(m))).slice(0, TRIES);
    const errors: string[] = [];
    let failed = 0;
    for (const model of list) {
      let soonest: { k: number; s: number } | null = null;
      for (let k = 0; k < keys.length; k++) {
        if (!usable[k]?.includes(model)) continue;
        const resting = (restUntil.get(`${k}|${model}`) ?? 0) - now();
        if (resting > 0) {
          const s = Math.ceil(resting / 1_000);
          if (!soonest || s < soonest.s) soonest = { k, s };
          continue;
        }
        const r = await attempt(k, model, messages);
        if ("done" in r) return r.done;
        if ("error" in r) {
          failed++;
          errors.push(r.error);
          continue;
        }
        if (!soonest || r.limited < soonest.s) soonest = { k, s: r.limited };
      }
      // The free tier allows each model about 8,000 tokens a minute, about two answers. When every key
      // is limited on the best model and one frees up soon, waiting beats falling back to a weaker model.
      if (soonest && model === list[0] && soonest.s <= MAX_WAIT_S) {
        await sleep(soonest.s * 1_000);
        const r = await attempt(soonest.k, model, messages);
        if ("done" in r) return r.done;
        if ("error" in r) {
          failed++;
          errors.push(r.error);
        }
      }
      if (soonest) errors.push(`${model} is rate limited on every key`);
    }
    if (!failed) throw new GroqLimitError("every model is rate limited");
    throw new Error(errors.join(" | ") || "no model answered");
  };
}
