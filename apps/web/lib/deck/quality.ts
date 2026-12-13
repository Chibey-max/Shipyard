// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
/* How much each device is asked to draw. Three tiers: 3 high (everything), 2 medium (phones and weaker laptops),
   1 low (weak phones). A first guess comes from the GPU's name, memory, cores and screen; then the frames themselves
   decide: if they run slow after the page is ready, the scene drops a tier on the spot and the device remembers it
   for two weeks. It only ever steps down during a visit, so it never flickers between tiers.
   ?q=high|medium|low forces a tier, ?q=auto forgets what was learned, ?perf shows the tier and frame times. */
export function syQuality(renderer) {
  if (window.__syq) { if (renderer && !window.__syq.gpu) window.__syq.read(renderer); return window.__syq; }
  var KEY = "sy-quality", NAMES = { 1: "low", 2: "medium", 3: "high" }, TTL = 14 * 864e5;
  var url = new URLSearchParams(location.search), forced = { low: 1, medium: 2, high: 3 }[url.get("q")] || 0;
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY) || "null"); return s && s.v === 1 && Date.now() - s.at < TTL ? s.t : 0; } catch (e) { return 0; } }
  function save(t) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, t: t, at: Date.now() })); } catch (e) {} }
  if (url.get("q") === "auto") { try { localStorage.removeItem(KEY); } catch (e) {} }
  var Q = { tier: 3, guess: 3, gpu: "", forced: !!forced, fps: 0, p90: 0, why: "", subs: [] };
  var WEAK = /Mali-(4\d\d|T\d+|G(31|51|52|57|68|71|72))|Adreno \(TM\) ([1-5]\d\d|60\d|61\d)|PowerVR|SGX|Intel\(R\) HD Graphics( [1-5]\d\d)?( |$)|SwiftShader|llvmpipe|Software/i;
  Q.read = function (r) {
    try { var gl = r.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info"); Q.gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (e) { Q.gpu = "?"; }
    var mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8, save_ = navigator.connection && navigator.connection.saveData;
    var touch = window.matchMedia && matchMedia("(pointer: coarse)").matches, big = Math.max(screen.width, screen.height) >= 1100;
    var phone = touch && !big, weak = WEAK.test(Q.gpu), g = 3, why = [];
    if (phone) { g = 2; why.push("phone"); }
    if (weak) { g = Math.min(g, phone ? 1 : 2); why.push("gpu"); }
    if (mem <= 2 || (phone && mem <= 3)) { g = 1; why.push("mem " + mem); } else if (mem <= 4) { g = Math.min(g, 2); why.push("mem " + mem); }
    if (cores <= 4 && phone) { g = Math.min(g, 1); why.push("cores " + cores); }
    if (save_) { g = 1; why.push("save-data"); }
    Q.guess = g; Q.why = why.join(", ") || "desktop";
    var learnt = load();
    Q.tier = forced || (learnt ? Math.min(g, learnt) : g);
  };
  // pixels per CSS pixel for the main canvas, and for the small second canvas (the hero's scroll)
  // a plain monitor (ratio 1) still draws a little less at medium and low, so a step down always lightens the load
  Q.pr = function () { var d = window.devicePixelRatio || 1; return Q.tier >= 3 ? Math.min(d, 1.5) : Q.tier === 2 ? (d <= 1 ? 0.85 : 1) : (d <= 1 ? 0.7 : 0.75); };
  Q.pr2 = function () { var d = window.devicePixelRatio || 1; return Math.min(d, Q.tier >= 3 ? 2 : Q.tier === 2 ? 1.5 : 1); };
  Q.on = function (f) { Q.subs.push(f); return function () { Q.subs = Q.subs.filter(function (x) { return x !== f; }); }; };
  Q.set = function (t, keep) { t = Math.max(1, Math.min(3, t)); if (t === Q.tier) return; Q.tier = t; if (keep) save(t); Q.subs.slice().forEach(function (f) { try { f(t); } catch (e) {} }); paint(); };
  // the watch: once the page has lifted its curtain and settled, frames are taken in windows of about 2.5 s. Two slow
  // windows in a row drop a tier. A steady 30 fps (a phone in power saving) is a cap, not a struggle, and is left alone.
  var W = { t0: 0, last: 0, armed: false, buf: [], bad: 0 };
  // the pace: full rate while someone is using the page; after 15 s without a touch, key, wheel or pointer it draws at
  // 30 fps, and at 20 fps while the window is not in focus. The water and the drift are slow enough not to show it,
  // and a laptop left on the page for an hour does not run hot. Any input brings the full rate straight back.
  var act = performance.now(), drawn = 0;
  ["pointermove", "pointerdown", "wheel", "keydown", "touchstart", "scroll"].forEach(function (n) { addEventListener(n, function () { act = performance.now(); }, { passive: true, capture: true }); });
  Q.wake = function () { act = performance.now(); };
  Q.skip = function (now) {
    var t = performance.now(), cap = !document.hasFocus() ? 48 : t - act > 15000 ? 31 : 0;
    Q.capped = !!cap;
    if (cap && now - drawn < cap) return true;
    drawn = now; return false;
  };
  function ready() { var c = document.documentElement.classList; return c.contains("deck-ready") || c.contains("is-ready"); }
  Q.tick = function (now) {
    var d = now - W.last; W.last = now;
    if (!W.armed) { if (!ready() || document.hidden) { W.t0 = 0; return; } if (!W.t0) W.t0 = now; if (now - W.t0 > 1500) { W.armed = true; W.buf = []; } return; }
    if (d > 1000) { W.armed = false; W.t0 = 0; W.buf = []; return; }   // back from a hidden tab or a sleep: let it settle first
    if (document.hidden || Q.capped || d > 250 || d <= 0) return;
    W.buf.push(d); if (W.buf.length < 150) return;
    var s = W.buf.slice().sort(function (a, b) { return a - b; }), med = s[s.length >> 1]; Q.p90 = s[Math.floor(s.length * 0.9)]; Q.fps = Math.round(1000 / med); W.buf = [];
    var capped = med > 30 && med < 36 && Q.p90 < 38, slow = Q.p90 > 24 && !capped;
    W.bad = slow ? W.bad + 1 : 0; paint();
    if (W.bad >= 2 && Q.tier > 1 && !Q.forced) { W.bad = 0; W.armed = false; W.t0 = 0; if (window.console) console.info("[shipyard] frames slow (p90 " + Q.p90.toFixed(1) + " ms), drawing at " + NAMES[Q.tier - 1]); Q.set(Q.tier - 1, true); }
  };
  // ?perf: a small readout in the corner
  var box = null;
  function paint() {
    if (!url.has("perf")) return;
    if (!box) { box = document.createElement("div"); box.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:2147483647;padding:6px 9px;font:11px/1.45 ui-monospace,Menlo,monospace;color:#f3e6d6;background:rgba(0,0,0,.78);pointer-events:none;white-space:pre"; document.body.appendChild(box); }
    box.textContent = "tier " + NAMES[Q.tier] + (Q.forced ? " (forced)" : "") + "  guess " + NAMES[Q.guess] + " [" + Q.why + "]\npx ratio " + Q.pr().toFixed(2) + "  fps " + (Q.fps || "-") + "  p90 " + (Q.p90 ? Q.p90.toFixed(1) + " ms" : "-") + "\n" + Q.gpu.slice(0, 60);
  }
  window.__syq = Q;
  if (renderer) Q.read(renderer);
  if (url.has("perf")) { if (document.body) paint(); else addEventListener("DOMContentLoaded", paint); }
  return Q;
}
