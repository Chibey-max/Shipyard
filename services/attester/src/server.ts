// Node entry (Render and any VPS): `pnpm start`.
import { serve } from "@hono/node-server";
import { createAppFromEnv } from "./app.ts";
import { loadConfig } from "./config.ts";

const port = loadConfig(process.env).port;
serve({ fetch: createAppFromEnv(process.env).fetch, port });
console.log(JSON.stringify({ event: "listening", port }));
