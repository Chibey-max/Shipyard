// Signer 1 on Netlify Functions (ATT-03). Free, and it does not sleep: each request starts a function
// in about a second. `pnpm netlify-build` bundles src/app.ts to netlify/lib/app.mjs first.
import { createAppFromEnv } from "../lib/app.mjs";

let app;
export default (req) => (app ??= createAppFromEnv(process.env)).fetch(req);

export const config = { path: "/*" };
