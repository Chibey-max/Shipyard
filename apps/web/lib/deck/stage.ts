// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
import { flowLamp } from "./lamp";
import { dayNight } from "./daynight";

export function startStage() {
  var __L = [], __T = [];
  function __on(t, n, f, o) { t.addEventListener(n, f, o); __L.push([t, n, f, o]); }
  function __later(f, ms) { var id = window.setTimeout(f, ms); __T.push(id); return id; }
  function __cleanup() { __L.forEach(function (x) { x[0].removeEventListener(x[1], x[2], x[3]); }); __T.forEach(function (id) { clearTimeout(id); }); __L = []; __T = []; }
/* The stage, as on the site (apps/web/components/landing/stage-engine.ts): the hero, then one wheel tick, key or swipe
   walks the camera into section 2 ("Inside the yard of ME"); from there the page scrolls on into the sections, and an
   upward gesture at the very top walks back. Same timings and inputs; the clip is replaced by the live 3D camera. */
(function () {
  document.documentElement.classList.add("js");
  var stage = document.querySelector(".sy-stage"), hero = window.hero;
  if (!stage || !hero) return;
  var COUT = "cubic-bezier(.33,1,.68,1)", CIN = "cubic-bezier(.32,0,.67,0)";
  var LETTER_DELAYS = [0, 100, 270, 240, 200, 370, 320, 430];
  // the reel's smooth-scroll curve: a steady glide, then an exponential settle (tau 0.232 s)
  function remaining(t) { return t < 0.47 ? 1 - 1.506 * t : 0.293 * Math.exp(-(t - 0.47) / 0.232); }
  function curve(back, h) {
    var a = [];
    for (var k = 0; k < 55; k++) { var f = k === 54 ? 0 : remaining((k / 54) * 1.8); a.push({ offset: k / 54, transform: "translateY(" + ((back ? 1 - f : f) * h).toFixed(1) + "px)", opacity: 1 }); }
    return a;
  }
  var q = function (s) { return stage.querySelector(s); };
  var title = q(".sy-hero-t h1 > span"), body = q(".sy-hero-t p > span"), heroT = q(".sy-hero-t"), scroll = q(".sy-scroll");
  var shade = q(".sy-s2-shade"), s2 = q(".sy-s2");
  var s2In = [[q(".sy-s2-title"), 0], [q(".sy-s2-p"), 100], [q(".sy-s2-arrow"), 100]];
  [].forEach.call(stage.querySelectorAll(".sy-card"), function (c, i) { s2In.push([c, i * 150]); });
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var state = "hero", locked = true, anims = [];
  function later(ms, fn) { __later(fn, ms); }
  function anim(el, kf, o) { if (!el) return; o.fill = "both"; anims.push(el.animate(kf, o)); }
  // commit every running animation and cancel it, so the next one starts from the exact pose
  function settle() { anims.forEach(function (a) { try { a.commitStyles(); } catch (e) {} a.cancel(); }); anims = []; }
  function setInert() { var h = state !== "hero"; heroT.inert = h; scroll.inert = h; s2.inert = !h; stage.dataset.state = state; }
  function sinkDelays(base) { return LETTER_DELAYS.map(function (d, i) { return base + i * 65; }); }
  setInert();

  function toS2(instant) {
    if ((locked && !instant) || state === "s2") return;
    locked = true; state = "s2"; settle(); setInert(); if (window.__deckMark) window.__deckMark();
    if (reduced || instant) {
      stage.classList.add("is-s2"); hero.cam(1, 0, 1e-3); hero.sink(1, null, 1e-3); hero.roll(0, 0, 1e-3);
      title.style.transform = "translateY(-100%)"; body.style.transform = "translateY(100%)"; scroll.style.opacity = "0"; shade.style.opacity = "1";
      locked = false; return;
    }
    anim(title, [{ transform: "translateY(-100%)" }], { duration: 280, easing: CIN });
    anim(body, [{ transform: "translateY(100%)" }], { delay: 50, duration: 250, easing: CIN });
    hero.roll(0, 0, 420, true); // the cloth winds back onto its roller
    anim(scroll, [{ opacity: 0, transform: "translateY(14px)" }], { delay: 260, duration: 240, easing: CIN });
    hero.sink(1, sinkDelays(80), 450, true); // the letters go under, one after another
    anim(shade, [{ opacity: 1 }], { delay: 420, duration: 1500, easing: COUT });
    var kf = curve(false, innerHeight);
    s2In.forEach(function (p) { anim(p[0], kf, { delay: 180 + p[1], duration: 1800, easing: "linear" }); });
    hero.cam(1, 480, 2300); // up over the masts, through the gate, out over the harbour
    later(2300, function () { stage.classList.add("is-s2"); locked = false; });
  }

  function toHero() {
    if (locked || busy || state === "hero") return;
    if (cur && !reduced) return homeFrom();
    if (cur) { var P = pages[cur]; stopAnims(P); P.inert = true; P.classList.remove("is-in", "is-on"); cur = 0; hero.page(0, { instant: true }); }
    locked = true; state = "hero"; stage.classList.remove("is-s2"); settle(); setInert(); if (window.__deckMark) window.__deckMark();
    if (reduced) {
      hero.cam(0, 0, 1e-3); hero.sink(0, null, 1e-3); hero.roll(1, 0, 1e-3);
      title.style.transform = body.style.transform = scroll.style.transform = ""; scroll.style.opacity = "";
      s2In.forEach(function (p) { p[0].style.transform = ""; p[0].style.opacity = ""; }); shade.style.opacity = "";
      locked = false; return;
    }
    // mirrored, with the lags reversed so lower elements lead
    var kf = curve(true, innerHeight), lags = [100, 0, 0, 300, 150, 0];
    s2In.forEach(function (p, i) { anim(p[0], kf, { delay: lags[i] || 0, duration: 1800, easing: "linear" }); });
    anim(shade, [{ opacity: 0 }], { delay: 200, duration: 1200, easing: COUT });
    hero.cam(0, 150, 2100);
    var b = 800;
    anim(title, [{ transform: "translateY(-100%)" }, { transform: "none" }], { delay: b + 390, duration: 950, easing: COUT });
    anim(body, [{ transform: "translateY(100%)" }, { transform: "none" }], { delay: b + 450, duration: 900, easing: COUT });
    anim(scroll, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { delay: b + 520, duration: 420, easing: COUT });
    hero.roll(1, b + 600, 1500, false);
    hero.sink(0, LETTER_DELAYS.map(function (d) { return b + 630 + d; }), 600, false); // and they rise again
    later(2300, function () { locked = false; });
  }

  /* ---------------- the deck: one page per screen, one gesture per page ----------------
     Page 0 is the stage (the hero, then section 2); every [data-station] after it is a page of its own. A wheel
     notch, a swipe or a key moves one page, the camera flies to that page's place in the port, and its copy
     rises in as the camera arrives. A page taller than the screen (a phone) scrolls inside first. */
  var root = document.documentElement, secs = [].slice.call(document.querySelectorAll("[data-station]"));
  var pages = [stage].concat(secs), cur = 0, busy = false, timers = [];
  root.classList.add("deck");
  secs.forEach(function (P) { P.classList.add("yd-page"); P.inert = true; P.tabIndex = -1; });
  // the bar stays on every page: lift it out of the stage into a fixed top layer
  var top = document.createElement("div"); top.className = "deck-top"; document.body.appendChild(top);
  var bar = stage.querySelector("header");
  if (bar) {
    // a spacer keeps the hero's own layout where it was
    var gap = document.createElement("div"); gap.setAttribute("aria-hidden", "true"); bar.parentNode.insertBefore(gap, bar); top.appendChild(bar);
    var fit = function () { gap.style.height = bar.offsetHeight + "px"; }; fit(); new ResizeObserver(fit).observe(bar);
  }
  // a page taller than the screen (a phone) gets a full scrim, since its copy will cover the port anyway
  function tall() { secs.forEach(function (P) { P.classList.toggle("is-tall", P.scrollHeight > P.clientHeight + 4); }); }
  __on(window, "resize", tall);
  // a rail of ticks down the right edge: where you are, and a way to jump
  var NAMES = { s2: ["入", "Inside the yard"], foot: ["终", "The harbour mouth"] };
  // each page keeps an emblem on the rail (they stood down the hero's left edge before): the cross for the yard, the rhombus for the live board, and so on
  var EMB = {"s2": "<path d=\"M10 2v16M6 6.5h8\"></path>", "live": "<path d=\"M10 3l6 7-6 7-6-7z\"></path>", "traps": "<path d=\"M10 4v12M4 10h12\"></path>", "ways": "<circle cx=\"10\" cy=\"4\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"></circle><circle cx=\"10\" cy=\"16\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"></circle><circle cx=\"4\" cy=\"10\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"></circle><circle cx=\"16\" cy=\"10\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"></circle><circle cx=\"10\" cy=\"10\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"></circle>", "flow": "<path d=\"M10 3v14M4 6.5l12 7M4 13.5l12-7\"></path>", "doctor": "<path d=\"M10 2c.9 4.6 3.4 7.1 8 8-4.6.9-7.1 3.4-8 8-.9-4.6-3.4-7.1-8-8 4.6-.9 7.1-3.4 8-8z\" fill=\"currentColor\" stroke=\"none\"></path>", "telegram": "<path d=\"M10 3l7.5 13h-15zM6.6 12.5h6.8\"></path>", "try": "<circle cx=\"10\" cy=\"10\" r=\"6.5\"></circle><circle cx=\"10\" cy=\"10\" r=\"1.6\" fill=\"currentColor\" stroke=\"none\"></circle>", "open": "<path d=\"M4 4h12v12H4zM4 10h12M10 4v12\"></path>", "keel": "<path d=\"M10 3v13M6 7l4-4 4 4M4.5 13.5c1.2 2 3.3 3 5.5 3s4.3-1 5.5-3\"></path>", "foot": "<path d=\"M13.5 3.6A7 7 0 1 0 16.4 13 5.6 5.6 0 1 1 13.5 3.6z\"></path>"};
  var rail = document.createElement("nav"); rail.className = "deck-rail"; rail.setAttribute("aria-label", "Sections");
  pages.forEach(function (P, i) {
    var id = i ? P.getAttribute("data-station") : "s2", nm = NAMES[id], num = P.querySelector(".yd-num"), lb = P.querySelector(".yd-lbl");
    var label = nm ? nm[1] : lb ? lb.lastChild.textContent.trim() : id, glyph = nm ? nm[0] : num ? num.textContent : "";
    var b = document.createElement("button"); b.type = "button"; b.className = "deck-tick"; b.dataset.i = i;
    b.innerHTML = '<span class="deck-tick-l"><span class="deck-tick-t">' + label + '</span><b aria-hidden="true">' + glyph + '</b></span><i class="deck-emb" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' + (EMB[id] || "") + '</svg></i>';
    b.setAttribute("aria-label", label);
    b.addEventListener("click", function () { if (!i && !cur && state === "hero") toS2(); else go(i); });
    rail.appendChild(b);
  });
  document.body.appendChild(rail);
  // Blur patches: a small, colourless blur of the scene behind each block of free-standing text on the current page (the
  // heading, the Telegram list, notes, the closing, the footer, the yard's copy). They sit in one fixed layer between the
  // scene and the pages, since a blur nested inside a page cannot see the canvas. The loop ends when the page goes.
  var blurs = document.createElement("div"); blurs.className = "deck-blurs"; blurs.setAttribute("aria-hidden", "true");
  var yardEl = document.querySelector(".yd"); if (yardEl) yardEl.parentNode.insertBefore(blurs, yardEl); else document.body.appendChild(blurs);
  var BLUR_SETS = [[".yd-head>.yd-index", ".yd-head .yd-title", ".yd-head .yd-sub"], [".yd-tele-list"], [".yd-note"], [".yd-closing-in"], [".yd-foot-brand"], [".yd-foot-cols"], [".yd-foot-base"]];
  // the first screen's own text shares the stage with the canvas, so its patch lives inside the stage, right after the canvas
  var heroBlurs = document.createElement("div"); heroBlurs.className = "deck-blurs is-stage"; heroBlurs.setAttribute("aria-hidden", "true");
  var heroCanvas = stage.querySelector("canvas"); if (heroCanvas && heroCanvas.parentNode) heroCanvas.parentNode.insertBefore(heroBlurs, heroCanvas.nextSibling);
  var patches = [];
  function blurTargets() {
    if (cur === 0) return (state === "s2" ? [[stage.querySelector(".sy-s2-title"), stage.querySelector(".sy-s2-p")].filter(Boolean)] : [[stage.querySelector(".sy-hero-t")]]).filter(function (l) { return l.length && l[0]; });
    var P = pages[cur];
    return BLUR_SETS.map(function (set) { return set.map(function (q) { return P.querySelector(q); }).filter(Boolean); }).filter(function (l) { return l.length; });
  }
  (function placeBlurs() {
    if (!stage.isConnected) { blurs.remove(); heroBlurs.remove(); return; }
    requestAnimationFrame(placeBlurs);
    var T = blurTargets(), n = 0, host = cur === 0 ? heroBlurs : blurs;
    for (var k = 0; k < T.length; k++) {
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (var e = 0; e < T[k].length; e++) { var r = T[k][e].getBoundingClientRect(); if (!r.width || !r.height) continue; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); }
      if (x1 <= x0) continue;
      var d = patches[n] || (patches[n] = document.createElement("div")); if (d.parentNode !== host) host.appendChild(d); var key = [x0 - 30, y0 - 18, x1 - x0 + 60, y1 - y0 + 36].map(Math.round).join(",");
      d.className = "deck-blur"; d.hidden = false;
      if (d.dataset.r !== key) { var q = key.split(","); d.style.left = q[0] + "px"; d.style.top = q[1] + "px"; d.style.width = q[2] + "px"; d.style.height = q[3] + "px"; d.dataset.r = key; }
      n++;
    }
    for (; n < patches.length; n++) patches[n].hidden = true;
    blurs.classList.toggle("is-on", T.length > 0 && host === blurs); heroBlurs.classList.toggle("is-on", T.length > 0 && host === heroBlurs);
  })();
  window.__deckMark = function () { mark(); setHash(cur); };
  function mark() {
    [].forEach.call(rail.children, function (b, i) { if (i === cur) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    root.dataset.page = cur ? pages[cur].getAttribute("data-station") : state;
  }
  function hashOf(i) { return i ? "#" + (pages[i].id || pages[i].getAttribute("data-station")) : state === "s2" ? "#yard" : " "; }
  function setHash(i) { try { history.replaceState(null, "", hashOf(i) === " " ? location.pathname + location.search : hashOf(i)); } catch (e) {} }

  // what rises in on each page, in order
  var GRIDS = ".yd-counters, .yd-traps, .yd-way-list, .yd-tiles, .yd-tele-list, .yd-foot-cols";
  function items(P) {
    if (P === stage) return s2In.map(function (p) { return p[0]; });
    var out = [].slice.call(P.querySelectorAll(".yd-head .yd-index, .yd-head .yd-title, .yd-head .yd-sub"));
    var body = P.querySelector(".yd-body, .yd-closing-in, .yd-foot-grid");
    if (body) [].forEach.call(body.children, function (c) {
      if (c.matches(GRIDS)) out.push.apply(out, [].slice.call(c.children)); else if (c.matches(".yd-ways, .yd-tele, .yd-doctor")) [].forEach.call(c.children, function (d) { if (d.matches(GRIDS)) out.push.apply(out, [].slice.call(d.children)); else out.push(d); }); else out.push(c);
    });
    [].forEach.call(P.querySelectorAll(".yd-foot-base, .yd-foot-word"), function (e) { out.push(e); });
    return out;
  }
  function stopAnims(P) { (P._a || []).forEach(function (a) { try { a.commitStyles(); } catch (e) {} a.cancel(); }); P._a = []; }
  function pageOut(P, dirn) {
    if (P === stage) {
      settle(); s2.inert = true;
      s2In.forEach(function (p, i) { anim(p[0], [{ opacity: 0, transform: "translateY(" + -34 * dirn + "px)" }], { delay: i * 25, duration: 380, easing: CIN }); });
      anim(shade, [{ opacity: 0 }], { duration: 700, easing: COUT });
      return;
    }
    stopAnims(P); P.inert = true; P.classList.remove("is-in");
    items(P).forEach(function (el, i) { P._a.push(el.animate([{ opacity: 0, transform: "translateY(" + -30 * dirn + "px)" }], { delay: Math.min(i, 8) * 22, duration: 360, easing: CIN, fill: "both" })); });
    P._off = __later(function () { if (pages[cur] !== P) { P.classList.remove("is-on"); [].forEach.call(P.querySelectorAll("[data-in]"), function (e) { e.removeAttribute("data-in"); }); } }, 720);
  }
  function pageIn(P, dirn, instant) {
    if (P === stage) {
      settle(); s2.inert = false;
      s2In.forEach(function (p) { anim(p[0], instant ? [{ opacity: 1, transform: "none" }] : [{ opacity: 0, transform: "translateY(" + 46 * dirn + "px)" }, { opacity: 1, transform: "none" }], { delay: instant ? 0 : p[1], duration: instant ? 1 : 950, easing: COUT }); });
      anim(shade, [{ opacity: 1 }], { duration: instant ? 1 : 900, easing: COUT });
      return;
    }
    clearTimeout(P._off); stopAnims(P);
    P.classList.add("is-on"); P.inert = false; P.scrollTop = dirn < 0 ? P.scrollHeight : 0; P.classList.toggle("is-tall", P.scrollHeight > P.clientHeight + 4);
    requestAnimationFrame(function () { P.classList.add("is-in"); });
    items(P).forEach(function (el, i) {
      P._a.push(el.animate(instant ? [{ opacity: 1, transform: "none" }] : [{ opacity: 0, transform: "translateY(" + 42 * dirn + "px)" }, { opacity: 1, transform: "none" }], { delay: instant ? 0 : Math.min(i, 10) * 70, duration: instant ? 1 : 900, easing: COUT, fill: "both" }));
    });
    // the flow draws its line and the Doctor pastes its error once the page is in
    __later(function () { [].forEach.call(P.querySelectorAll(".yd-flow, .yd-doctor, .yd-case"), function (e) { e.setAttribute("data-in", ""); }); }, instant ? 0 : 380);
  }
  function later2(ms, fn) { timers.push(__later(fn, ms)); }
  // the hero copy leaves as it does on the way to the yard
  function heroOut() {
    anim(title, [{ transform: "translateY(-100%)" }], { duration: 280, easing: CIN });
    anim(body, [{ transform: "translateY(100%)" }], { delay: 50, duration: 250, easing: CIN });
    hero.roll(0, 0, 420, true);
    anim(scroll, [{ opacity: 0, transform: "translateY(14px)" }], { delay: 260, duration: 240, easing: CIN });
    hero.sink(1, sinkDelays(80), 450, true);
  }
  // from the hero straight to page i: one flight up over the masts, through the gate and on to that page's place,
  // without stopping at the yard on the way
  function heroTo(i) {
    var P1 = pages[i];
    locked = true; busy = true; state = "s2"; settle(); setInert(); s2.inert = true;
    stage.classList.add("is-s2");
    s2In.forEach(function (p) { anim(p[0], [{ opacity: 0, transform: "none" }], { duration: 1 }); });
    anim(shade, [{ opacity: 0 }], { duration: 1 });
    cur = i; mark(); setHash(i);
    hero.page(i, { instant: true });
    var dur = hero.flight ? hero.flight(2300) : 2300;
    heroOut();
    hero.cam(1, 480, dur);
    later2(480 + dur * 0.72, function () { pageIn(P1, 1, false); });
    later2(480 + dur, function () { busy = false; locked = false; });
  }
  // and from any page straight home to the hero, the same flight backwards
  function homeFrom() {
    var P0 = pages[cur], h = innerHeight, dur = hero.flight ? hero.flight(2100) : 2100, b = dur - 1300;
    locked = true; busy = true; state = "hero"; stage.classList.remove("is-s2"); settle();
    var had = P0.contains(document.activeElement);
    pageOut(P0, -1); cur = 0; setInert(); mark(); setHash(0);
    s2In.forEach(function (p) { anim(p[0], [{ opacity: 0, transform: "translateY(" + h + "px)" }], { duration: 1 }); });
    anim(shade, [{ opacity: 0 }], { duration: 500, easing: COUT });
    hero.cam(0, 150, dur);
    anim(title, [{ transform: "translateY(-100%)" }, { transform: "none" }], { delay: b + 390, duration: 950, easing: COUT });
    anim(body, [{ transform: "translateY(100%)" }, { transform: "none" }], { delay: b + 450, duration: 900, easing: COUT });
    anim(scroll, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { delay: b + 520, duration: 420, easing: COUT });
    hero.roll(1, b + 600, 1500, false);
    hero.sink(0, LETTER_DELAYS.map(function (d) { return b + 630 + d; }), 600, false);
    if (had) { var hh = heroT.querySelector("h1") || heroT; hh.tabIndex = -1; hh.focus({ preventScroll: true }); }
    // the camera is home: the track goes back to the yard for the next walk out
    later2(150 + dur + 40, function () { hero.page(0, { instant: true }); busy = false; locked = false; });
  }
  function go(i, o) {
    o = o || {};
    if (i < 0 || i >= pages.length || i === cur || busy || locked) return;
    var from = cur, dirn = i > from ? 1 : -1, P0 = pages[from], P1 = pages[i];
    if (from === 0 && state === "hero" && !reduced && !o.instant) return heroTo(i);
    if (from === 0 && state === "hero") { toS2(true); stage.classList.add("is-s2"); }
    busy = true; cur = i; mark(); setHash(i);
    var had = P0.contains(document.activeElement);
    var dur = hero.page ? hero.page(i, { instant: reduced || o.instant }) : 0;
    pageOut(P0, dirn);
    var inAt = reduced || o.instant ? 0 : Math.max(240, dur * 0.52);
    later2(inAt, function () { pageIn(P1, dirn, reduced || o.instant); if (had) { var h = P1.querySelector("h2, h1") || P1; h.tabIndex = -1; h.focus({ preventScroll: true }); } });
    later2(reduced || o.instant ? 0 : Math.max(inAt + 300, dur * 0.82), function () { busy = false; if (o.then) o.then(); });
  }
  function canScroll(P, dy) { return P !== stage && (dy > 0 ? P.scrollTop + P.clientHeight < P.scrollHeight - 2 : P.scrollTop > 2); }
  function down() { if (cur === 0 && state === "hero") return toS2(); go(cur + 1); }
  function up() { if (cur === 0) { if (state === "s2") toHero(); return; } go(cur - 1); }

  // a gesture is a run of wheel events less than 170 ms apart: it moves at most one page, and a gesture that
  // started by scrolling a tall page never also turns it
  var G = { t: -1e9, acc: 0, fired: false, native: false };
  __on(window, "wheel", function (e) {
    if (e.ctrlKey) return;
    var now = performance.now(), dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (now - G.t > 170) { G.acc = 0; G.fired = false; G.native = false; }
    G.t = now;
    if (!busy && !locked && !G.fired && canScroll(pages[cur], dy)) { G.native = true; return; }
    e.preventDefault();
    if (busy || locked || G.fired || G.native) return;
    G.acc += dy;
    if (Math.abs(G.acc) < 20) return;
    G.fired = true; if (G.acc > 0) down(); else up();
  }, { passive: false });
  __on(window, "keydown", function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target, k = e.key;
    if (t.closest && t.closest("input, textarea, select, [contenteditable], [role='dialog'], [role='tablist']")) return;
    var dn = k === "ArrowDown" || k === "PageDown" || (k === " " && !e.shiftKey && !(t.closest && t.closest("button, a")));
    var upk = k === "ArrowUp" || k === "PageUp" || (k === " " && e.shiftKey);
    if (k === "Home" || k === "End") { e.preventDefault(); if (busy || locked) return; return k === "Home" ? toHero() : go(pages.length - 1); }
    if (!dn && !upk) return;
    var P = pages[cur];
    if (canScroll(P, dn ? 1 : -1)) { e.preventDefault(); P.scrollBy({ top: (dn ? 0.8 : -0.8) * P.clientHeight, behavior: reduced ? "auto" : "smooth" }); return; }
    e.preventDefault();
    if (busy || locked) return;
    if (dn) down(); else up();
  });
  var TS = null;
  __on(window, "touchstart", function (e) {
    if (e.touches.length !== 1) { TS = null; return; }
    var P = pages[cur], tt = e.touches[0];
    TS = { x: tt.clientX, y: tt.clientY, top: !canScroll(P, -1), bot: !canScroll(P, 1), fired: false };
  }, { passive: true });
  __on(window, "touchmove", function (e) {
    if (!TS || TS.fired || e.touches.length !== 1) return;
    var tt = e.touches[0], dy = TS.y - tt.clientY, dx = TS.x - tt.clientX; // dy > 0: the finger went up, a scroll down
    if (Math.abs(dx) > Math.abs(dy) * 1.2) return;
    if ((dy > 0 && !TS.bot) || (dy < 0 && !TS.top)) return; // the page scrolls inside first
    if (e.cancelable) e.preventDefault();
    if (busy || locked) return;
    if (Math.abs(dy) > 44) { TS.fired = true; if (dy > 0) down(); else up(); }
  }, { passive: false });
  // links into the page fly there; the seal goes home to the hero
  __on(window, "click", function (e) {
    var a = e.target.closest && e.target.closest("a[href^='#']"); if (!a) return;
    var id = a.getAttribute("href").slice(1); e.preventDefault();
    if (!id) { if (cur || state === "s2") toHero(); return; }
    var el = document.getElementById(id), P = el && (el.closest(".yd-page") || (stage.contains(el) ? stage : null));
    var i = P ? pages.indexOf(P) : id === "yard" ? 0 : -1;
    if (i < 0) return;
    if (i === 0 && cur === 0) { if (state === "hero") toS2(); return; }
    if (busy || locked) return;
    go(i);
  });
  // open on the page the address names (a link back from the Doctor lands on its section)
  (function () {
    var id = decodeURIComponent(location.hash.slice(1)), el = id && document.getElementById(id), P = el && el.closest(".yd-page");
    var i = P ? pages.indexOf(P) : -1;
    if (i > 0) { toS2(true); stage.classList.add("is-s2"); s2.inert = true; s2In.forEach(function (p) { p[0].style.opacity = "0"; }); shade.style.opacity = "0"; cur = i; hero.page(i, { instant: true }); pageIn(pages[i], 1, true); locked = false; setHash(i); }
    else if (id === "yard") { toS2(true); }
    mark();
  })();
  later(1500, function () { locked = false; });
  window.__stage = { toS2: toS2, toHero: toHero, go: go, get state() { return state; }, get locked() { return locked || busy; }, get page() { return cur; } };
})();

/* the sections: tabs, copy buttons and reveals */
(function () {
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  var KW = {
    rust: "use pub fn let mut impl struct enum match if else return Ok Err Self self as",
    solidity: "import from contract is constructor function external public view returns uint8 uint256 address bool memory modifier pragma",
    bash: "",
  };
  function hl(code, lang) {
    var kw = {}; KW[lang].split(" ").forEach(function (w) { if (w) kw[w] = 1; });
    return code.split("\n").map(function (line) {
      var out = "", m, rx = /(\/\/[^\n]*)|("(?:[^"\\]|\\.)*")|(--?[A-Za-z][\w-]*)|(\b\d+\b)|([A-Za-z_][\w]*)|([\s\S])/g, first = true;
      while ((m = rx.exec(line))) {
        var t = m[0], cls = "";
        if (m[1]) cls = "tk-c"; else if (m[2]) cls = "tk-s"; else if (m[3]) cls = lang === "bash" ? "tk-n" : ""; else if (m[4]) cls = "tk-n";
        else if (m[5]) {
          if (lang === "bash") { cls = first ? "tk-k" : ""; }
          else if (kw[t]) cls = "tk-k"; else if (/^[A-Z]/.test(t)) cls = "tk-t"; else if (line.charAt(rx.lastIndex) === "(") cls = "tk-f";
        }
        if (!/^\s+$/.test(t)) first = false;
        out += cls ? '<span class="' + cls + '">' + esc(t) + "</span>" : esc(t);
      }
      return out;
    });
  }
  var HOLDER = "me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl";
  var WAYS = [
    { title: "src/contract.rs", lang: "rust", hi: [4], docs: "https://github.com/Chibey-max/Shipyard/tree/main/contracts/cosmwasm/me-id#readme", code: 'use shipyard_me_id::{require_me_id, KycLevel};\n\npub fn join(deps: DepsMut, info: MessageInfo) -> Result<Response, ContractError> {\n    require_me_id(&deps.querier, info.sender.as_str(), KycLevel::One)?;\n    // only verified people reach this line\n    Ok(Response::new().add_attribute("action", "join"))\n}' },
    { title: "src/Poll.sol", lang: "solidity", hi: [7], docs: "https://github.com/Chibey-max/Shipyard/tree/main/contracts/solidity#readme", code: 'import {MeIdGated} from "@shipyard-me/contracts/MeIdGated.sol";\nimport {IMeIdRegistry} from "@shipyard-me/contracts/IMeIdRegistry.sol";\n\ncontract Poll is MeIdGated {\n    constructor(IMeIdRegistry r) MeIdGated(r) {}\n\n    function vote(uint8 option) external onlyMeId(1) {\n        // one verified person, one vote\n    }\n}' },
    { title: "~/my-dao", lang: "bash", hi: [], docs: "https://github.com/Chibey-max/Shipyard/tree/main/packages/cli#readme", code: "npx create-me-dapp my-dao --template poll\nshipyard meid " + HOLDER + "\nshipyard deploy" },
    { title: "Claude Code", lang: "bash", hi: [], docs: "https://github.com/Chibey-max/Shipyard/tree/main/packages/mcp#readme", code: "claude mcp add shipyard -- npx shipyard-mcp" },
  ];
  var tabs = [].slice.call(document.querySelectorAll(".yd-way")), panel = document.getElementById("way-panel");
  function pick(i, focus) {
    var w = WAYS[i];
    tabs.forEach(function (t, j) { t.setAttribute("aria-selected", j === i ? "true" : "false"); t.tabIndex = j === i ? 0 : -1; });
    if (focus) tabs[i].focus();
    panel.setAttribute("aria-labelledby", tabs[i].id);
    panel.querySelector(".yd-code-title").textContent = w.title;
    panel.querySelector("code").innerHTML = hl(w.code, w.lang).map(function (l, n) {
      return '<span class="ln' + (w.hi.indexOf(n + 1) >= 0 ? " hi" : "") + '" data-n="' + (n + 1) + '">' + (l || " ") + "</span>";
    }).join("");
    panel.dataset.code = w.code;
    var docs = panel.querySelector("[data-docs]");
    if (docs) docs.href = w.docs; // each way opens its own docs
  }
  if (panel && tabs.length) {
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { pick(i); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
        if (e.key === "Home") d = -i; if (e.key === "End") d = tabs.length - 1 - i;
        if (!d) return; e.preventDefault(); pick((i + d + tabs.length) % tabs.length, true);
      });
    });
    pick(0);
  }
  [].forEach.call(document.querySelectorAll(".yd-copy"), function (b) {
    b.addEventListener("click", function () {
      var text = b.dataset.copy === "way" ? panel.dataset.code : b.dataset.copy, lbl = b.querySelector("span");
      var done = function () { lbl.textContent = "Copied"; __later(function () { lbl.textContent = "Copy"; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {}); else done();
    });
  });
  // reveals: the flow draws its line, the Doctor pastes the error and then answers
  if (document.documentElement.classList.contains("deck")) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.setAttribute("data-in", ""); io.unobserve(e.target); } });
  }, { threshold: 0.25 });
  [].forEach.call(document.querySelectorAll(".yd-flow, .yd-doctor"), function (el) { io.observe(el); });

})();
/* The Doctor preview: types a real ME error, then shows the rule that answers it; three cases in turn, only while its page is up.
   Links to the Doctor page fade the yard out first. */
(function () {
  var card = document.querySelector(".yd-pv-card"), sec = document.getElementById("doctor");
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (card && sec) {
    var cases = JSON.parse(card.getAttribute("data-cases")), k = 0, T = [], on = false;
    var q = function (s) { return card.querySelector(s); }, err = q(".yd-pv-err"), dots = [].slice.call(card.querySelectorAll(".yd-pv-dots i"));
    function later(ms, f) { T.push(__later(f, ms)); }
    function clear() { T.forEach(clearTimeout); T = []; }
    function show(i) {
      var c = cases[i]; k = i;
      dots.forEach(function (d, j) { d.classList.toggle("is-on", j === i); });
      card.classList.add("is-wait"); card.classList.remove("is-stamp");
      later(reduce ? 0 : 380, function () {
        q(".yd-pv-rule").textContent = c.rule; q(".yd-pv-n").textContent = c.n; q(".yd-pv-title").textContent = c.title; q(".yd-pv-fix span").textContent = c.fix;
        if (reduce) { err.textContent = c.err; card.classList.remove("is-wait"); return; }
        var n = 0, step = Math.max(1, Math.round(c.err.length / 46)); err.textContent = ""; err.classList.add("is-typing");
        (function type() { n = Math.min(c.err.length, n + step); err.textContent = c.err.slice(0, n); if (n < c.err.length) later(18, type); else { err.classList.remove("is-typing"); later(320, function () { card.classList.remove("is-wait"); card.classList.add("is-stamp"); later(4300, function () { show((k + 1) % cases.length); }); }); } })();
      });
    }
    new MutationObserver(function () {
      var now = sec.classList.contains("is-on");
      if (now === on) return; on = now; clear();
      if (on) later(reduce ? 0 : 700, function () { show(0); }); else card.classList.add("is-wait");
    }).observe(sec, { attributes: true, attributeFilter: ["class"] });
  }
  // the six traps on a touch screen: each card turns to its fix, turns back and the row slides on; a tap turns a card
  // by hand and the row waits a while before it carries on
  (function () {
    var sec = document.getElementById("traps"), row = sec && sec.querySelector(".yd-traps");
    if (!row) return;
    var cards = [].slice.call(row.children), at = 0, step = 0, hold = 0, tick = null, on = false;
    var phone = window.matchMedia("(max-width: 63.99rem)"), touch = window.matchMedia("(hover: none)");
    var dots = document.createElement("div"); dots.className = "yd-trap-dots"; dots.setAttribute("aria-hidden", "true");
    cards.forEach(function (c, i) { var b = document.createElement("button"); b.type = "button"; b.tabIndex = -1; b.addEventListener("click", function () { pause(); goTo(i); }); dots.appendChild(b); });
    row.after(dots);
    function paint() { [].forEach.call(dots.children, function (b, i) { b.classList.toggle("is-on", i === at); }); }
    function goTo(i) { cards.forEach(function (c) { c.classList.remove("is-flip"); }); at = (i + cards.length) % cards.length; step = 0; paint(); row.scrollTo({ left: cards[at].offsetLeft - row.offsetLeft - (row.clientWidth - cards[at].offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" }); }
    function run() {
      clearTimeout(tick); if (!on) return;
      tick = __later(function () {
        if (Date.now() < hold) return run();
        if (step === 0) { cards[at].classList.add("is-flip"); step = 1; } else goTo(at + 1);
        run();
      }, step === 0 ? 2600 : 4200);
    }
    function pause() { hold = Date.now() + 9000; }
    row.addEventListener("click", function (e) {
      var c = e.target.closest(".yd-trap"); if (!c || !(phone.matches || touch.matches)) return;
      pause(); c.classList.toggle("is-flip"); c.blur(); var i = cards.indexOf(c); if (i !== at) { at = i; paint(); } step = c.classList.contains("is-flip") ? 1 : 0;
    });
    row.addEventListener("touchstart", pause, { passive: true });
    var sc = null;
    row.addEventListener("scroll", function () { clearTimeout(sc); sc = __later(function () {
      var mid = row.scrollLeft + row.clientWidth / 2, best = 0;
      cards.forEach(function (c, i) { if (Math.abs(c.offsetLeft - row.offsetLeft + c.offsetWidth / 2 - mid) < Math.abs(cards[best].offsetLeft - row.offsetLeft + cards[best].offsetWidth / 2 - mid)) best = i; });
      if (best !== at) { cards[at].classList.remove("is-flip"); at = best; step = 0; paint(); }
    }, 120); }, { passive: true });
    paint();
    new MutationObserver(function () {
      var now = sec.classList.contains("is-in") && (phone.matches || touch.matches) && !reduce;
      if (now === on) return; on = now;
      if (on) { hold = 0; step = 0; run(); } else { clearTimeout(tick); cards.forEach(function (c) { c.classList.remove("is-flip"); }); }
    }).observe(sec, { attributes: true, attributeFilter: ["class"] });
  })();
  __on(document, "click", function (e) {
    var a = e.target.closest && e.target.closest("a[href^='/doctor'], a[href^='/verify']");
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); document.documentElement.classList.add("is-leaving");
    __later(function () { location.href = a.getAttribute("href"); }, reduce ? 0 : 430);
  });
  __on(window, "pageshow", function (e) { if (e.persisted) document.documentElement.classList.remove("is-leaving"); });
  if (typeof flowLamp === "function") flowLamp();
  if (typeof dayNight === "function") dayNight(); // the sun and moon switch in the top bar
})();

  return function () { __cleanup(); delete window.__stage; delete window.__deckMark; };
}
