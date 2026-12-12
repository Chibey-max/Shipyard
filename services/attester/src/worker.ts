// Cloudflare Workers entry. Needs `compatibility_flags = ["nodejs_compat"]` for Buffer.
import { createAppFromEnv } from "./app.ts";

let app: ReturnType<typeof createAppFromEnv> | undefined;

export default {
  fetch(req: Request, env: Record<string, string>, ctx: unknown) {
    app ??= createAppFromEnv(env);
    return app.fetch(req, env, ctx as never);
  },
};
