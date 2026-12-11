// Node entry (Render): `pnpm start`.
import { serve } from "@hono/node-server";
import { createAppFromEnv } from "./app.ts";

const port = Number(process.env.PORT ?? 8790);
serve({ fetch: createAppFromEnv(process.env).fetch, port });
console.log(JSON.stringify({ event: "listening", port, ai: process.env.GROQ_API_KEY ? "groq" : "off" }));
