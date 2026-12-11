// What Doctor's knowledge index reads (DOC-02): ME's own repositories, fetched fresh from GitHub on
// every build, plus Shipyard's casebook of verified ME facts.

export interface RepoSource {
  kind: "repo";
  /** owner/name on GitHub */
  repo: string;
  branch: string;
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
  {
    kind: "local",
    path: "docs/findings.md",
    url: "https://github.com/Chibey-max/Shipyard/blob/main/docs/findings.md",
    label: "Shipyard casebook",
  },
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
