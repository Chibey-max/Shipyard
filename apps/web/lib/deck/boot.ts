// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
import * as THREE from "three";
import { mountJunk } from "./junk";
import { startStage } from "./stage";

/** Mount the junk and the port on #hero-canvas, then start the deck. Returns a cleanup for unmount. */
export function bootLanding() {
  var htmlClass = document.documentElement.className;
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
  window.hero = api;
  function mount() {
    if (dead) return;
    try { real = mountJunk(THREE, document.getElementById("hero-canvas"), o); } catch (e) { console.error(e); }
    var c = q; q = null; if (real) c.forEach(function (x) { real[x[0]].apply(real, x[1]); });
  }
  raf = requestAnimationFrame(function () { tm = window.setTimeout(mount, 30); });
  var stopStage = startStage();
  return function () {
    dead = true; cancelAnimationFrame(raf); clearTimeout(tm); stopStage();
    if (real) real.dispose();
    delete window.hero;
    document.documentElement.className = htmlClass;
    document.documentElement.removeAttribute("data-page");
  };
}
