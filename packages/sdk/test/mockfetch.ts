/** Routes fetch by URL path to canned JSON answers. */
export function mockFetch(routes: Record<string, unknown | ((url: URL) => Response)>, calls: string[] = []): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    calls.push(url.pathname + url.search);
    for (const [prefix, answer] of Object.entries(routes)) {
      if ((url.pathname + url.search).startsWith(prefix)) {
        return typeof answer === "function" ? (answer as (u: URL) => Response)(url) : Response.json(answer);
      }
    }
    return Response.json({ code: 5, message: "Not Found" }, { status: 404 });
  }) as typeof fetch;
}
