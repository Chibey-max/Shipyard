import type { Evidence, ProjectFile, Rule, RuleId } from "./types.ts";

/** Sources behind the rules (docs/project-spec.md, Shipyard Doctor; docs/findings.md). */
export const SOURCES = {
  meDocs: "https://docs.mec.me/docs/development-guides/for-developers",
  assetManager: "https://github.com/mepass822-dot/Asset-Manager",
  wageProofDay4: "https://github.com/StuartYo/wage-proof/blob/main/docs/day4-cosmwasm.md",
  wageProofEvm: "https://github.com/StuartYo/wage-proof/blob/main/docs/evidence/online-meid-evm-precompile.txt",
  wageProofMeId: "https://github.com/StuartYo/wage-proof/blob/main/docs/day3-meid.md",
  pinkHighland: "https://github.com/Qq134243/pinkhighland-manor",
  meHubQueries: "https://github.com/openmetaearth/me-hub/blob/main/app/keepers/wasm_me_query.go",
  findings: "https://github.com/Chibey-max/Shipyard/blob/main/docs/findings.md",
  faucet: "https://www.mec.me/en-US/faucet",
  solidityKit: "https://github.com/Chibey-max/Shipyard/tree/main/contracts/solidity",
  rustKit: "https://github.com/Chibey-max/Shipyard/tree/main/contracts/cosmwasm/me-id",
} as const;

// ---------- helpers ----------

/** First match of any pattern, as a trimmed snippet. */
function firstMatch(text: string, ...patterns: RegExp[]): string | null {
  for (const p of patterns) {
    const m = p.exec(text);
    if (m) return m[0].trim().slice(0, 200);
  }
  return null;
}

const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|rs|sol|py|go)$/;
const BUILD_CONFIG = /(^|\/)(package\.json|Makefile|justfile|[^/]+\.(sh|ya?ml|toml))$/;
const CONFIG = /(^|\/)(\.env[^/]*|[^/]+\.(toml|json|ya?ml|sh|mjs|cjs|js|ts)|Makefile)$/;

/** Every line of the matching files where `line` matches; `fileFilter` sees the whole file. */
function scanLines(files: ProjectFile[], fileFilter: (f: ProjectFile) => boolean, line: RegExp, keep?: (m: RegExpExecArray, l: string) => boolean): Evidence[] {
  const out: Evidence[] = [];
  for (const f of files) {
    if (!fileFilter(f)) continue;
    f.text.split("\n").forEach((l, i) => {
      line.lastIndex = 0;
      const m = line.exec(l);
      if (m && (!keep || keep(m, l))) out.push({ file: f.path, line: i + 1, text: l.trim().slice(0, 200) });
    });
  }
  return out;
}

/** Files that talk to ME (Cosmos side): they mention umec, me1 addresses, MEC or ME endpoints. */
const MENTIONS_ME = /umec\b|\bme1[02-9ac-hj-np-z]{6,}|\bMEC\b|explorer-testnet\.me|118\.175\.0\.247|mechain_400|bech32Prefix:\s*["']me["']|prefix:\s*["']me["']/;
const talksToMe = (f: ProjectFile) => MENTIONS_ME.test(f.text);
const isCode = (f: ProjectFile) => CODE.test(f.path);
const isWebApp = (files: ProjectFile[]) =>
  files.some((f) => /(^|\/)package\.json$/.test(f.path) && /"(next|react|vite|vue|svelte|@sveltejs\/kit)"\s*:/.test(f.text));

const KNOWN_COSMWASM = new Set(["cosmwasm-std", "cosmwasm-schema", "cosmwasm-storage", "cosmwasm-crypto", "cosmwasm-derive", "cosmwasm-vm", "cosmwasm-check"]);

function versionAbove(v: string, max: [number, number, number]): boolean {
  const p = v.split(".").map((x) => Number.parseInt(x, 10));
  for (let i = 0; i < 3; i++) {
    const a = p[i] ?? 0;
    if (a !== max[i]) return a > max[i]!;
  }
  return false;
}

function lockVersion(lock: string, name: string): { version: string; line: number } | null {
  const lines = lock.split("\n");
  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i]!.trim() === `name = "${name}"`) {
      const m = /^version = "([^"]+)"/.exec(lines[i + 1]!.trim());
      if (m) return { version: m[1]!, line: i + 2 };
    }
  }
  return null;
}

// ---------- the 21 rules ----------

export const RULES: Rule[] = [
  {
    id: "MAINNET_PORT",
    title: "Mainnet REST on port 1317",
    cause: "Port 1317 on the mainnet server answers for an old, different chain, so balances read 0 and ME IDs are missing. The real Hub REST is on port 11317.",
    fix: ["Use http://118.175.0.247:11317 for mainnet REST (16657 for RPC).", "Mainnet is read-only in Shipyard; build and test on testnet."],
    sources: [SOURCES.assetManager],
    priority: 85,
    matchError: (t) => firstMatch(t, /118\.175\.0\.247:1317\b\S*/),
    scan: (files) => scanLines(files, () => true, /118\.175\.0\.247:1317\b/),
  },
  {
    id: "DECIMALS",
    title: "Wrong MEC decimals",
    cause: "MEC has 8 decimals (1 MEC = 100,000,000 umec). Code that uses 6 (Cosmos habit) or 18 (Ethereum habit) shows and sends amounts off by 100x or 10^10.",
    fix: ["Use 8 decimals: mecToUmec / umecToMec from @shipyard-me/sdk, or mec_to_umec in the Rust kit.", "Never use parseEther or formatEther for MEC."],
    sources: [SOURCES.assetManager, SOURCES.meDocs],
    priority: 80,
    matchError: (t) =>
      firstMatch(
        t,
        /\b\d{16,}\s?umec\b/i,
        /coinDecimals:\s*(6|18)\b/,
        /\b(6|18) decimals\b[^\n]*\bME?C\b/i,
        /\bME?C\b[^\n]*\b(6|18) decimals\b/i,
        /\b(1e6|1e18|10\s*\*\*\s*(6|18))\b[^\n]*\bu?mec\b/i,
        /\bu?mec\b[^\n]*\b(1e6|1e18|10\s*\*\*\s*(6|18))\b/i,
      ),
    scan: (files) =>
      scanLines(
        files,
        (f) => isCode(f) && talksToMe(f),
        /parseUnits\([^)]*,\s*(6|18)\s*\)|formatUnits\([^)]*,\s*(6|18)\s*\)|parseEther\(|formatEther\(|coinDecimals:\s*(6|18)\b|\bdecimals:\s*(6|18)\b|\b1e6\b|\b1e18\b|10\s*\*\*\s*(6|18)\b|\b1_000_000\b|\b1000000\b(?!0)/,
      ),
  },
  {
    id: "KEY_PATH",
    title: "Ethereum key path for a me1 account",
    cause: "ME accounts use the Cosmos key path m/44'/118'/0'/0/n. Path 60 (Ethereum) derives a different key, so the address does not match ME Pass or Keplr.",
    fix: ["Use m/44'/118'/0'/0/0 (coin type 118). In CosmJS this is the default: drop the custom hdPaths."],
    sources: [SOURCES.assetManager, SOURCES.meDocs],
    priority: 70,
    matchError: (t) => firstMatch(t, /m\/44'\/60'[\/'\d]*/, /coin[_ ]?type:?\s*=?\s*60\b/i),
    scan: (files) => scanLines(files, (f) => isCode(f) && talksToMe(f), /m\/44'\/60'|coinType:\s*60\b|coin_type\s*=\s*60\b|makeCosmoshubPath|slip10.*60/),
  },
  {
    id: "PREFIX",
    title: "Address prefix is not me",
    cause: "ME addresses use the bech32 prefix me (me1...). A cosmos, evmos or other prefix gives addresses ME rejects.",
    fix: ['Set the prefix to "me" (CosmJS: { prefix: "me" }; Keplr chain info: bech32PrefixAccAddr "me").', "Or convert: shipyard convert <address>."],
    sources: [SOURCES.meDocs],
    priority: 70,
    matchError: (t) => firstMatch(t, /invalid bech32 prefix[^\n]*/i, /expected me, got \w+/i, /invalid (address )?prefix[^\n]*/i, /bech32[^\n]*\bprefix\b[^\n]*/i),
    scan: (files) =>
      scanLines(
        files,
        (f) => isCode(f) && (talksToMe(f) || /@cosmjs|bech32/i.test(f.text)),
        /\b(prefix|bech32Prefix|bech32PrefixAccAddr|addressPrefix|bech32_prefix)\s*[:=]\s*["']([a-z]+)["']/,
        (m) => m[2] !== "me" && !/^me(valoper|valcons|pub|valoperpub|valconspub)$/.test(m[2]!),
      ),
  },
  {
    id: "CHAIN_ID",
    title: "Wrong chain ID",
    cause: "ME testnet is mechain_400-1 (EVM chain 400); mainnet is me-chain. A different chain ID makes signatures fail or wallets refuse the network.",
    fix: ["Testnet: chain ID mechain_400-1, EVM chain ID 400 (0x190).", "Mainnet: me-chain (read-only in Shipyard)."],
    sources: [SOURCES.meDocs],
    priority: 70,
    matchError: (t) => {
      // the SDK's signature error names the chain ID it signed for
      const signed = /chain-id \(([^)]*)\)/i.exec(t);
      if (signed) return ["mechain_400-1", "me-chain"].includes(signed[1]!) ? null : signed[0];
      const mismatch = firstMatch(t, /chain[- ]?id[^\n]*(mismatch|does not match|doesn't match|wrong|invalid)[^\n]*/i, /(mismatch|does not match)[^\n]*chain[- ]?id[^\n]*/i);
      if (mismatch) return mismatch;
      return (t.match(/\bme(?:chain)?[_-]\d+(?:-\d+)?\b/g) ?? []).find((id) => id !== "mechain_400-1") ?? null;
    },
    scan: (files) =>
      scanLines(files, (f) => isCode(f) || CONFIG.test(f.path), /\bme(?:chain)?[_-]\d+(?:-\d+)?\b/g, (m) => m[0] !== "mechain_400-1").concat(
        scanLines(
          files,
          (f) => /explorer-testnet\.me|mechain_400/.test(f.text),
          /\bchain_?id\s*[:=]\s*(0x[0-9a-f]+|\d+)\b/i,
          (m) => Number(m[1]) !== 400,
        ),
      ),
  },
  {
    id: "HTTP_RPC",
    title: "Plain HTTP endpoint in an HTTPS web app",
    cause: "Browsers block http:// requests from an https:// page (mixed content). ME's mainnet endpoints are plain HTTP.",
    fix: [
      "Testnet: use the HTTPS gateways https://beta-hub-1317.explorer-testnet.me (REST) and https://beta-hub-8545.explorer-testnet.me (EVM).",
      "Mainnet: call the http:// endpoint from your server (an API route), not from the browser.",
    ],
    sources: [SOURCES.meDocs, SOURCES.pinkHighland],
    priority: 70,
    matchError: (t) => firstMatch(t, /Mixed Content[^\n]*/i, /blocked:mixed-content/i),
    scan: (files) =>
      isWebApp(files)
        ? scanLines(files, (f) => (isCode(f) || /\.env/.test(f.path)) && !/(^|\/)(api|server|pages\/api)\//.test(f.path), /http:\/\/(118\.175\.0\.247|[a-z0-9.-]*explorer-testnet\.me|[a-z0-9.-]*mec\.me)\S*/)
        : [],
  },
  {
    id: "STARGATE_OFF",
    title: "Stargate queries are disabled on this node",
    cause: "The node your contract runs on predates ME's identity query, so the ME ID query cannot run there. It is not a bug in your contract.",
    fix: ["Use an upgraded ME node (testnet beta-hub endpoints).", "Check the node version: shipyard doctor chain tool node_info."],
    sources: [SOURCES.wageProofDay4, SOURCES.meHubQueries],
    priority: 90,
    matchError: (t) => firstMatch(t, /Stargate queries are disabled/i),
  },
  {
    id: "QUERY_NOT_ALLOWED",
    title: "Contract query outside ME's allowed paths",
    cause: "ME Hub lets contracts call exactly three queries: /metaearth.did.Query/Did, /metaearth.wstaking.Query/FixedDepositForSctPrompt and /metaearth.wstaking.Query/Region. Any other path fails.",
    fix: ["Use the ME ID Kit: me_id, fixed_deposit(q, addr, id) and region.", "To list an account's deposits, read REST /metaearth/wstaking/fixed_deposit_by_acct/{account}/NOT_EXPIRED off-chain."],
    sources: [SOURCES.meHubQueries, SOURCES.findings],
    priority: 70,
    matchError: (t) => firstMatch(t, /'?[^\s']*' path is not allowed from the contract/i, /path is not allowed from the contract/i, /Unsupported query type[^\n]*/i),
    scan: (files) =>
      scanLines(
        files,
        (f) => f.path.endsWith(".rs"),
        /"(\/metaearth\.[A-Za-z.]+\/[A-Za-z]+)"/,
        (m) => !["/metaearth.did.Query/Did", "/metaearth.wstaking.Query/FixedDepositForSctPrompt", "/metaearth.wstaking.Query/Region"].includes(m[1]!),
      ),
  },
  {
    id: "DID_NOT_FOUND",
    title: "\"DID not found\" treated as a failure",
    cause: "codespace did, code 111 means the address has no ME ID. It is an answer (level none), not a broken query. Any other error is a real error.",
    fix: ["Treat code 111 as \"no ME ID\": me_id() in the Rust kit and readMeId() in the SDK already do.", "If the address is a 0x sub-account, look up its main me1 address."],
    sources: [SOURCES.findings, SOURCES.rustKit],
    priority: 75,
    matchError: (t) => firstMatch(t, /codespace:?\s*did,?\s*code:?\s*111/i, /DID not found/i, /ErrDidNotFound/),
    scan: (files) =>
      scanLines(files, (f) => isCode(f) && /\/metaearth\/did\/did|metaearth\.did\.Query/.test(f.text) && !/111|not found/i.test(f.text), /\/metaearth\/did\/did|metaearth\.did\.Query\/Did/),
  },
  {
    id: "DID_INACTIVE",
    title: "Inactive ME ID treated as verified",
    cause: "Only an ACTIVE ME ID counts. An inactive one keeps its level in the record, so checking the level alone lets it through.",
    fix: ["Check status == DID_STATUS_ACTIVE before the level (Rust kit: require_me_id; SDK: meetsLevel).", "Ask the user to re-verify in ME Pass."],
    sources: [SOURCES.findings, SOURCES.rustKit],
    priority: 65,
    matchError: (t) => firstMatch(t, /DID_STATUS_INACTIVE/, /\bME ID[^\n]{0,60}\binactive\b/i, /\binactive\b[^\n]{0,30}\b(ME ID|DID)\b/i, /MeIdError::Inactive/),
    scan: (files) =>
      scanLines(
        files,
        (f) => isCode(f) && /kycLevel|kyc_level/.test(f.text) && /\/metaearth\/did\/did|QueryDid|metaearth\.did/.test(f.text) && !/status|ACTIVE|is_active|require_me_id|meetsLevel/.test(f.text),
        /kycLevel|kyc_level/,
      ),
  },
  {
    id: "RUST_EDITION",
    title: "Dependency needs a newer Rust than 1.78",
    cause: "New versions of zeroize and base64ct need Rust edition 2024, which Rust 1.78 (the toolchain ME's wasm needs) cannot build.",
    fix: ["cargo update -p zeroize --precise 1.8.1", "cargo update -p base64ct --precise 1.6.0", "Keep rust-toolchain.toml at 1.78 and commit Cargo.lock."],
    sources: [SOURCES.wageProofDay4],
    priority: 90,
    matchError: (t) => firstMatch(t, /feature `edition2024` is required/i, /edition2024/i, /requires rustc 1\.(79|[89]\d)(\.\d+)?[^\n]*/),
    scan: (files) => {
      const out: Evidence[] = [];
      for (const f of files.filter((x) => /(^|\/)Cargo\.lock$/.test(x.path))) {
        for (const [name, max] of [["zeroize", [1, 8, 1]], ["base64ct", [1, 6, 0]]] as const) {
          const v = lockVersion(f.text, name);
          if (v && versionAbove(v.version, max as unknown as [number, number, number])) out.push({ file: f.path, line: v.line, text: `${name} ${v.version}` });
        }
      }
      return out;
    },
  },
  {
    id: "SIGNEXT",
    title: "Wasm uses sign-extension opcodes",
    cause: "ME's contract runtime rejects sign-extension opcodes, which Rust emits by default. The upload fails static validation.",
    fix: ["Build with Rust 1.78, then run wasm-opt -Oz --signext-lowering on the .wasm (npx -p binaryen wasm-opt).", "shipyard compile does both."],
    sources: [SOURCES.wageProofDay4],
    priority: 90,
    matchError: (t) => firstMatch(t, /sign[- ]extension[^\n]*/i, /signext|sign_ext/i, /opcode 0xc[0-4]\b[^\n]*/i),
    // build config only: package.json scripts, shell scripts, Makefiles, CI and cargo config
    scan: (files) =>
      scanLines(files, (f) => BUILD_CONFIG.test(f.path), /wasm-opt\b(?![^\n]*signext-lowering)/, (_m, l) => !/^\s*(#|\/\/)/.test(l)),
  },
  {
    id: "CRATE_NAMES",
    title: "Crate names that do not exist",
    cause: "ME's Rust guide names packages that are not on crates.io. The real ones are cosmwasm-std and cosmwasm-schema (plus cw-storage-plus).",
    fix: ['Use cosmwasm-std = "1.5" and cosmwasm-schema = "1.5"; for ME ID use shipyard-me-id.'],
    sources: [SOURCES.wageProofDay4],
    priority: 70,
    matchError: (t) => firstMatch(t, /no matching package named `[^`]+` found/i, /could not find `[^`]+` in registry/i),
    scan: (files) =>
      scanLines(
        files,
        (f) => /(^|\/)Cargo\.toml$/.test(f.path),
        /^\s*((cosmwasm-[a-z-]+)|(metaearth[a-z-]*)|(me-(std|sdk|hub|cosmwasm)[a-z-]*))\s*=/,
        (m, l) => !(m[2] && KNOWN_COSMWASM.has(m[2])) && !/path\s*=/.test(l),
      ),
  },
  {
    id: "EVM_TARGET",
    title: "Contract compiled for a newer EVM",
    cause: "solc 0.8.20+ targets Shanghai and emits PUSH0. Until the day-1 check confirms ME's EVM version, deploys can fail with an invalid opcode.",
    fix: ['Compile for Paris: foundry.toml evm_version = "paris" (Hardhat: settings.evmVersion "paris").', "Shipyard's kit and templates use solc 0.8.24 with Paris."],
    sources: [SOURCES.pinkHighland, SOURCES.findings],
    priority: 70,
    matchError: (t) => firstMatch(t, /invalid opcode[^\n]*/i, /InvalidOpcode|OpcodeNotFound/, /opcode 0x5f[^\n]*/i, /\bPUSH0\b/),
    scan: (files) => {
      const out = scanLines(files, (f) => /(^|\/)(foundry\.toml|hardhat\.config\.(ts|js|cjs|mjs))$/.test(f.path), /evm_?[vV]ersion\s*[:=]\s*["'](shanghai|cancun|prague|osaka)["']/);
      for (const f of files.filter((x) => /(^|\/)foundry\.toml$/.test(x.path))) {
        const solc = /solc(_version)?\s*=\s*["'](\d+\.\d+\.\d+)["']/.exec(f.text);
        if (solc && versionAbove(solc[2]!, [0, 8, 19]) && !/evm_version/.test(f.text)) out.push({ file: f.path, text: `solc ${solc[2]} without evm_version (defaults to Shanghai or later)` });
      }
      return out;
    },
  },
  {
    id: "GAS_PRICE",
    title: "Fee below ME's minimum",
    cause: "ME needs 0.02 umec per gas plus the network fee of 10,000 umec. A lower fee is rejected with insufficient fee (code 13).",
    fix: ["Use gas price 0.02umec (CosmJS: GasPrice.fromString(\"0.02umec\")).", "Gas limit up to 500,000 for contract calls; fee at least 10,000 umec."],
    sources: [SOURCES.meDocs],
    priority: 60,
    matchError: (t) => firstMatch(t, /insufficient fees?;?[^\n]*/i, /gas price[^\n]*(too low|below|minimum)[^\n]*/i, /min(imum)? gas price[^\n]*/i, /code 13 \(codespace: sdk\)[^\n]*/i),
    scan: (files) =>
      scanLines(files, (f) => isCode(f) && talksToMe(f), /GasPrice\.fromString\(\s*["']([\d.]+)umec["']\)|gasPrice\s*[:=]\s*["']([\d.]+)umec["']/, (m) => Number(m[1] ?? m[2]) < 0.02),
  },
  {
    id: "FAUCET",
    title: "Testnet account has no MEC",
    cause: "The account has no testnet MEC, or has never received any (CosmJS then says the account does not exist).",
    fix: [`Claim testnet MEC at ${SOURCES.faucet}. One claim per address per 24 hours.`, "Check with shipyard balance <address>."],
    sources: [SOURCES.faucet, SOURCES.meDocs],
    priority: 40,
    matchError: (t) =>
      firstMatch(t, /insufficient funds[^\n]*/i, /spendable balance[^\n]*/i, /Account '?[a-z0-9]*'? ?does not exist on chain[^\n]*/i, /account [a-z0-9]+ not found/i, /faucet[^\n]*(24|once|already|limit)[^\n]*/i, /already claimed[^\n]*/i),
  },
  {
    id: "SOLIDITY_ME_ID",
    title: "Solidity cannot read ME ID directly",
    cause: "ME Hub's EVM has only Ethereum's standard precompiles; nothing reads the identity module. A Solidity contract cannot query ME ID itself.",
    fix: ["Use the Solidity ME ID Kit: MeIdRegistry plus a 2 of 3 attestation (shipyard attest), and onlyMeId or withMeId from MeIdGated."],
    sources: [SOURCES.wageProofEvm, SOURCES.solidityKit],
    priority: 30,
    matchError: (t) =>
      /solidity|\.sol\b|\bevm\b|precompile|metamask|ethers|hardhat|foundry|forge/i.test(t) && /\bme ?id\b|\bdid\b|\bkyc|identity/i.test(t)
        ? firstMatch(t, /[^\n]*(precompile|identity|\bdid\b|kyc|me ?id)[^\n]*/i)
        : null,
    scan: (files) =>
      scanLines(files, (f) => f.path.endsWith(".sol") && !/MeIdGated|MeIdRegistry|IMeIdRegistry/.test(f.text), /metaearth|\bIDid\b|DidQuery|\bkycLevel\s*\(|precompile|0x0{30,}8\d{2}\b/i),
  },
  {
    id: "ADDRESS_CONVERT",
    title: "Hashing to convert me1 and 0x",
    cause: "me1... and 0x... are the same 20 bytes in two encodings. Hashing again (keccak, sha256, ripemd160) makes a different, unrelated address.",
    fix: ["Re-encode the bytes: toMe1 / toEvm from @shipyard-me/sdk, or shipyard convert <address>."],
    sources: [SOURCES.meDocs, SOURCES.findings],
    priority: 60,
    matchError: (t) =>
      firstMatch(
        t,
        /(keccak|sha256|ripemd|hash)[^\n]*(bech32|me1)[^\n]*/i,
        /(bech32|me1)[^\n]*(keccak|sha256|ripemd)[^\n]*/i,
        /me1[02-9ac-hj-np-z]{6,}[^\n]*(does not match|doesn't match|mismatch|different)[^\n]*0x[0-9a-fA-F]{6,}/i,
        /0x[0-9a-fA-F]{6,}[^\n]*(does not match|doesn't match|mismatch|different)[^\n]*me1[02-9ac-hj-np-z]{6,}/i,
      ),
    // deriving an address from a public key is correct; hashing an address is the trap
    scan: (files) =>
      scanLines(
        files,
        isCode,
        /(toBech32|bech32\.encode|toWords)[^\n]*(keccak|sha256|ripemd160)|(keccak|sha256|ripemd160)[^\n]*(toBech32|bech32\.encode|toWords)/i,
        (_m, l) => !/pub_?key|public_?key|\bpoint\b|\bpk\b/i.test(l),
      ),
  },
  {
    id: "NO_TEST_ME_ID",
    title: "Test wallet has no ME ID",
    cause: "The wallet you test with has no active ME ID, so ME ID checks refuse it. Testnet ME IDs are few and must be requested.",
    fix: [`Get a testnet ME ID through ME Pass and the faucet page: ${SOURCES.faucet}.`, "Check it with shipyard meid <address>. If it is a sub-account, use its main me1 address."],
    sources: [SOURCES.faucet, SOURCES.wageProofMeId],
    priority: 65,
    // 0x1415d0a1 is NotVerified(address,uint8,uint8) from MeIdGated, as an undecoded revert
    matchError: (t) => firstMatch(t, /\bNO_ME_ID\b/, /has no ME ID/i, /\bNo ME ID\b/i, /MeIdError::NotFound/, /\bNotVerified\(/, /\bNoMeId\(/, /0x1415d0a1[0-9a-f]*/i),
  },
  {
    id: "FLOAT_OPS",
    title: "Wasm contains float instructions",
    cause:
      "ME's contract runtime rejects any wasm with a float instruction, even one that never runs. Rust links float code for f32/f64 values and for float formatting, which serde pulls in when a custom Visitor falls back to its default type errors (de::Unexpected).",
    fix: [
      "Remove f32 and f64 from contract code; use integers or Decimal.",
      "In custom serde Visitors, override visit_bool, visit_f64, visit_unit, visit_none, visit_seq and visit_map with E::custom messages.",
      "Check the build: npx -p binaryen wasm-opt artifacts/x.wasm --print | grep -c 'f64\\.' must print 0.",
    ],
    sources: [SOURCES.findings, SOURCES.rustKit],
    priority: 90,
    matchError: (t) => firstMatch(t, /Float operator detected[^\n]*/i, /use of floats is not supported[^\n]*/i),
    scan: (files) =>
      scanLines(
        files,
        (f) => /(^|\/)src\/.*\.rs$/.test(f.path) && !/(^|\/)(tests?|mock)[^/]*\.rs$/.test(f.path),
        /\b(f32|f64)\b/,
        // a visitor that refuses floats (fn visit_f64) is the fix, not the trap
        (_m, l) => !/^\s*\/\//.test(l) && !/fn visit_f(32|64)\b/.test(l),
      ),
  },
  {
    id: "BOND_NOT_SCT",
    title: "Fixed deposit was not made for contracts",
    cause:
      "A contract can only read fixed deposits made with MsgDoFixedDepositForSctPrompt. ME's allowed query (FixedDepositForSctPrompt) answers 'fixed deposit not found' (staking code 1115) for an ordinary MsgDoFixedDeposit, even when the deposit exists.",
    fix: [
      "Make the bond with /metaearth.wstaking.MsgDoFixedDepositForSctPrompt (account, principal in umec, term), from a wallet with an ME ID.",
      "Find a user's deposit IDs off-chain with GET /metaearth/wstaking/fixed_deposit_by_acct/{account}/NOT_EXPIRED.",
    ],
    sources: [SOURCES.findings, SOURCES.meHubQueries],
    priority: 75,
    matchError: (t) => firstMatch(t, /fixed deposit query failed: codespace: staking, code: 1115[^\n]*/i, /can not found doFixedDeposit for sct prompt[^\n]*/i),
    scan: (files) => scanLines(files, isCode, /MsgDoFixedDeposit(?!ForSctPrompt)\b/),
  },
];

export function ruleById(id: RuleId): Rule {
  const r = RULES.find((x) => x.id === id);
  if (!r) throw new Error(`no rule ${id}`);
  return r;
}
