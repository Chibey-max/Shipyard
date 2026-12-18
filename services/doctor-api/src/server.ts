// Node entry for local runs and any Node host: `pnpm start`. Production runs src/vercel.ts.
import { serve } from "@hono/node-server";
import { createAppFromEnv } from "./app.ts";
import { groqKeys } from "./groq.ts";

const port = Number(process.env.PORT ?? 8790);
serve({ fetch: createAppFromEnv(process.env).fetch, port });
console.log(JSON.stringify({ event: "listening", port, ai: groqKeys(process.env).length ? "groq" : "off", keys: groqKeys(process.env).length }));
