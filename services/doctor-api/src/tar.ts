// A small streaming reader for gzipped tar files (GitHub's repo tarballs), so the index build needs no
// extra dependency and never holds a whole repository in memory.
import { createGunzip } from "node:zlib";
import { Readable } from "node:stream";

export interface TarEntry {
  path: string;
  size: number;
  /** the file body; empty for anything that is not a regular file */
  body: Buffer;
}

function str(b: Buffer, start: number, len: number): string {
  const s = b.subarray(start, start + len);
  const nul = s.indexOf(0);
  return (nul === -1 ? s : s.subarray(0, nul)).toString("utf8");
}

function octal(b: Buffer, start: number, len: number): number {
  const s = str(b, start, len).trim();
  return s ? parseInt(s, 8) : 0;
}

/** Reads `path=` from a pax extended header. */
function paxPath(body: Buffer): string | undefined {
  let i = 0;
  while (i < body.length) {
    const sp = body.indexOf(0x20, i);
    if (sp === -1) break;
    const len = parseInt(body.subarray(i, sp).toString(), 10);
    if (!len) break;
    const rec = body.subarray(sp + 1, i + len - 1).toString("utf8");
    if (rec.startsWith("path=")) return rec.slice(5);
    i += len;
  }
  return undefined;
}

/** Yields every regular file in a tar stream. `want` decides which bodies to keep. */
export async function* readTar(stream: AsyncIterable<Buffer>, want: (path: string, size: number) => boolean = () => true): AsyncGenerator<TarEntry> {
  let buf: Buffer = Buffer.alloc(0);
  let longName: string | undefined;
  const it = stream[Symbol.asyncIterator]();
  let done = false;

  async function need(n: number): Promise<boolean> {
    while (buf.length < n && !done) {
      const r = await it.next();
      if (r.done) done = true;
      else buf = buf.length ? Buffer.concat([buf, r.value]) : r.value;
    }
    return buf.length >= n;
  }

  while (await need(512)) {
    const h = buf.subarray(0, 512);
    if (h.every((x) => x === 0)) break;
    const size = octal(h, 124, 12);
    const type = String.fromCharCode(h[156] ?? 0x30);
    const prefix = str(h, 345, 155);
    const name = str(h, 0, 100);
    const padded = Math.ceil(size / 512) * 512;
    buf = buf.subarray(512);
    const path = longName ?? (prefix ? `${prefix}/${name}` : name);
    const isFile = type === "0" || type === "\0";
    const keep = type === "x" || type === "L" || (isFile && want(path, size));
    let body = Buffer.alloc(0);
    if (keep) {
      if (!(await need(padded))) break;
      body = Buffer.from(buf.subarray(0, size));
      buf = buf.subarray(padded);
    } else {
      let skip = padded;
      while (skip > 0) {
        if (!buf.length && !(await need(1))) break;
        const n = Math.min(skip, buf.length);
        buf = buf.subarray(n);
        skip -= n;
      }
    }
    if (type === "x") {
      longName = paxPath(body);
      continue;
    }
    if (type === "L") {
      longName = str(body, 0, body.length);
      continue;
    }
    longName = undefined;
    if (isFile && keep) yield { path, size, body };
  }
}

/** Gunzips a web stream (a fetch body) into a Node stream of Buffers. */
export function gunzip(body: ReadableStream<Uint8Array>): AsyncIterable<Buffer> {
  return Readable.fromWeb(body as never).pipe(createGunzip());
}
