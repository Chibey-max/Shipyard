/** A source link as a SourceCard shows it: the repo (or host) and the file path. */
export function sourceParts(u: string): { repo: string; path: string } {
  try {
    const url = new URL(u);
    if (url.hostname === "github.com") {
      const [owner, repo, , , ...rest] = url.pathname.split("/").filter(Boolean);
      return { repo: `${owner}/${repo}`, path: rest.length ? rest.join("/") : "README.md" };
    }
    return { repo: url.hostname, path: url.pathname.replace(/^\//, "") || "index" };
  } catch {
    return { repo: "source", path: u };
  }
}
