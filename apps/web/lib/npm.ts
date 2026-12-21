/** The six packages Shipyard publishes on npm, in the order the site lists them. */
export const NPM_PACKAGES = [
  "@shipyard-me/cli",
  "@shipyard-me/sdk",
  "@shipyard-me/doctor",
  "@shipyard-me/contracts",
  "shipyard-mcp",
  "create-me-dapp",
] as const;

export type NpmPackage = (typeof NPM_PACKAGES)[number];

export type NpmDownloads = {
  updatedAt: string;
  /** first day counted: the start of npm's 30-day window, or the first release when that came later */
  from: string;
  /** the latest whole day npm has counted (UTC) */
  to: string;
  /** true when `from` is the day of the first release, not the start of npm's 30-day window */
  sinceRelease: boolean;
  /** every package together, from `from` to `to` */
  total: number;
  /** every package together, one entry per day from `from` to `to` */
  days: { date: string; downloads: number }[];
  /** days on which a version went out, with the last version of each package that day */
  releases: { date: string; packages: { name: string; version: string; count: number }[] }[];
  packages: { name: string; total: number; url: string; days: number[]; releases: string[] }[];
};

type Range = { downloads: { day: string; downloads: number }[] };
type Registry = { versions?: Record<string, unknown>; time?: Record<string, string> };

// npm counts downloads once a day, so one read an hour is plenty; a warm server answers from memory.
const TTL = 60 * 60 * 1000;
let cache: { at: number; value: NpmDownloads } | null = null;
let inflight: Promise<NpmDownloads> | null = null;

async function range(name: string): Promise<Range["downloads"]> {
  const r = await fetch(`https://api.npmjs.org/downloads/range/last-month/${name}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`npm answered ${r.status} for ${name}`);
  const b = (await r.json()) as Range;
  if (!Array.isArray(b.downloads)) throw new Error(`npm gave no days for ${name}`);
  return b.downloads;
}

/** Every published version and when it went out. Pre-releases (0.0.0-stage) were staging runs, not releases. */
async function published(name: string): Promise<{ version: string; at: string }[]> {
  try {
    const r = await fetch(`https://registry.npmjs.org/${name.replace("/", "%2f")}`, {
      signal: AbortSignal.timeout(8000),
      headers: { accept: "application/json" },
    });
    if (!r.ok) return [];
    const b = (await r.json()) as Registry;
    const live = new Set(Object.keys(b.versions ?? {}));
    return Object.entries(b.time ?? {})
      .filter(([v]) => live.has(v) && !v.includes("-"))
      .map(([version, at]) => ({ version, at }))
      .sort((x, y) => x.at.localeCompare(y.at));
  } catch {
    // the chart loses its release flags; the counts still stand
    return [];
  }
}

async function read(): Promise<NpmDownloads> {
  const [ranges, versions] = await Promise.all([Promise.all(NPM_PACKAGES.map(range)), Promise.all(NPM_PACKAGES.map(published))]);
  const window = [...new Set(ranges.flatMap((r) => r.map((d) => d.day)))].sort();
  if (!window.length) throw new Error("npm gave no days");
  const to = window.at(-1)!;

  // Start at the first release when it falls inside npm's window: every day before it is a zero by definition.
  // Without the registry, the first day anything was downloaded stands in for it.
  const first =
    versions
      .flat()
      .map((v) => v.at.slice(0, 10))
      .sort()[0] ?? window.find((d) => ranges.some((r) => r.some((x) => x.day === d && x.downloads > 0)));
  const from = first && first > window[0] && first <= to ? first : window[0];
  const dates = window.filter((d) => d >= from);

  const packages = NPM_PACKAGES.map((name, i) => {
    const byDay = new Map(ranges[i].map((d) => [d.day, d.downloads]));
    const days = dates.map((d) => byDay.get(d) ?? 0);
    const releases = [...new Set(versions[i].map((v) => v.at.slice(0, 10)).filter((d) => d >= from && d <= to))];
    return { name, total: days.reduce((n, v) => n + v, 0), url: `https://www.npmjs.com/package/${name}`, days, releases };
  });

  const releases = [...new Set(packages.flatMap((p) => p.releases))].sort().map((date) => ({
    date,
    packages: NPM_PACKAGES.flatMap((name, i) => {
      const that = versions[i].filter((v) => v.at.startsWith(date));
      return that.length ? [{ name, version: that.at(-1)!.version, count: that.length }] : [];
    }),
  }));

  return {
    updatedAt: new Date().toISOString(),
    from,
    to,
    sinceRelease: from !== window[0],
    total: packages.reduce((n, p) => n + p.total, 0),
    days: dates.map((date, j) => ({ date, downloads: packages.reduce((n, p) => n + p.days[j], 0) })),
    releases,
    packages,
  };
}

export async function getNpmDownloads(): Promise<NpmDownloads> {
  if (cache && Date.now() - cache.at < TTL) return cache.value;
  inflight ??= read()
    .then((value) => {
      cache = { at: Date.now(), value };
      return value;
    })
    .finally(() => (inflight = null));
  return inflight;
}
