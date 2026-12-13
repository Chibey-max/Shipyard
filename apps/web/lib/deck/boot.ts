// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
import * as THREE from "three";
import { mountJunk } from "./junk";
import { startStage } from "./stage";
import { veilDragon } from "./dragon";

/** Mount the junk and the port on #hero-canvas, then start the deck. Returns a cleanup for unmount. */
export function bootLanding() {
  var htmlClass = document.documentElement.className;
  var stopVeil = veilDragon();
  var o = { sails: "rust", glow: 1, motion: true };
  o.wordAbove = document.querySelector(".sy-scroll");
  o.scroll = o.wordAbove;
  o.pages = ["s2"].concat([].slice.call(document.querySelectorAll("[data-station]")).map(function (e) { return e.getAttribute("data-station"); }));
  // the page paints first; the harbour is built a frame later, and the stage's calls wait for it in a queue
  var real = null, q = [], api = {}, dead = false, raf = 0, tm = 0;
  ["cam", "sink", "roll", "track", "page", "set", "dispose"].forEach(function (k) {
    api[k] = function () { if (real) return real[k].apply(real, arguments); if (q) q.push([k, arguments]); return 0; };
  });
  api.pageAt = function () { return real ? real.pageAt() : 0; };
  api.flight = function (b) { return real && real.flight ? real.flight(b) : b || 2100; };
  window.hero = api;
  var mount = function () {
    if (dead) return;
    try { real = mountJunk(THREE, document.getElementById("hero-canvas"), o); } catch (e) { console.error(e); }
    var c = q; q = null; if (real) c.forEach(function (x) { real[x[0]].apply(real, x[1]); });
  };
  // the curtain lifts when the junk has built its shaders and drawn with its own faces (the word and the scroll are
  // drawn in the scene) and frames run smoothly, or after 20 s whatever happens; the live data waits for it so it never slows the scene
  var lifted = false, safety = window.setTimeout(lift, 20000), fontT = 0;
  function lift() {
    if (lifted || dead) return; lifted = true; clearTimeout(safety);
    document.documentElement.classList.add("deck-ready");
    window.dispatchEvent(new Event("deck:ready"));
  }
  function afterFonts(f) {
    if (!document.fonts || !document.fonts.load) return f();
    var faces = ['400 100px "The Inquisition"', '600 100px "Archivo"', '600 12px "EB Garamond"', '15px "EB Garamond"', '48px "Ma Shan Zheng"'];
    Promise.race([Promise.all(faces.map(function (x) { return document.fonts.load(x, "一二三四舟Ab").catch(function () {}); })), new Promise(function (r) { fontT = window.setTimeout(r, 5000); })]).then(f);
  }
  // the scene calls onReady once its shaders are built and its first frame is drawn
  // after the first frame the driver may still finish shaders on first draw: wait for three quick frames in a row
  function settle(cb) { var t0 = performance.now(), last = t0, good = 0; (function f() { requestAnimationFrame(function () { var n = performance.now(); good = n - last < 100 ? good + 1 : 0; last = n; if (good >= 3 || n - t0 > 9000) cb(); else f(); }); })(); }
  o.onReady = function () { afterFonts(function () { settle(lift); }); };
  var mount0 = mount;
  mount = function () {
    mount0();
    if (!real) { document.documentElement.classList.add("no-3d"); lift(); }
  };
  raf = requestAnimationFrame(function () { tm = window.setTimeout(mount, 30); });
  var stopStage = startStage();
  return function () {
    dead = true; stopVeil(); cancelAnimationFrame(raf); clearTimeout(tm); clearTimeout(safety); clearTimeout(fontT); stopStage();
    if (real) real.dispose();
    delete window.hero;
    document.documentElement.className = htmlClass;
    document.documentElement.removeAttribute("data-page");
  };
}
