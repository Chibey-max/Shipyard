// Groq's OpenAI-compatible chat API on the free tier (DOC-04). openai/gpt-oss-120b first, then
// llama-3.3-70b-versatile when the first model is rate limited or fails.

export const MODELS = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile"] as const;
const URL_ = "https://api.groq.com/openai/v1/chat/completions";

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

export function groqChat(apiKey: string, fetchImpl: typeof fetch = fetch, models: readonly string[] = MODELS): Chat {
  return async (messages) => {
    let last: Error = new Error("no model answered");
    let limited = 0;
    for (const model of models) {
      const res = await fetchImpl(URL_, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ model, messages, temperature: 0.1, max_tokens: 1_200, response_format: { type: "json_object" } }),
        signal: AbortSignal.timeout(40_000),
      }).catch((e: Error) => e);
      if (res instanceof Error) {
        last = res;
        continue;
      }
      if (res.status === 429) {
        limited++;
        last = new GroqLimitError(`${model} is rate limited`);
        continue;
      }
      if (!res.ok) {
        last = new Error(`${model} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
        continue;
      }
      const b = (await res.json()) as { choices?: { message?: { content?: string } }[]; usage?: { total_tokens?: number } };
      const content = b.choices?.[0]?.message?.content ?? "";
      return { model, content, tokens: b.usage?.total_tokens ?? 0 };
    }
    throw limited === models.length ? new GroqLimitError("every model is rate limited") : last;
  };
}
