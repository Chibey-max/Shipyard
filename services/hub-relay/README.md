# ME Hub relay

A read-only relay to ME testnet's Hub REST API, on Netlify Functions (free plan).

**Why it exists.** Since Dec 18, 2026, ME testnet's gateway answers `403 Forbidden` to every request
from Cloudflare's network. The same request from anywhere else works. So signer 2, on Cloudflare
Workers, could no longer read ME IDs and refused to sign. Its key lives only in Cloudflare's secret
store. The fix that keeps the key and the registry unchanged is for signer 2 to read ME Hub through
this relay (`HUB_REST` in `services/attester/wrangler.toml`).

**What it forwards.** `GET` requests for the three paths an attester reads:
- `/metaearth/did/did`
- `/cosmos/tx/v1beta1/txs`
- `/cosmos/base/tendermint/v1beta1/node_info`

Everything else is refused. It holds no secrets and sends nothing to the chain.

**Trade-off.** Signer 2's chain reads now pass through Netlify, so they are one hop less direct than
signers 1 and 3, which read ME Hub themselves. Each signer still checks the proof and signs with its
own key, and a proof still needs 2 of 3.

```bash
netlify deploy --prod    # from services/hub-relay
curl https://<site>.netlify.app/health
```
