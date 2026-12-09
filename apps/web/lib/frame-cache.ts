/**
 * The stage's camera move: an MP4 decoded once into a cache of JPEG frames, so it can be scrubbed
 * forwards and backwards. WebCodecs decodes the samples (the MP4 is parsed here, no library); when
 * WebCodecs is missing it falls back to grabbing frames while a hidden video plays once.
 */

type Frame = { ts: number; blob: Blob };
type Sample = { offset: number; size: number; key: boolean; ts: number; dur: number };
type Track = { codec: string; width: number; height: number; description: Uint8Array; samples: Sample[] };

const W = 1280;
const H = 720;

export type FrameCache = {
  /** Frames decoded so far, in presentation order. */
  frames: Frame[];
  /** How many frames the clip has (known once the MP4 is parsed). */
  total: number;
  /** True once every frame is cached: only then can a move run end to end. */
  ready: () => boolean;
  done: Promise<void>;
  abort: () => void;
};

export function loadFrames(url: string): FrameCache {
  const frames: Frame[] = [];
  const ctl = new AbortController();
  let complete = false;
  const cache: FrameCache = {
    frames,
    total: 121,
    ready: () => complete && frames.length > 20,
    done: Promise.resolve(),
    abort: () => ctl.abort(),
  };
  const push = (f: Frame) => {
    let i = frames.length;
    while (i > 0 && frames[i - 1].ts > f.ts) i--;
    frames.splice(i, 0, f);
  };
  cache.done = (async () => {
    const res = await fetch(url, { mode: "cors", signal: ctl.signal });
    if (!res.ok) throw new Error(`clip ${res.status}`);
    const buf = await res.arrayBuffer();
    const track = parseMp4(buf);
    if (track) cache.total = track.samples.length;
    const ok = track && (await decodeWebCodecs(buf, track, push, ctl.signal).then(() => true, () => false));
    if (!ok && !ctl.signal.aborted) {
      frames.length = 0;
      await grabFromVideo(buf, push, ctl.signal);
      cache.total = Math.max(frames.length, 1);
    }
    complete = !ctl.signal.aborted;
  })().catch((e) => console.warn("[stage] camera clip unavailable, crossfading instead:", e));
  return cache;
}

/* ------------------------------------------------------------------ MP4 */

type Box = { type: string; body: number; end: number };

function* boxes(dv: DataView, start: number, end: number): Generator<Box> {
  let p = start;
  while (p + 8 <= end) {
    let size = dv.getUint32(p);
    const type = String.fromCharCode(dv.getUint8(p + 4), dv.getUint8(p + 5), dv.getUint8(p + 6), dv.getUint8(p + 7));
    let hdr = 8;
    if (size === 1) {
      size = Number(dv.getBigUint64(p + 8));
      hdr = 16;
    } else if (size === 0) size = end - p;
    if (size < hdr) return;
    yield { type, body: p + hdr, end: Math.min(p + size, end) };
    p += size;
  }
}

const child = (dv: DataView, b: Box, type: string) => {
  for (const c of boxes(dv, b.body, b.end)) if (c.type === type) return c;
  return undefined;
};
const path = (dv: DataView, b: Box | undefined, ...types: string[]) => {
  let cur = b;
  for (const t of types) cur = cur && child(dv, cur, t);
  return cur;
};

function parseMp4(buf: ArrayBuffer): Track | null {
  const dv = new DataView(buf);
  let moov: Box | undefined;
  for (const b of boxes(dv, 0, buf.byteLength)) if (b.type === "moov") moov = b;
  if (!moov) return null;

  for (const trak of boxes(dv, moov.body, moov.end)) {
    if (trak.type !== "trak") continue;
    const mdia = child(dv, trak, "mdia");
    const hdlr = mdia && child(dv, mdia, "hdlr");
    if (!mdia || !hdlr || String.fromCharCode(...new Uint8Array(buf, hdlr.body + 8, 4)) !== "vide") continue;

    const mdhd = child(dv, mdia, "mdhd");
    if (!mdhd) return null;
    const timescale = dv.getUint8(mdhd.body) === 1 ? dv.getUint32(mdhd.body + 20) : dv.getUint32(mdhd.body + 12);
    const stbl = path(dv, mdia, "minf", "stbl");
    if (!stbl) return null;

    // stsd: one avc1 sample entry; its child boxes start after 8 + 70 bytes of VisualSampleEntry
    const stsd = child(dv, stbl, "stsd");
    if (!stsd) return null;
    const entry = boxes(dv, stsd.body + 8, stsd.end).next().value as Box | undefined;
    if (!entry || !/^avc[13]$/.test(entry.type)) return null;
    const width = dv.getUint16(entry.body + 24);
    const height = dv.getUint16(entry.body + 26);
    let avcC: Box | undefined;
    for (const c of boxes(dv, entry.body + 78, entry.end)) if (c.type === "avcC") avcC = c;
    if (!avcC) return null;
    const description = new Uint8Array(buf.slice(avcC.body, avcC.end));
    const hex = (n: number) => n.toString(16).padStart(2, "0");
    const codec = `avc1.${hex(description[1])}${hex(description[2])}${hex(description[3])}`;

    const table = (type: string) => child(dv, stbl, type);
    const stsz = table("stsz");
    const stsc = table("stsc");
    const stco = table("stco") ?? table("co64");
    const stts = table("stts");
    if (!stsz || !stsc || !stco || !stts) return null;

    const fixed = dv.getUint32(stsz.body + 4);
    const count = dv.getUint32(stsz.body + 8);
    const sizes = Array.from({ length: count }, (_, i) => fixed || dv.getUint32(stsz.body + 12 + i * 4));

    const chunkCount = dv.getUint32(stco.body + 4);
    const wide = stco.type === "co64";
    const chunkOffsets = Array.from({ length: chunkCount }, (_, i) => (wide ? Number(dv.getBigUint64(stco.body + 8 + i * 8)) : dv.getUint32(stco.body + 8 + i * 4)));

    const runs = Array.from({ length: dv.getUint32(stsc.body + 4) }, (_, i) => ({
      first: dv.getUint32(stsc.body + 8 + i * 12),
      per: dv.getUint32(stsc.body + 12 + i * 12),
    }));

    const deltas: number[] = [];
    for (let i = 0, n = dv.getUint32(stts.body + 4); i < n; i++) {
      const c = dv.getUint32(stts.body + 8 + i * 8);
      const d = dv.getUint32(stts.body + 12 + i * 8);
      for (let k = 0; k < c; k++) deltas.push(d);
    }
    const offsetsCt: number[] = [];
    const ctts = table("ctts");
    if (ctts) {
      for (let i = 0, n = dv.getUint32(ctts.body + 4); i < n; i++) {
        const c = dv.getUint32(ctts.body + 8 + i * 8);
        const o = dv.getInt32(ctts.body + 12 + i * 8);
        for (let k = 0; k < c; k++) offsetsCt.push(o);
      }
    }
    const stss = table("stss");
    const keys = stss ? new Set(Array.from({ length: dv.getUint32(stss.body + 4) }, (_, i) => dv.getUint32(stss.body + 8 + i * 4) - 1)) : null;

    const samples: Sample[] = [];
    let s = 0;
    let dts = 0;
    for (let c = 0; c < chunkCount && s < count; c++) {
      let per = 0;
      for (const r of runs) if (r.first <= c + 1) per = r.per;
      let off = chunkOffsets[c];
      for (let k = 0; k < per && s < count; k++, s++) {
        const dur = deltas[s] ?? deltas[deltas.length - 1] ?? 1;
        const cts = dts + (offsetsCt[s] ?? 0);
        samples.push({ offset: off, size: sizes[s], key: keys ? keys.has(s) : true, ts: Math.round((cts * 1e6) / timescale), dur: Math.round((dur * 1e6) / timescale) });
        off += sizes[s];
        dts += dur;
      }
    }
    return { codec, width, height, description, samples };
  }
  return null;
}

/* ------------------------------------------------------------------ decoders */

function frameCanvas() {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  return [c, c.getContext("2d")!] as const;
}

async function decodeWebCodecs(buf: ArrayBuffer, t: Track, push: (f: Frame) => void, signal: AbortSignal) {
  if (typeof VideoDecoder === "undefined") throw new Error("no WebCodecs");
  const config: VideoDecoderConfig = { codec: t.codec, codedWidth: t.width, codedHeight: t.height, description: t.description };
  const support = await VideoDecoder.isConfigSupported(config);
  if (!support.supported) throw new Error("codec");

  const [canvas, ctx] = frameCanvas();
  const pending: Promise<void>[] = [];
  let failed: unknown = null;
  const decoder = new VideoDecoder({
    output: (frame) => {
      ctx.drawImage(frame, 0, 0, W, H);
      const ts = frame.timestamp;
      frame.close();
      pending.push(
        new Promise((done) =>
          canvas.toBlob(
            (b) => {
              if (b) push({ ts, blob: b });
              done();
            },
            "image/jpeg",
            0.86,
          ),
        ),
      );
    },
    error: (e) => {
      failed = e;
    },
  });
  decoder.configure(config);
  for (const s of t.samples) {
    if (signal.aborted || failed) break;
    decoder.decode(new EncodedVideoChunk({ type: s.key ? "key" : "delta", timestamp: s.ts, duration: s.dur, data: new Uint8Array(buf, s.offset, s.size) }));
    // keep the queue short so frames come out while the rest decodes
    while (decoder.decodeQueueSize > 8 && !failed) await new Promise((r) => setTimeout(r, 4));
  }
  if (!failed) await decoder.flush().catch((e) => (failed = e));
  if (decoder.state !== "closed") decoder.close();
  await Promise.all(pending);
  if (failed) throw failed;
}

async function grabFromVideo(buf: ArrayBuffer, push: (f: Frame) => void, signal: AbortSignal) {
  const v = document.createElement("video");
  if (!("requestVideoFrameCallback" in v)) return;
  const src = URL.createObjectURL(new Blob([buf], { type: "video/mp4" }));
  v.muted = true;
  v.playsInline = true;
  v.src = src;
  const [canvas, ctx] = frameCanvas();
  await new Promise<void>((done) => {
    const grab = (_now: number, meta: VideoFrameCallbackMetadata) => {
      ctx.drawImage(v, 0, 0, W, H);
      const ts = Math.round(meta.mediaTime * 1e6);
      canvas.toBlob((b) => b && push({ ts, blob: b }), "image/jpeg", 0.86);
      if (!v.ended && !signal.aborted) v.requestVideoFrameCallback(grab);
    };
    v.requestVideoFrameCallback(grab);
    v.onended = () => done();
    v.onerror = () => done();
    signal.addEventListener("abort", () => done());
    v.play().catch(() => done());
  });
  v.pause();
  v.removeAttribute("src");
  URL.revokeObjectURL(src);
}

/* ------------------------------------------------------------------ scrubber */

/** Draws frame round(p * (total - 1)) to a canvas, decoding a few frames ahead and drawing the
 *  nearest decoded frame at or behind the target while the target itself decodes. */
export class Scrubber {
  private bitmaps = new Map<number, ImageBitmap>();
  private inflight = new Set<number>();
  private target = 0;
  private dir = 1;
  private ctx: CanvasRenderingContext2D;

  constructor(
    private cache: FrameCache,
    canvas: HTMLCanvasElement,
  ) {
    this.ctx = canvas.getContext("2d")!;
  }

  private ensure(i: number) {
    const f = this.cache.frames[i];
    if (!f || this.bitmaps.has(i) || this.inflight.has(i) || this.inflight.size >= 4) return;
    this.inflight.add(i);
    createImageBitmap(f.blob)
      .then((bm) => {
        this.inflight.delete(i);
        this.bitmaps.set(i, bm);
        this.evict();
      })
      .catch(() => this.inflight.delete(i));
  }

  private evict() {
    if (this.bitmaps.size <= 24) return;
    for (const [i, bm] of this.bitmaps) {
      if (Math.abs(i - this.target) > 10) {
        bm.close();
        this.bitmaps.delete(i);
      }
    }
  }

  /** Decode both ends so the first frame of either direction is ready. */
  warm() {
    const last = this.cache.frames.length - 1;
    for (let k = 0; k < 4; k++) this.ensure(k);
    if (last > 8) for (let k = 0; k < 4; k++) this.ensure(last - k);
  }

  /** Returns true when a frame was drawn. */
  draw(p: number): boolean {
    const avail = this.cache.frames.length;
    if (!avail) return false;
    const want = Math.min(Math.round(p * (this.cache.total - 1)), avail - 1);
    this.dir = want === this.target ? this.dir : want > this.target ? 1 : -1;
    this.target = want;
    for (let k = 0; k <= 6; k++) this.ensure(want + this.dir * k);
    for (let j = want, n = 0; j >= 0 && j < avail && n < 14; j -= this.dir, n++) {
      const bm = this.bitmaps.get(j);
      if (bm) {
        this.ctx.drawImage(bm, 0, 0, W, H);
        return true;
      }
    }
    return false;
  }

  destroy() {
    for (const bm of this.bitmaps.values()) bm.close();
    this.bitmaps.clear();
  }
}
