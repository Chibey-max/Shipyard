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

export function groqChat(apiKey: string, fetchImpl: typeof fetch = fetch, preferred: readonly string[] = MODELS, sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))): Chat {
  const auth = { authorization: `Bearer ${apiKey}` };
  let available: Promise<string[]> | null = null;

  /** The preferred models this key can use, read once from Groq; on any failure, the full list. */
  const models = () =>
    (available ??= fetchImpl(`${BASE}/models`, { headers: auth, signal: AbortSignal.timeout(10_000) })
      .then(async (r) => {
        if (!r.ok) return [...preferred];
        const ids = new Set(((await r.json()) as { data?: { id: string }[] }).data?.map((m) => m.id) ?? []);
        const usable = preferred.filter((m) => ids.has(m));
        return usable.length ? usable : [...preferred];
      })
      .catch(() => [...preferred]));

  const call = (model: string, messages: ChatMessage[], json: boolean) =>
    fetchImpl(`${BASE}/chat/completions`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ model, messages, temperature: 0.1, max_tokens: 1_200, ...(json ? { response_format: { type: "json_object" } } : {}) }),
      signal: AbortSignal.timeout(40_000),
    }).catch((e: Error) => e);

  return async (messages) => {
    const errors: string[] = [];
    let limited = 0;
    const list = (await models()).slice(0, TRIES);
    for (const model of list) {
      let res = await call(model, messages, true);
      // JSON mode rejects a reply that is not valid JSON; the answer parser copes with loose JSON, so ask again without it
      if (!(res instanceof Error) && res.status === 400) {
        const body = await res.text();
        if (!/json_validate_failed/.test(body)) {
          errors.push(`${model} 400: ${body.slice(0, 160)}`);
          continue;
        }
        res = await call(model, messages, false);
      }
      if (res instanceof Error) {
        errors.push(`${model}: ${res.message}`);
        continue;
      }
      if (res.status === 429) {
        // The free tier allows each model about 8,000 tokens a minute, about two answers. When Groq says
        // the window frees up soon, waiting beats falling back to a weaker model.
        const wait = Number(res.headers.get("retry-after"));
        if (model === list[0] && wait > 0 && wait <= MAX_WAIT_S) {
          await sleep(wait * 1_000);
          res = await call(model, messages, true);
        }
      }
      if (res instanceof Error) {
        errors.push(`${model}: ${res.message}`);
        continue;
      }
      if (res.status === 429) {
        limited++;
        errors.push(`${model} is rate limited`);
        continue;
      }
      if (!res.ok) {
        errors.push(`${model} ${res.status}: ${(await res.text()).slice(0, 160)}`);
        continue;
      }
      const b = (await res.json()) as { choices?: { message?: { content?: string } }[]; usage?: { total_tokens?: number } };
      return { model, content: b.choices?.[0]?.message?.content ?? "", tokens: b.usage?.total_tokens ?? 0 };
    }
    if (limited === list.length) throw new GroqLimitError("every model is rate limited");
    throw new Error(errors.join(" | ") || "no model answered");
  };
}
