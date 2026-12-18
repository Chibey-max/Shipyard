#!/usr/bin/env bash
# Builds the Doctor API for Vercel as a prebuilt deployment (Build Output API v3):
#   pnpm build-index && bash scripts/vercel-prebuild.sh && vercel deploy --prebuilt --prod
# Groq keys (GROQ_API_KEY, GROQ_API_KEY_1 to _9) live only in the Vercel project's environment.
set -euo pipefail
cd "$(dirname "$0")/.."
test -f data/index.sqlite || { echo "no data/index.sqlite; run pnpm build-index first" >&2; exit 1; }
OUT=.vercel/output
FN=$OUT/functions/api.func
rm -rf "$OUT" && mkdir -p "$FN" "$OUT/static"
npx -y -p esbuild@0.28.2 esbuild src/vercel.ts --bundle --platform=node --format=esm --target=node22 \
  --outfile="$FN/index.mjs" \
  --banner:js="import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"
cp data/index.sqlite "$FN/index.sqlite"
cat > "$FN/.vc-config.json" <<'JSON'
{ "runtime": "nodejs22.x", "handler": "index.mjs", "launcherType": "Nodejs", "maxDuration": 60, "shouldAddHelpers": false }
JSON
printf 'User-agent: *\nDisallow: /\n' > "$OUT/static/robots.txt"
cat > "$OUT/config.json" <<'JSON'
{ "version": 3, "routes": [{ "handle": "filesystem" }, { "src": "/(.*)", "dest": "/api" }] }
JSON
echo "built $OUT"
