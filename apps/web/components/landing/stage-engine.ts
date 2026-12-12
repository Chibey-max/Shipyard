import { type FrameCache, loadFrames, Scrubber } from "@/lib/frame-cache";
import { FORGE } from "@/lib/forge";

/* Timings follow the Forge Gate reel, measured frame by frame. All motion is transform or opacity. */
const QOUT = "cubic-bezier(.25,1,.5,1)";
const COUT = "cubic-bezier(.33,1,.68,1)";
const CIN = "cubic-bezier(.32,0,.67,0)";
/** Letter fade-up delays: the reel's 1, 2, 5, 4, 3, 6 order, carried on for "Shipyard"'s 8 letters. */
const LETTER_DELAYS = [0, 100, 270, 240, 200, 370, 320, 430];
const CAPTION_DELAYS = [730, 870, 970, 1000];

/** The reel's smooth-scroll curve: a steady glide, then an exponential settle (tau 0.232 s). */
const remaining = (t: number) => (t < 0.47 ? 1 - 1.506 * t : 0.293 * Math.exp(-(t - 0.47) / 0.232));
const curve = (back: boolean, h: number): Keyframe[] =>
  Array.from({ length: 55 }, (_, k) => {
    const f = k === 54 ? 0 : remaining((k / 54) * 1.8);
    return { offset: k / 54, transform: `translateY(${((back ? 1 - f : f) * h).toFixed(1)}px)`, opacity: 1 };
  });

type El = HTMLElement | null;

/** Wires the stage: intro, hero to section 2 and back, the camera clip, and wheel, touch and keys.
 *  Returns the teardown. */
export function mountStage(stage: HTMLElement): () => void {
  const q = <T extends Element = HTMLElement>(s: string) => stage.querySelector<T>(s);
  const qa = <T extends Element = HTMLElement>(s: string) => Array.from(stage.querySelectorAll<T>(s));

  const plateH = q<HTMLImageElement>(".st-plate-h1")!;
  const plateS2 = q<HTMLImageElement>(".st-plate-s2")!;
  const cam = q<HTMLCanvasElement>(".st-cam")!;
  const fg = q(".st-fg")!;
  const word = q(".st-word")!;
  const letters = qa(".st-word i");
  const moundL = q<HTMLImageElement>(".st-mound-l")!;
  const moundR = q<HTMLImageElement>(".st-mound-r")!;
  const glyphs = q(".st-glyphs");
  const heroLayer = q(".st-hero")!;
  const title = q(".st-title > span");
  const body = q(".st-body > span");
  const film = q<HTMLButtonElement>(".st-film");
  const play = q(".st-film svg");
  const caps = qa(".st-cap .mi");
  const s2Layer = q(".st-s2")!;
  const s2In: [El, number][] = [
    [q(".st-s2-title"), 0],
    [q(".st-s2-p"), 100],
    [q(".st-s2-arrow"), 100],
    ...qa(".st-card").map((c, i): [El, number] => [c, i * 150]),
  ];
  const navLinks = Array.from(document.querySelectorAll<HTMLElement>("[data-nav-link]"));
  const navFades = Array.from(document.querySelectorAll<HTMLElement>("[data-nav-fade]"));

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let state: "hero" | "s2" = "hero";
  let locked = true;
  let started = false;
  let destroyed = false;
  let anims: Animation[] = [];
  const timers = new Set<number>();
  let blobUrl: string | null = null;
  let cache: FrameCache | null = null;
  let scrub: Scrubber | null = null;
  let rafCam = 0;

  const later = (ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      if (!destroyed) fn();
    }, ms);
    timers.add(id);
  };
  const anim = (el: Element | null | undefined, kf: Keyframe[], o: KeyframeAnimationOptions) => {
    if (!el) return;
    anims.push(el.animate(kf, { fill: "both", ...o }));
  };
  /** Commit every running animation and cancel it, so the next one starts from the exact pose. */
  const settle = () => {
    for (const a of anims) {
      try {
        a.commitStyles();
      } catch {}
      a.cancel();
    }
    anims = [];
  };
  const setInert = () => {
    heroLayer.inert = state !== "hero";
    s2Layer.inert = state !== "s2";
  };

  /* ---------------------------------------------------------------- intro */
  function intro(base: number, full: boolean) {
    const at = (d: number) => base + d;
    if (full) anim(plateH, [{ transform: "scale(1.3)" }, { transform: "none" }], { duration: 1350, easing: QOUT });
    anim(moundR, [{ transform: "translateX(45%)" }, { transform: "none" }], { delay: at(0), duration: 1700, easing: QOUT });
    anim(moundL, [{ transform: "translateX(-45%)" }, { transform: "none" }], { delay: at(40), duration: 1700, easing: QOUT });
    if (full) {
      navLinks.forEach((l, i) => anim(l, [{ transform: "translateY(-110%)" }, { transform: "none" }], { delay: 100 + i * 100, duration: 300, easing: COUT }));
      navFades.forEach((m) => anim(m, [{ opacity: 0 }, { opacity: 1 }], { delay: 530, duration: 200 }));
      anim(glyphs, [{ opacity: 0, transform: "translateX(10px)" }, { opacity: 1, transform: "none" }], { delay: 600, duration: 400, easing: COUT });
    }
    anim(title, [{ transform: "translateY(-100%)" }, { transform: "none" }], { delay: at(390), duration: 950, easing: COUT });
    anim(body, [{ transform: "translateY(100%)" }, { transform: "none" }], { delay: at(450), duration: 900, easing: COUT });
    anim(film, [{ opacity: 0 }, { opacity: 1 }], { delay: at(570), duration: 260 });
    letters.forEach((l, i) =>
      anim(l, [{ opacity: 0, transform: "translateY(.06em)" }, { opacity: 1, transform: "none" }], { delay: at(630 + (LETTER_DELAYS[i] ?? 430)), duration: 450, easing: COUT }),
    );
    anim(play, [{ opacity: 0 }, { opacity: 1 }], { delay: at(970), duration: 230 });
    caps.forEach((c, i) => anim(c, [{ transform: "translateY(100%)" }, { transform: "none" }], { delay: at(CAPTION_DELAYS[i] ?? 1000), duration: 220, easing: COUT }));
  }

  function start() {
    if (started || destroyed) return;
    started = true;
    stage.classList.remove("pre");
    setInert();
    if (reduced) {
      stage.classList.add("rm");
      locked = false;
      return;
    }
    intro(0, true);
    later(1450, () => (locked = false));
  }
  const kick = () => requestAnimationFrame(() => requestAnimationFrame(start));

  /** Clean the green fringe the background removal left on the mounds, then show both halves. */
  async function cleanMounds() {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = FORGE.mounds;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, c.width, c.height);
      const d = data.data;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (!a) continue;
        const g = d[i + 1];
        const m = d[i] > d[i + 2] ? d[i] : d[i + 2];
        const k = (g - m) / 255;
        if (k > 0) {
          const t = Math.min(1, Math.max(0, (k - 0.1) / 0.28));
          d[i + 3] = a * (1 - t * t * (3 - 2 * t));
          d[i + 1] = Math.min(g, m * 0.96);
        }
      }
      ctx.putImageData(data, 0, 0);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (!blob || destroyed) return;
      blobUrl = URL.createObjectURL(blob);
      moundL.src = blobUrl;
      moundR.src = blobUrl;
      await Promise.all([moundL.decode(), moundR.decode()]);
    } catch {
      /* show the mounds as they are */
    }
  }

  Promise.all([document.fonts.ready, plateH.decode().catch(() => {}), cleanMounds()]).then(kick);
  later(2500, kick);

  /* ---------------------------------------------------------------- camera */
  if (!reduced) {
    later(1200, () => {
      cache = loadFrames(FORGE.clip);
      scrub = new Scrubber(cache, cam);
      const t0 = performance.now();
      cache.done.then(() => {
        if (destroyed) return;
        scrub?.warm();
        stage.dataset.clip = `${cache!.frames.length}/${cache!.total} in ${Math.round(performance.now() - t0)} ms`;
      });
    });
  }

  function runCamera(forward: boolean, delay: number, duration: number) {
    cancelAnimationFrame(rafCam);
    const end = forward ? "1" : "0";
    if (!scrub || !cache?.ready()) {
      anim(plateS2, [{ opacity: forward ? 0 : 1 }, { opacity: forward ? 1 : 0 }], { delay, duration, easing: COUT });
      later(delay + duration, () => (plateS2.style.opacity = end));
      return;
    }
    later(delay, () => {
      const t0 = performance.now();
      let shown = stage.classList.contains("cam-on");
      const tick = (now: number) => {
        const x = Math.min(1, (now - t0) / duration);
        const e = 1 - (1 - x) ** 3;
        if (scrub!.draw(forward ? e : 1 - e) && !shown) {
          shown = true;
          stage.classList.add("cam-on");
        }
        if (x < 1) rafCam = requestAnimationFrame(tick);
        else {
          // the clip ends on the plate's own view, so hand back to the plate
          plateS2.style.opacity = end;
          stage.classList.remove("cam-on");
        }
      };
      rafCam = requestAnimationFrame(tick);
    });
  }

  /* ---------------------------------------------------------------- transitions */
  function toS2() {
    if (locked || state === "s2") return;
    locked = true;
    state = "s2";
    settle();
    setInert();
    if (reduced) {
      stage.classList.add("is-s2");
      plateS2.style.opacity = "1";
      locked = false;
      return;
    }
    anim(title, [{ transform: "translateY(-100%)" }], { duration: 280, easing: CIN });
    anim(body, [{ transform: "translateY(100%)" }], { delay: 50, duration: 250, easing: CIN });
    caps.forEach((c, i) => anim(c, [{ transform: "translateY(100%)" }], { delay: i * 20, duration: 260, easing: CIN }));
    anim(film, [{ opacity: 0 }], { delay: 350, duration: 130 });
    const drop = fg.getBoundingClientRect().bottom - word.getBoundingClientRect().top + 8;
    letters.forEach((l, i) => anim(l, [{ transform: `translateY(${drop}px)` }], { delay: i * 65, duration: 450, easing: CIN }));
    anim(moundL, [{ transform: "translateX(-51%)" }], { delay: 20, duration: 560, easing: CIN });
    anim(moundR, [{ transform: "translateX(51%)" }], { delay: 150, duration: 450, easing: CIN });

    const kf = curve(false, innerHeight);
    for (const [el, lag] of s2In) anim(el, kf, { delay: 180 + lag, duration: 1800, easing: "linear" });
    runCamera(true, 550, 1700);
    later(2300, () => {
      stage.classList.add("is-s2");
      locked = false;
    });
  }

  function toHero() {
    if (locked || state === "hero") return;
    locked = true;
    state = "hero";
    stage.classList.remove("is-s2");
    settle();
    setInert();
    if (reduced) {
      plateS2.style.opacity = "0";
      locked = false;
      return;
    }
    // mirrored, with the lags reversed so lower elements lead
    const kf = curve(true, innerHeight);
    const lags = [100, 0, 0, 300, 150, 0];
    s2In.forEach(([el], i) => anim(el, kf, { delay: lags[i] ?? 0, duration: 1800, easing: "linear" }));
    runCamera(false, 200, 1700);
    intro(800, false);
    later(2300, () => (locked = false));
  }

  /* ---------------------------------------------------------------- input */
  // The stage owns the first screen: at the very top, one gesture switches state. In section 2 a
  // downward gesture scrolls the page on into the sections below; an upward one at the top goes back.
  const atTop = () => window.scrollY <= 2;
  const menuOpen = () => document.body.hasAttribute("data-scroll-locked");
  let lastWheel = 0;
  let gestureFromTop = true;
  let lastScroll = 0;

  const onScroll = () => (lastScroll = performance.now());
  const onWheel = (e: WheelEvent) => {
    const now = performance.now();
    if (now - lastWheel > 160) gestureFromTop = atTop() && now - lastScroll > 160;
    lastWheel = now;
    if (!atTop() || e.ctrlKey || menuOpen()) return;
    if (locked) return e.preventDefault();
    if (state === "hero") {
      e.preventDefault();
      if (e.deltaY > 4) toS2();
    } else if (e.deltaY < -4) {
      e.preventDefault();
      if (gestureFromTop) toHero();
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || menuOpen()) return;
    const t = e.target as HTMLElement;
    if (t.closest?.("input, textarea, select, [contenteditable], [role='dialog']")) return;
    const down = e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey && !t.closest?.("button, a"));
    const up = e.key === "ArrowUp" || e.key === "PageUp";
    if (!(down || up) || !atTop()) return;
    if (locked) return e.preventDefault();
    if (state === "hero") {
      e.preventDefault();
      if (down) toS2();
    } else if (up) {
      e.preventDefault();
      toHero();
    }
  };

  let y0 = 0;
  let fired = false;
  let touchFromTop = false;
  const onTouchStart = (e: TouchEvent) => {
    y0 = e.touches[0]?.clientY ?? 0;
    fired = false;
    touchFromTop = atTop();
  };
  const onTouchMove = (e: TouchEvent) => {
    if (!touchFromTop || e.touches.length > 1 || menuOpen()) return;
    const dy = y0 - (e.touches[0]?.clientY ?? y0); // > 0: the finger moved up, a scroll down
    const stop = () => e.cancelable && e.preventDefault();
    if (locked || fired) return atTop() ? stop() : undefined;
    if (state === "hero") {
      stop();
      if (dy > 30) {
        fired = true;
        toS2();
      }
    } else if (dy < 0) {
      stop();
      if (dy < -30) {
        fired = true;
        toHero();
      }
    }
  };
  const onFilm = () => state === "hero" && !locked && toS2();

  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKey);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: false });
  film?.addEventListener("click", onFilm);

  return () => {
    destroyed = true;
    for (const id of timers) clearTimeout(id);
    cancelAnimationFrame(rafCam);
    for (const a of anims) a.cancel();
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchmove", onTouchMove);
    film?.removeEventListener("click", onFilm);
    for (const el of [...navLinks, ...navFades]) {
      el.style.transform = "";
      el.style.opacity = "";
    }
    cache?.abort();
    scrub?.destroy();
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  };
}
