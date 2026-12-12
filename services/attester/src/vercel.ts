// Vercel function entry. `pnpm vercel-build` bundles this to dist/vercel.mjs and api/index.js serves it.
import { handle } from "hono/vercel";
import { createAppFromEnv } from "./app.ts";

const app = createAppFromEnv(process.env);
const handler = handle(app);

export const GET = handler;
export const POST = handler;
export const OPTIONS = handler;
