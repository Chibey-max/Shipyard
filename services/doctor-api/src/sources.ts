// What Doctor's knowledge index reads (DOC-02): ME's own repositories, fetched fresh from GitHub on
// every build; the upstream code ME runs, pinned to the versions in me-hub's go.mod; and Shipyard's
// own casebook, findings and package docs.

export interface RepoSource {
  kind: "repo";
  /** owner/name on GitHub */
  repo: string;
  /** a branch, or a tag when `tag` is set */
  branch: string;
  tag?: boolean;
  /** only files whose path matches are indexed (upstream repos are large; ME's own are read whole) */
  include?: RegExp;
  /** short label shown in answers */
  label: string;
}

export interface LocalSource {
  kind: "local";
  /** path from the Shipyard repo root */
  path: string;
  /** where the file lives on GitHub, for citations */
  url: string;
  label: string;
}

export type Source = RepoSource | LocalSource;

export const SOURCES: Source[] = [
  { kind: "repo", repo: "openmetaearth/me-hub", branch: "main", label: "me-hub" },
  { kind: "repo", repo: "openmetaearth/ethermint", branch: "main", label: "ethermint (ME fork)" },
  { kind: "repo", repo: "openmetaearth/me-docs", branch: "main", label: "me-docs" },
  { kind: "repo", repo: "openmetaearth/meta-earth-js-sdk", branch: "master", label: "ME JS SDK" },
  { kind: "repo", repo: "openmetaearth/meta-earth-python-sdk", branch: "main", label: "ME Python SDK" },
  { kind: "repo", repo: "openmetaearth/openroll", branch: "main", label: "openroll" },
  // Upstream code ME Hub runs, at the versions in me-hub's go.mod (checked Dec 11, 2026). Only the
  // files that raise or explain errors developers see.
  {
    kind: "repo",
    repo: "openmetaearth/cosmos-sdk",
    branch: "v0.47.13-me-collect-genesis",
    tag: true,
    include: /^(types\/errors\/errors\.go|x\/auth\/ante\/(sigverify|fee|basic|validator_tx_fee|setup)\.go|x\/[a-z]+\/(types\/)?errors\.go|x\/bank\/keeper\/(send|keeper)\.go|x\/[a-z]+\/client\/cli\/(tx|query)\.go|crypto\/keyring\/errors\.go|baseapp\/baseapp\.go)$/,
    label: "Cosmos SDK 0.47 (ME fork)",
  },
  {
    kind: "repo",
    repo: "CosmWasm/wasmd",
    branch: "v0.43.0",
    tag: true,
    include: /^(x\/wasm\/types\/(errors|validation|params)\.go|x\/wasm\/client\/cli\/[a-z_]+\.go|x\/wasm\/keeper\/(keeper|msg_server|gas_register|query_plugins)\.go|app\/wasm\.go|x\/wasm\/README\.md)$/,
    label: "wasmd 0.43",
  },
  {
    kind: "repo",
    repo: "CosmWasm/cosmwasm",
    branch: "v1.5.8",
    tag: true,
    include: /^(packages\/std\/src\/errors\/[a-z_]+\.rs|packages\/vm\/src\/(errors\/[a-z_]+\.rs|compatibility\.rs|capabilities\.rs)|docs\/[A-Z_]+\.md|MIGRATING\.md)$/,
    label: "CosmWasm 1.5",
  },
  {
    kind: "repo",
    repo: "ethereum/go-ethereum",
    branch: "v1.10.26",
    tag: true,
    include: /^(core\/(error|tx_pool|state_transition)\.go|core\/vm\/(errors|evm|instructions)\.go|accounts\/abi\/(error|abi)\.go)$/,
    label: "go-ethereum 1.10",
  },
  {
    kind: "repo",
    repo: "OpenZeppelin/openzeppelin-contracts",
    branch: "v4.9.6",
    tag: true,
    include: /^contracts\/(access|security|token|utils|proxy)\/(?!.*mocks).*\.sol$/,
    label: "OpenZeppelin 4.9",
  },
  {
    kind: "repo",
    repo: "OpenZeppelin/openzeppelin-contracts",
    branch: "v5.0.2",
    tag: true,
    include: /^contracts\/(access|token|utils|proxy|interfaces\/draft-IERC6093)\/?(?!.*mocks).*\.sol$/,
    label: "OpenZeppelin 5.0",
  },
  ...[
    ["docs/doctor-casebook.md", "Shipyard casebook"],
    ["README.md", "Shipyard"],
    ["docs/findings.md", "Shipyard findings"],
    ["packages/sdk/README.md", "Shipyard SDK"],
    ["packages/cli/README.md", "Shipyard CLI"],
    ["packages/mcp/README.md", "Shipyard MCP"],
    ["packages/doctor/README.md", "Shipyard Doctor"],
    ["packages/create-me-dapp/README.md", "create-me-dapp"],
    ["contracts/cosmwasm/me-id/README.md", "ME ID Kit for Rust"],
    ["contracts/solidity/README.md", "ME ID Kit for Solidity"],
    ["services/attester/README.md", "Shipyard attester"],
  ].map(([path, label]): LocalSource => ({ kind: "local", path: path!, url: `https://github.com/Chibey-max/Shipyard/blob/main/${path}`, label: label! })),
];

/** Text files worth indexing. Generated code, lockfiles, vendored and binary files are skipped. */
const KEEP = /\.(go|proto|md|mdx|ts|tsx|js|mjs|py|rs|sol|toml|ya?ml|json|sh)$/i;
const SKIP = [
  /\.pb(\.gw)?\.go$/,
  /_pb2(_grpc)?\.py$/,
  /\.min\.js$/,
  /(^|\/)(node_modules|vendor|dist|build|third_party|\.git|\.github)\//,
  /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|go\.sum|Cargo\.lock)$/,
  /(^|\/)(swagger|openapi)[^/]*\.(json|ya?ml)$/i,
  /(^|\/)client\/docs\//,
  // generated protobuf clients, repeated per module: noise that buries the real code
  /(^|\/)(ts-client|me-client-ts)\//,
  /(^|\/)compiled_contracts\//,
  /(^|\/)\.gitleaks\.toml$/,
];

export const MAX_FILE_BYTES = 200_000;

export function keepFile(path: string, size: number): boolean {
  return size > 0 && size <= MAX_FILE_BYTES && KEEP.test(path) && !SKIP.some((r) => r.test(path));
}

export function blobUrl(repo: string, branch: string, path: string, from: number, to: number): string {
  return `https://github.com/${repo}/blob/${branch}/${path}#L${from}-L${to}`;
}
