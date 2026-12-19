// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
import { syQuality } from "./quality";

/* Shipyard Doctor's room: a Chinese apothecary where a plague doctor keeps ME's known traps in a medicine cabinet,
   one drawer for each Doctor rule. A round moon window behind him, the case on the desk in front. three.js r158 (UMD build). */
export function mountDoctor(THREE, canvas, opts) {
  var o = Object.assign({ rules: [] }, opts || {});
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: "high-performance" });
  // how much this device draws: the tier picks the pixel ratio, and the frames can lower it (quality.js)
  var Q = syQuality(renderer), PR = Q.pr();
  renderer.setPixelRatio(PR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x050403, 1);

  var PI = Math.PI, V3 = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var bin = [];
  function keep(x) { bin.push(x); return x; }
  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0d0a09, 0.06);
  var camera = new THREE.PerspectiveCamera(38, 1, 0.05, 60);
  var room = new THREE.Group(); scene.add(room);
  var OUT = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";

  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function mkCanvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function texOf(c, srgb, rx, ry) {
    var t = keep(new THREE.CanvasTexture(c));
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry || rx); }
    return t;
  }
  // a tangent-space normal map from the luminance of a canvas
  function normalFrom(src, k, rx, ry) {
    var w = src.width, h = src.height, s = src.getContext("2d").getImageData(0, 0, w, h).data, c = mkCanvas(w, h), g = c.getContext("2d"), im = g.createImageData(w, h), D = new Uint32Array(im.data.buffer), L = new Float32Array(w * h), kk = k / 765;
    for (var i = 0, j = 0; j < L.length; i += 4, j++) L[j] = (s[i] + s[i + 1] + s[i + 2]) * kk;
    for (var y = 0; y < h; y++) {
      var r0 = y * w, ru = ((y + h - 1) % h) * w, rd = ((y + 1) % h) * w;
      for (var x = 0; x < w; x++) {
        var dx = L[r0 + (x < w - 1 ? x + 1 : 0)] - L[r0 + (x ? x - 1 : w - 1)], dy = L[rd + x] - L[ru + x], n = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
        D[r0 + x] = 0xff000000 | (((n + 127.5) | 0) << 16) | (((dy * n + 127.5) | 0) << 8) | ((-dx * n + 127.5) | 0);
      }
    }
    g.putImageData(im, 0, 0);
    return texOf(c, false, rx, ry);
  }
  function std(p) { return keep(new THREE.MeshStandardMaterial(p)); }
  function phys(p) { return keep(new THREE.MeshPhysicalMaterial(p)); }
  function geo(g) { return keep(g); }
  function mesh(g, m, x, y, z, parent, noShadow) {
    var me = new THREE.Mesh(g, m); me.position.set(x || 0, y || 0, z || 0);
    if (!noShadow) { me.castShadow = true; me.receiveShadow = true; }
    (parent || room).add(me); return me;
  }
  var BOX = geo(new THREE.BoxGeometry(1, 1, 1));
  function box(w, h, d, m, x, y, z, parent, noShadow) { var b = mesh(BOX, m, x, y, z, parent, noShadow); b.scale.set(w, h, d); return b; }
  function cyl(rt, rb, h, seg, m, x, y, z, parent, open) { return mesh(geo(new THREE.CylinderGeometry(rt, rb, h, seg || 24, 1, !!open)), m, x, y, z, parent); }
  function lathe(pts, seg, m, x, y, z, parent) { return mesh(geo(new THREE.LatheGeometry(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), seg || 32)), m, x, y, z, parent); }

  /* ================= painted textures ================= */
  // canvases that become normal maps are drawn on the CPU: reading a GPU canvas back costs seconds
  function woodCanvas(w, h, base, seed, planks, dark) {
    var c = mkCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true }), r = rnd(seed), ph = h / (planks || 1);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (var p = 0; p < h - 1; p += ph) {
      var sh = (r() - 0.5) * 0.22;
      g.fillStyle = sh > 0 ? "rgba(255,214,170," + (sh * 0.35).toFixed(3) + ")" : "rgba(0,0,0," + (-sh).toFixed(3) + ")"; g.fillRect(0, p, w, ph);
      var off = r() * w;
      for (var i = 0; i < ph * 0.7; i++) {
        var y = p + r() * ph, a = 0.03 + r() * (dark || 0.11), amp = 0.6 + r() * 2.6, fr = 0.002 + r() * 0.012, f0 = r() * 9;
        g.strokeStyle = (r() < 0.2 ? "rgba(255,226,190," : "rgba(0,0,0,") + a.toFixed(3) + ")"; g.lineWidth = 0.4 + r() * 1.3;
        g.beginPath(); for (var x = -8; x <= w + 8; x += 8) { var yy = y + Math.sin((x + off) * fr + f0) * amp; if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke();
      }
      for (var k = 0; k < 2; k++) if (r() < 0.5) { var kx = r() * w, ky = p + ph * (0.2 + r() * 0.6), kr = 4 + r() * 9; var gr = g.createRadialGradient(kx, ky, 0, kx, ky, kr * 2.2); gr.addColorStop(0, "rgba(20,8,2,.55)"); gr.addColorStop(0.4, "rgba(30,12,4,.25)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.beginPath(); g.ellipse(kx, ky, kr * 2.4, kr, 0, 0, 2 * PI); g.fill(); }
      if (planks > 1) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(0, p, w, 1.6); g.fillStyle = "rgba(255,220,180,.06)"; g.fillRect(0, p + 1.6, w, 1); for (var e = 0; e < 2; e++) { var ex = r() * w; g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(ex, p, 1.4, ph); } }
    }
    return c;
  }
  function plasterCanvas(w, h, seed) {
    var c = mkCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true }), r = rnd(seed);
    g.fillStyle = "#8f8270"; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 260; i++) { var x = r() * w, y = r() * h, rr = 10 + r() * 90, gr = g.createRadialGradient(x, y, 0, x, y, rr); var dk = r() < 0.6; gr.addColorStop(0, dk ? "rgba(40,28,20," + (0.04 + r() * 0.1).toFixed(3) + ")" : "rgba(230,214,190," + (0.03 + r() * 0.07).toFixed(3) + ")"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? "rgba(0,0,0,.08)" : "rgba(255,240,220,.06)"; g.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5); }
    for (i = 0; i < 14; i++) { var sx = r() * w; g.strokeStyle = "rgba(40,26,16,.12)"; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(sx, r() * h * 0.3); for (var t = 0; t < 8; t++) g.lineTo(sx + (r() - 0.5) * 12, (t + 1) * h / 8); g.stroke(); }
    for (i = 0; i < 12; i++) { var cx0 = r() * w, cy0 = r() * h; g.strokeStyle = "rgba(30,20,12,.22)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(cx0, cy0); for (var q = 0; q < 6; q++) { cx0 += (r() - 0.5) * 30; cy0 += r() * 22; g.lineTo(cx0, cy0); } g.stroke(); }
    return c;
  }
  function paperCanvas(w, h, seed, tone) {
    var c = mkCanvas(w, h), g = c.getContext("2d"), r = rnd(seed);
    g.fillStyle = tone || "#d9c79e"; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 600; i++) { g.strokeStyle = "rgba(120,90,50," + (0.03 + r() * 0.06).toFixed(3) + ")"; g.lineWidth = 0.5; var x = r() * w, y = r() * h, a = r() * PI; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * (4 + r() * 14), y + Math.sin(a) * (4 + r() * 14)); g.stroke(); }
    for (i = 0; i < 18; i++) { var sx = r() * w, sy = r() * h, sr = 8 + r() * 40, gr = g.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr); gr.addColorStop(0, "rgba(150,110,60,.0)"); gr.addColorStop(0.8, "rgba(140,100,50,.10)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(sx - sr, sy - sr, sr * 2, sr * 2); }
    var vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(70,40,15,.45)"); g.fillStyle = vg; g.fillRect(0, 0, w, h);
    return c;
  }
  function porcelainCanvas(seed) {
    var w = 512, h = 256, c = mkCanvas(w, h), g = c.getContext("2d"), r = rnd(seed), B = "rgba(30,56,122,";
    g.fillStyle = "#e8e2d4"; g.fillRect(0, 0, w, h);
    g.fillStyle = B + ".92)"; g.fillRect(0, 18, w, 6); g.fillRect(0, 30, w, 2); g.fillRect(0, h - 42, w, 2); g.fillRect(0, h - 34, w, 7);
    g.strokeStyle = B + ".85)"; g.lineWidth = 2;
    for (var x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 34); g.lineTo(x + 12, 46); g.lineTo(x + 24, 34); g.stroke(); }       // a band of points below the rim
    for (x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x + 2, h - 44); g.quadraticCurveTo(x + 16, h - 74, x + 30, h - 44); g.stroke(); }   // lotus panels at the foot
    g.lineWidth = 2.6; g.beginPath();
    for (x = 0; x <= w; x += 4) { var y = h * 0.53 + Math.sin(x / w * PI * 6) * 24; if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    g.fillStyle = B + ".7)";
    for (x = 10; x < w; x += 26) { var y2 = h * 0.53 + Math.sin(x / w * PI * 6) * 24, up = Math.cos(x / w * PI * 6) > 0 ? -1 : 1; g.save(); g.translate(x, y2 + up * 9); g.rotate(up * 0.7 + (r() - 0.5) * 0.4); g.beginPath(); g.ellipse(0, 0, 9, 3.6, 0, 0, 2 * PI); g.fill(); g.restore(); }
    for (var i = 0; i < 6; i++) {
      var fx = (i + 0.25) * w / 6, fy = h * 0.53 + Math.sin(fx / w * PI * 6) * 24 + (i % 2 ? 30 : -30);
      g.lineWidth = 1.8; for (var k = 0; k < 8; k++) { var a = k / 8 * 2 * PI; g.beginPath(); g.ellipse(fx + Math.cos(a) * 9, fy + Math.sin(a) * 9, 7, 3.4, a, 0, 2 * PI); g.stroke(); }
      g.beginPath(); g.arc(fx, fy, 3.2, 0, 2 * PI); g.stroke();
    }
    for (i = 0; i < 1800; i++) { g.fillStyle = "rgba(90,80,60,.05)"; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
    return c;
  }
  function rugCanvas() {
    var w = 1024, h = 640, c = mkCanvas(w, h), g = c.getContext("2d"), r = rnd(41);
    g.fillStyle = "#4a1410"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#18203a"; g.fillRect(0, 0, w, 70); g.fillRect(0, h - 70, w, 70); g.fillRect(0, 0, 70, h); g.fillRect(w - 70, 0, 70, h);
    g.strokeStyle = "#a07a3e"; g.lineWidth = 5;
    function fret(x0, y0, len, horiz) { var n = Math.floor(len / 36); g.beginPath(); for (var i = 0; i < n; i++) { var a = horiz ? [x0 + i * 36, y0] : [x0, y0 + i * 36]; if (horiz) { g.moveTo(a[0], a[1] + 22); g.lineTo(a[0], a[1]); g.lineTo(a[0] + 26, a[1]); g.lineTo(a[0] + 26, a[1] + 16); g.lineTo(a[0] + 12, a[1] + 16); g.lineTo(a[0] + 12, a[1] + 8); } else { g.moveTo(a[0] + 22, a[1]); g.lineTo(a[0], a[1]); g.lineTo(a[0], a[1] + 26); g.lineTo(a[0] + 16, a[1] + 26); g.lineTo(a[0] + 16, a[1] + 12); g.lineTo(a[0] + 8, a[1] + 12); } } g.stroke(); }
    fret(40, 24, w - 80, true); fret(40, h - 46, w - 80, true); fret(24, 80, h - 160, false); fret(w - 46, 80, h - 160, false);
    g.strokeStyle = "#a07a3e"; g.lineWidth = 3; g.strokeRect(84, 84, w - 168, h - 168);
    g.save(); g.translate(w / 2, h / 2); g.strokeStyle = "rgba(190,140,70,.75)"; g.lineWidth = 4;
    for (var k = 0; k < 8; k++) { g.rotate(PI / 4); g.beginPath(); g.ellipse(0, -70, 26, 70, 0, 0, 2 * PI); g.stroke(); }
    g.beginPath(); g.arc(0, 0, 150, 0, 2 * PI); g.stroke(); g.beginPath(); g.arc(0, 0, 30, 0, 2 * PI); g.fillStyle = "#18203a"; g.fill(); g.restore();
    for (var i = 0; i < 26000; i++) { g.fillStyle = r() < 0.5 ? "rgba(0,0,0,.12)" : "rgba(255,200,160,.05)"; g.fillRect(r() * w, r() * h, 2, 2); }
    for (i = 0; i < 30; i++) { var x = r() * w, y = r() * h, rr = 30 + r() * 120, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, "rgba(0,0,0,.22)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    return c;
  }

  /* ================= materials ================= */
  var floorC = woodCanvas(1024, 1024, "#3a2618", 3, 8, 0.14), floorT = texOf(floorC, true, 3, 3), floorN = normalFrom(floorC, 2.2, 3, 3);
  var darkC = woodCanvas(512, 512, "#2c1a10", 7, 1, 0.16), darkT = texOf(darkC, true, 1, 1);
  var cabC = woodCanvas(512, 512, "#4a2e1a", 11, 1, 0.13), cabT = texOf(cabC, true, 1, 1), cabN = normalFrom(cabC, 1.6, 1, 1);
  var plasterC = plasterCanvas(1024, 1024, 5), plasterT = texOf(plasterC, true, 0.25, 0.25), plasterN = normalFrom(plasterC, 3.5, 0.25, 0.25);
  var paperT = texOf(paperCanvas(512, 512, 9), true);
  var M = {
    floor: std({ map: floorT, normalMap: floorN, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.62, color: 0xb8a490 }),
    plaster: std({ map: plasterT, normalMap: plasterN, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.95, color: 0x8c7c6a }),
    dark: std({ map: darkT, roughness: 0.7, color: 0x8a7464 }),
    cab: std({ map: cabT, normalMap: cabN, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.48, color: 0xa88a70 }),
    cabIn: std({ color: 0x1a0f09, roughness: 0.9 }),
    lac: std({ color: 0x5e1a10, roughness: 0.42, map: darkT }),
    gold: std({ color: 0xb48a46, metalness: 0.85, roughness: 0.34 }),
    brass: std({ color: 0xa47c40, metalness: 0.9, roughness: 0.3 }),
    iron: std({ color: 0x1c1a18, metalness: 0.6, roughness: 0.55 }),
    paper: std({ map: paperT, roughness: 0.9, color: 0xe8dcc0 }),
    stone: std({ color: 0x5a544c, roughness: 0.92, map: plasterT }),
    wax: std({ color: 0xe9dcc0, roughness: 0.6, emissive: 0x2a1404, emissiveIntensity: 0.6 }),
    rug: std({ map: texOf(rugCanvas(), true), roughness: 0.96 }),
    herb: std({ color: 0x4a3a22, roughness: 1 }),
  };

  /* ================= the room ================= */
  var RM = { x0: -6.5, x1: 6.5, z0: -4.0, z1: 5.5, h: 5.0 };
  var WIN = { x: 0.0, y: 2.42, r: 1.12, r2: 0.5, sp: 0.205 };
  var floor = mesh(geo(new THREE.PlaneGeometry(RM.x1 - RM.x0, RM.z1 - RM.z0)), M.floor, 0, 0, (RM.z0 + RM.z1) / 2);
  floor.rotation.x = -PI / 2; floor.castShadow = false;
  // the back wall, with the round window cut through it
  (function () {
    var s = new THREE.Shape(); s.moveTo(RM.x0, 0); s.lineTo(RM.x1, 0); s.lineTo(RM.x1, RM.h); s.lineTo(RM.x0, RM.h); s.lineTo(RM.x0, 0);
    var hole = new THREE.Path(); hole.absarc(WIN.x, WIN.y, WIN.r + 0.06, 0, 2 * PI, true); s.holes.push(hole);
    var g = geo(new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false, curveSegments: 72 }));
    var w = mesh(g, M.plaster, 0, 0, RM.z0 - 0.34); w.castShadow = true;
  })();
  [RM.x0, RM.x1].forEach(function (x, i) { var p = mesh(geo(new THREE.PlaneGeometry(RM.z1 - RM.z0, RM.h)), M.plaster, x, RM.h / 2, (RM.z0 + RM.z1) / 2); p.rotation.y = i ? -PI / 2 : PI / 2; p.castShadow = false; });
  var ceil = mesh(geo(new THREE.PlaneGeometry(RM.x1 - RM.x0, RM.z1 - RM.z0)), M.dark, 0, RM.h, (RM.z0 + RM.z1) / 2); ceil.rotation.x = PI / 2; ceil.castShadow = false;
  for (var bz = RM.z0 + 0.6; bz < RM.z1; bz += 1.7) box(RM.x1 - RM.x0, 0.26, 0.2, M.dark, 0, RM.h - 0.13, bz);
  box(RM.x1 - RM.x0, 0.3, 0.3, M.dark, 0, RM.h - 0.55, RM.z0 + 0.16);
  // wainscot and skirting along the back wall
  box(RM.x1 - RM.x0, 0.14, 0.06, M.dark, 0, 0.07, RM.z0 + 0.03);
  box(RM.x1 - RM.x0, 0.05, 0.05, M.dark, 0, 0.98, RM.z0 + 0.025);
  for (var px = RM.x0 + 0.5; px < -1.3; px += 0.9) { box(0.8, 0.72, 0.03, M.dark, px + 0.45, 0.55, RM.z0 + 0.015); }
  // lacquered columns framing the window bay, on stone drums, with a beam across
  var COLS = [-1.75, 1.75];
  COLS.forEach(function (x) {
    cyl(0.13, 0.14, RM.h - 0.2, 28, M.lac, x, (RM.h - 0.2) / 2 + 0.1, RM.z0 + 0.32);
    lathe([[0, 0], [0.24, 0], [0.25, 0.05], [0.22, 0.14], [0.17, 0.2], [0, 0.2]], 28, M.stone, x, 0, RM.z0 + 0.32);
  });
  box(3.9, 0.34, 0.26, M.lac, 0, 3.95, RM.z0 + 0.32);
  box(3.9, 0.06, 0.3, M.gold, 0, 3.76, RM.z0 + 0.32);
  // brackets (que ti) under the beam, carved in silhouette
  COLS.forEach(function (x, i) {
    var s = new THREE.Shape(), d = i ? -1 : 1;
    s.moveTo(0, 0); s.lineTo(0.62 * d, 0); s.bezierCurveTo(0.5 * d, -0.05, 0.42 * d, -0.12, 0.36 * d, -0.1); s.bezierCurveTo(0.3 * d, -0.2, 0.18 * d, -0.22, 0.12 * d, -0.3); s.bezierCurveTo(0.08 * d, -0.42, 0.02 * d, -0.46, 0, -0.5); s.lineTo(0, 0);
    var b = mesh(geo(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false })), M.lac, x, 3.78, RM.z0 + 0.27);
  });

  /* ---- the moon window ---- */
  var winG = new THREE.Group(); winG.position.set(WIN.x, WIN.y, RM.z0 - 0.17); room.add(winG);
  var ring = mesh(geo(new THREE.TorusGeometry(WIN.r + 0.03, 0.07, 14, 120)), M.dark, 0, 0, 0, winG); ring.scale.z = 2.2;
  mesh(geo(new THREE.TorusGeometry(WIN.r2, 0.026, 10, 90)), M.dark, 0, 0, 0, winG).scale.z = 2.2;
  // the lattice: ice-crack (bing lie), cut by splitting cells with random lines, between the rim and a clear centre
  var LAT = (function () {
    var r = rnd(2024), R = WIN.r + 0.02, r2 = WIN.r2, polys = [[[-R, -R], [R, -R], [R, R], [-R, R]]], segs = [];
    function area(P) { var a = 0; for (var i = 0; i < P.length; i++) { var p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
    function cen(P) { var x = 0, y = 0; P.forEach(function (p) { x += p[0]; y += p[1]; }); return [x / P.length, y / P.length]; }
    function weight(P) { var c = cen(P), d = Math.hypot(c[0], c[1]); return d > R * 1.02 || d < r2 * 0.6 ? 0 : area(P); }
    for (var it = 0; it < 64; it++) {
      polys.sort(function (a, b) { return weight(b) - weight(a); });
      var P = polys.shift(), c = cen(P), ang = r() * PI, n = [Math.cos(ang), Math.sin(ang)], A = [], B = [], cut = [];
      c = [c[0] + (r() - 0.5) * 0.06, c[1] + (r() - 0.5) * 0.06];
      for (var i = 0; i < P.length; i++) {
        var p = P[i], q = P[(i + 1) % P.length], dp = (p[0] - c[0]) * n[0] + (p[1] - c[1]) * n[1], dq = (q[0] - c[0]) * n[0] + (q[1] - c[1]) * n[1];
        (dp >= 0 ? A : B).push(p);
        if ((dp >= 0) !== (dq >= 0)) { var t = dp / (dp - dq), x = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; A.push(x); B.push(x); cut.push(x); }
      }
      polys.push(A, B); if (cut.length === 2) segs.push(cut);
    }
    // keep the parts of each cut that lie between the clear centre and the rim
    function roots(a, d, rad) { var A = d[0] * d[0] + d[1] * d[1], Bq = 2 * (a[0] * d[0] + a[1] * d[1]), C = a[0] * a[0] + a[1] * a[1] - rad * rad, D = Bq * Bq - 4 * A * C; if (D < 0) return []; var s = Math.sqrt(D); return [(-Bq - s) / (2 * A), (-Bq + s) / (2 * A)]; }
    var out = [];
    segs.forEach(function (sg) {
      var a = sg[0], d = [sg[1][0] - a[0], sg[1][1] - a[1]], ts = [0, 1].concat(roots(a, d, R - 0.01), roots(a, d, r2 + 0.01)).filter(function (t) { return t >= 0 && t <= 1; }).sort(function (x, y) { return x - y; });
      for (var k = 0; k < ts.length - 1; k++) { var m = (ts[k] + ts[k + 1]) / 2, mx = a[0] + d[0] * m, my = a[1] + d[1] * m, rr = Math.hypot(mx, my); if (rr < R - 0.01 && rr > r2 + 0.01 && ts[k + 1] - ts[k] > 1e-3) out.push([a[0] + d[0] * ts[k], a[1] + d[1] * ts[k], a[0] + d[0] * ts[k + 1], a[1] + d[1] * ts[k + 1]]); }
    });
    var im = new THREE.InstancedMesh(BOX, M.dark, out.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), zax = V3(0, 0, 1);
    out.forEach(function (sg, i) { var dx = sg[2] - sg[0], dy = sg[3] - sg[1], L = Math.hypot(dx, dy); q.setFromAxisAngle(zax, Math.atan2(dy, dx)); m4.compose(V3((sg[0] + sg[2]) / 2, (sg[1] + sg[3]) / 2, 0), q, V3(L + 0.02, 0.026, 0.055)); im.setMatrixAt(i, m4); });
    im.castShadow = true; im.receiveShadow = true; winG.add(im);
    // the same pattern as a mask for the moonbeam: white where light passes
    var N = 512, cv = mkCanvas(N, N), g = cv.getContext("2d"), k2 = N / (2 * R);
    g.fillStyle = "#000"; g.fillRect(0, 0, N, N); g.fillStyle = "#fff"; g.beginPath(); g.arc(N / 2, N / 2, (R - 0.03) * k2, 0, 2 * PI); g.fill();
    g.strokeStyle = "#000"; g.lineCap = "round"; g.lineWidth = 0.03 * k2;
    out.forEach(function (sg) { g.beginPath(); g.moveTo(N / 2 + sg[0] * k2, N / 2 - sg[1] * k2); g.lineTo(N / 2 + sg[2] * k2, N / 2 - sg[3] * k2); g.stroke(); });
    g.lineWidth = 0.05 * k2; g.beginPath(); g.arc(N / 2, N / 2, r2 * k2, 0, 2 * PI); g.stroke();
    var t = texOf(cv, false); t.anisotropy = 1;
    return { tex: t, R: R };
  })();
  // a carved frame around the opening, flush with the wall
  (function () {
    var s = new THREE.Shape(); s.absarc(0, 0, WIN.r + 0.34, 0, 2 * PI, false); var h = new THREE.Path(); h.absarc(0, 0, WIN.r + 0.05, 0, 2 * PI, true); s.holes.push(h);
    var fr = mesh(geo(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 96 })), M.cab, 0, 0, 0.17, winG);
    var s2 = new THREE.Shape(); s2.absarc(0, 0, WIN.r + 0.27, 0, 2 * PI, false); var h2 = new THREE.Path(); h2.absarc(0, 0, WIN.r + 0.2, 0, 2 * PI, true); s2.holes.push(h2);
    mesh(geo(new THREE.ExtrudeGeometry(s2, { depth: 0.012, bevelEnabled: false, curveSegments: 96 })), M.gold, 0, 0, 0.245, winG);
  })();
  // stone sill
  box(1.3, 0.08, 0.5, M.stone, WIN.x, WIN.y - WIN.r - 0.12, RM.z0 + 0.05);

  /* ---- the night outside: sky, moon, the harbour's roofs and masts ---- */
  var skyC = mkCanvas(1024, 1024), sg = skyC.getContext("2d");
  (function () {
    var r = rnd(77), g = sg; g.clearRect(0, 0, 1024, 1024);
    g.fillStyle = "#000"; g.beginPath(); g.moveTo(0, 1024); g.lineTo(0, 760);
    [[0, 760], [120, 742], [180, 700], [260, 712], [300, 690], [380, 700], [430, 668], [520, 676], [560, 720], [640, 716], [700, 684], [780, 690], [840, 730], [940, 720], [1024, 740]].forEach(function (p, i, a) { if (i) { var q = a[i - 1]; g.quadraticCurveTo((q[0] + p[0]) / 2, Math.min(q[1], p[1]) - 18, p[0], p[1]); } });
    g.lineTo(1024, 1024); g.closePath(); g.fill();
    g.strokeStyle = "#000";
    [[150, 700, 440], [176, 702, 520], [612, 716, 470], [640, 714, 560], [668, 715, 500], [890, 724, 600]].forEach(function (m) { g.lineWidth = 4; g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(m[0], m[2]); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(m[0], m[2] + 20); g.lineTo(m[0] + 46, m[1] - 4); g.stroke(); g.beginPath(); g.moveTo(m[0], m[2] + 20); g.lineTo(m[0] - 40, m[1] - 6); g.stroke(); });
    for (var i = 0; i < 6; i++) { var lx = 100 + r() * 820, ly = 700 + r() * 60; var gr = g.createRadialGradient(lx, ly, 0, lx, ly, 8); gr.addColorStop(0, "rgba(255,170,80,1)"); gr.addColorStop(1, "rgba(255,120,40,0)"); g.fillStyle = gr; g.fillRect(lx - 8, ly - 8, 16, 16); }
  })();
  var skyT = texOf(skyC, true);
  var skyMat = keep(new THREE.ShaderMaterial({
    uniforms: { tSil: { value: skyT }, uTime: { value: 0 }, uMoon: { value: new THREE.Vector2(0.66, 0.45) }, uDay: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "uniform sampler2D tSil; uniform float uTime; uniform vec2 uMoon; uniform float uDay; varying vec2 vUv;\n" +
      "float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }\n" +
      "float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x), mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x), f.y); }\n" +
      "float fb(vec2 p){ float s = 0., a = .5; for(int i=0;i<5;i++){ s += a*n(p); p *= 2.03; a *= .5; } return s; }\n" +
      "void main(){ vec2 uv = vUv; vec3 c = mix(vec3(.05,.08,.16), vec3(.012,.02,.05), smoothstep(.2,1.,uv.y));\n" +
      " float d = length((uv-uMoon)*vec2(1.,1.)); c += vec3(.35,.45,.7)*exp(-d*7.)*0.9 + vec3(.5,.6,.9)*exp(-d*22.)*1.2;\n" +
      " float disc = smoothstep(.062,.056,d); float mare = fb(uv*38.+3.)*.35; c = mix(c, vec3(4.2,4.3,4.6)*(1.-mare), disc);\n" +
      " float cl = smoothstep(.45,.85, fb(vec2(uv.x*3.+uTime*.012, uv.y*7.))); c = mix(c, c*.35 + vec3(.06,.07,.1)*(1.+3.*exp(-d*6.)), cl*.8*smoothstep(.35,.6,uv.y));\n" +
      " float st = step(.9975, h(floor(uv*420.))) * smoothstep(.4,.9,uv.y) * (1.-disc); c += st*vec3(1.5);\n" +
      " vec4 s = texture2D(tSil, uv); c = mix(c, vec3(.004,.005,.01), s.a*(1.-s.r)); c += s.rgb*s.r*3.;\n" +
      // by day: clear blue, the sun where the moon was, white cloud, the harbour's roofs and masts soft in the haze
      " vec3 dc = mix(vec3(.62,.76,.9), vec3(.15,.37,.72), smoothstep(.15,1.,uv.y));\n" +
      " dc += vec3(1.,.88,.66)*exp(-d*5.)*.45 + vec3(1.,.95,.85)*exp(-d*16.)*.7; dc = mix(dc, vec3(3.4,3.2,2.9), smoothstep(.06,.053,d));\n" +
      " float dcl = smoothstep(.5,.86, fb(vec2(uv.x*3.+uTime*.01, uv.y*6.))); dc = mix(dc, vec3(.97,.97,.98)*(.85 + .3*exp(-d*4.)), dcl*.7*smoothstep(.35,.6,uv.y));\n" +
      " dc = mix(dc, vec3(.42,.5,.6)*(.85 + .25*uv.y), s.a*(1.-s.r));\n" +
      " gl_FragColor = vec4(mix(c, dc, uDay),1.);" + OUT + "}",
    depthWrite: true, fog: false,
  }));
  var sky = mesh(geo(new THREE.PlaneGeometry(5.6, 5.6)), skyMat, WIN.x + 0.3, WIN.y + 0.2, RM.z0 - 2.4, room, true);

  /* ---- the shelves to the left of the window: jars, bottles, scrolls ---- */
  var SH = { x0: -5.6, x1: -2.15, z: RM.z0 + 0.25, y: [0.08, 0.95, 1.75, 2.55, 3.3], d: 0.48 };
  (function () {
    var w = SH.x1 - SH.x0, cx = (SH.x0 + SH.x1) / 2;
    SH.y.forEach(function (y) { box(w, 0.05, SH.d, M.dark, cx, y, SH.z); });
    for (var x = SH.x0; x <= SH.x1 + 1e-3; x += w / 3) box(0.06, SH.y[SH.y.length - 1], SH.d, M.dark, x, SH.y[SH.y.length - 1] / 2, SH.z);
    box(w + 0.1, 0.08, SH.d + 0.06, M.dark, cx, SH.y[SH.y.length - 1] + 0.05, SH.z);
    var r = rnd(19), porcT = texOf(porcelainCanvas(23), true);
    var jarG = geo(new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.11, 0.02], [0.135, 0.1], [0.14, 0.17], [0.12, 0.24], [0.08, 0.28], [0.075, 0.31], [0.085, 0.32], [0, 0.32]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 28));
    var jarM = std({ map: porcT, roughness: 0.22, metalness: 0.0, color: 0xffffff });
    var botG = geo(new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.055, 0.01], [0.055, 0.13], [0.03, 0.18], [0.016, 0.2], [0.016, 0.25], [0.02, 0.26], [0, 0.26]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 18));
    var botM = phys({ color: 0x3a6a4a, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.72, emissive: 0x0a1a10, emissiveIntensity: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 });
    var scG = geo(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 12)), scM = std({ map: paperT, color: 0xd2c09a, roughness: 0.85 });
    var jars = [], bots = [], scrolls = [];
    for (var s = 0; s < SH.y.length - 1; s++) for (var b = 0; b < 3; b++) {
      var bx0 = SH.x0 + b * w / 3 + 0.08, bx1 = bx0 + w / 3 - 0.16, y0 = SH.y[s] + 0.025, kind = (s * 3 + b) % 4;
      if (kind === 2) { for (var k = 0; k < 14; k++) scrolls.push([bx0 + 0.05 + r() * (bx1 - bx0 - 0.1), y0 + 0.035 + (k % 3) * 0.066, SH.z + (r() - 0.5) * 0.1, r()]); continue; }
      for (var x = bx0 + 0.12; x < bx1 - 0.06; x += 0.26 + r() * 0.14) {
        if (r() < (kind === 3 ? 0.75 : 0.3)) bots.push([x, y0, SH.z + (r() - 0.5) * 0.16, 0.8 + r() * 0.5, r()]);
        else jars.push([x, y0, SH.z + (r() - 0.5) * 0.12, 0.7 + r() * 0.55, r()]);
      }
    }
    function inst(g, m, list, fn) { var im = new THREE.InstancedMesh(g, m, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); list.forEach(function (it, i) { fn(it, m4, q, e); im.setMatrixAt(i, m4); }); im.castShadow = im.receiveShadow = true; room.add(im); return im; }
    inst(jarG, jarM, jars, function (it, m4, q, e) { q.setFromEuler(e.set(0, it[4] * 6.28, 0)); m4.compose(V3(it[0], it[1], it[2]), q, V3(it[3], it[3] * (0.8 + it[4] * 0.5), it[3])); });
    var bi = inst(botG, botM, bots, function (it, m4, q, e) { q.identity(); m4.compose(V3(it[0], it[1], it[2]), q, V3(it[3], it[3], it[3])); });
    var bc = [0x3a6a4a, 0x6a3a1a, 0x2a3a6a, 0x7a5a2a, 0x4a1a1a], col = new THREE.Color();
    bots.forEach(function (it, i) { bi.setColorAt(i, col.setHex(bc[Math.floor(it[4] * bc.length)])); });
    inst(scG, scM, scrolls, function (it, m4, q, e) { q.setFromEuler(e.set(PI / 2, it[3] * 0.4 - 0.2, PI / 2)); m4.compose(V3(it[0], it[1], it[2]), q, V3(1, 0.7 + it[3] * 0.4, 1)); });
  })();

  /* ---- the medicine cabinet: one drawer for every Doctor rule ---- */
  var CAB = { x0: 2.15, x1: 5.95, z: RM.z0, d: 0.56, yd0: 0.84, yd1: 2.34, top: 2.62, cols: 7, rows: 3 };
  var DRAWERS = [];
  var labelC = mkCanvas(2048, 512), labelT = texOf(labelC, true);
  var LW = 2048 / 7, LH = 512 / 3;
  function drawLabels() {
    var g = labelC.getContext("2d"), r = rnd(5), NUM = "一二三四五六七八九十";
    function cn(n) { return n <= 10 ? NUM[n - 1] : n < 20 ? "十" + NUM[n - 11] : NUM[Math.floor(n / 10) - 1] + "十" + (n % 10 ? NUM[n % 10 - 1] : ""); }
    for (var i = 0; i < 21; i++) {
      var cx = (i % 7) * LW, cy = Math.floor(i / 7) * LH, rule = o.rules[i] || { id: "RULE " + (i + 1) };
      g.save(); g.beginPath(); g.rect(cx, cy, LW, LH); g.clip();
      g.fillStyle = "#d6c49c"; g.fillRect(cx, cy, LW, LH);
      for (var k = 0; k < 160; k++) { g.fillStyle = "rgba(110,80,40," + (0.04 + r() * 0.07).toFixed(3) + ")"; g.fillRect(cx + r() * LW, cy + r() * LH, 1 + r() * 2, 1); }
      var vg = g.createRadialGradient(cx + LW / 2, cy + LH / 2, LH * 0.2, cx + LW / 2, cy + LH / 2, LW * 0.6); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(80,45,15,.5)"); g.fillStyle = vg; g.fillRect(cx, cy, LW, LH);
      g.strokeStyle = "rgba(140,30,14,.85)"; g.lineWidth = 3; g.strokeRect(cx + 9, cy + 9, LW - 18, LH - 18);
      g.fillStyle = "#8c1e0e"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = '58px "Ma Shan Zheng", "Noto Serif CJK SC", serif'; g.fillText(cn(i + 1), cx + LW / 2, cy + LH * 0.36);
      var id = rule.id.replace(/_/g, " "), fs = id.length > 13 ? 23 : 27;
      g.fillStyle = "#2a1a10"; g.font = "500 " + fs + 'px "JetBrains Mono", ui-monospace, monospace'; g.fillText(id, cx + LW / 2, cy + LH * 0.74);
      g.restore();
    }
    labelT.needsUpdate = true;
  }
  (function () {
    var g = new THREE.Group(); room.add(g);
    var W = CAB.x1 - CAB.x0, cx = (CAB.x0 + CAB.x1) / 2, zf = CAB.z + CAB.d, side = 0.07, sep = 0.05;
    box(W, CAB.top, 0.04, M.cab, cx, CAB.top / 2, CAB.z + 0.02, g);
    [CAB.x0 + side / 2, CAB.x1 - side / 2].forEach(function (x) { box(side, CAB.top, CAB.d, M.cab, x, CAB.top / 2, CAB.z + CAB.d / 2, g); });
    box(W + 0.16, 0.07, CAB.d + 0.1, M.cab, cx, CAB.top + 0.035, CAB.z + CAB.d / 2 + 0.03, g);
    box(W + 0.24, 0.05, CAB.d + 0.16, M.cab, cx, CAB.top + 0.095, CAB.z + CAB.d / 2 + 0.05, g);
    box(W + 0.04, 0.12, CAB.d + 0.02, M.dark, cx, 0.06, CAB.z + CAB.d / 2, g);
    var gx = (W - 2 * side - (CAB.cols - 1) * sep) / CAB.cols, gy = (CAB.yd1 - CAB.yd0 - (CAB.rows - 1) * sep) / CAB.rows;
    CAB.gx = gx; CAB.gy = gy;
    for (var c = 1; c < CAB.cols; c++) box(sep, CAB.yd1 - CAB.yd0, CAB.d - 0.02, M.cab, CAB.x0 + side + c * (gx + sep) - sep / 2, (CAB.yd0 + CAB.yd1) / 2, CAB.z + CAB.d / 2, g);
    for (var rr = 0; rr <= CAB.rows; rr++) box(W - 2 * side, sep, CAB.d - 0.02, M.cab, cx, CAB.yd0 - sep / 2 + rr * (gy + sep), CAB.z + CAB.d / 2, g);
    // the open shelf above the drawers
    box(W - 2 * side, 0.04, CAB.d - 0.02, M.cab, cx, CAB.top - 0.02, CAB.z + CAB.d / 2, g);
    // the cupboard below: two doors with brass plates
    var dh = CAB.yd0 - 0.12 - sep - 0.04;
    [-1, 1].forEach(function (s) {
      var dw = (W - 2 * side) / 2 - 0.02, dx = cx + s * (dw / 2 + 0.01);
      box(dw, dh, 0.04, M.cab, dx, 0.12 + dh / 2 + 0.02, zf - 0.02, g);
      box(dw - 0.14, dh - 0.14, 0.012, M.dark, dx, 0.12 + dh / 2 + 0.02, zf + 0.002, g);
      box(0.05, 0.16, 0.012, M.brass, cx + s * 0.06, 0.12 + dh / 2 + 0.02, zf + 0.008, g);
      [0.26, dh - 0.12].forEach(function (hy) { box(0.08, 0.06, 0.01, M.brass, cx + s * (dw + 0.01 - 0.02), 0.12 + hy, zf + 0.006, g); });
    });
    box(0.16, 0.2, 0.014, M.brass, cx, 0.12 + dh / 2 + 0.02, zf + 0.012, g);
    // the drawers
    var trayD = CAB.d - 0.08;
    var ringG = geo(new THREE.TorusGeometry(0.03, 0.0055, 8, 24)), plateG = geo(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 20));
    var labelG0 = new THREE.PlaneGeometry(gx * 0.66, gx * 0.66 * LH / LW);
    var herbT = (function () { var cv = mkCanvas(256, 256), q = cv.getContext("2d"), r = rnd(3); q.fillStyle = "#3a2a16"; q.fillRect(0, 0, 256, 256); for (var i = 0; i < 1400; i++) { var hc = [[120, 84, 40], [70, 90, 40], [150, 110, 60], [90, 40, 20], [180, 150, 90]][Math.floor(r() * 5)]; q.fillStyle = "rgba(" + hc.join(",") + "," + (0.5 + r() * 0.5).toFixed(2) + ")"; q.save(); q.translate(r() * 256, r() * 256); q.rotate(r() * PI); q.fillRect(-4 - r() * 6, -1, 8 + r() * 10, 1.5 + r() * 2); q.restore(); } return texOf(cv, true); })();
    var herbM = std({ map: herbT, roughness: 0.95, emissive: 0xff9a40, emissiveMap: herbT, emissiveIntensity: 0 });
    for (var i = 0; i < CAB.rows * CAB.cols; i++) {
      var row = Math.floor(i / CAB.cols), col = i % CAB.cols;
      var x = CAB.x0 + side + col * (gx + sep) + gx / 2, y = CAB.yd1 - row * (gy + sep) - gy / 2;
      var dg = new THREE.Group(); dg.position.set(x, y, zf); g.add(dg);
      box(gx - 0.012, gy - 0.012, 0.03, M.cab, 0, 0, -0.015, dg);
      box(gx - 0.05, 0.02, trayD, M.cabIn, 0, -gy / 2 + 0.03, -trayD / 2 - 0.03, dg);
      [-1, 1].forEach(function (s) { box(0.018, gy - 0.06, trayD, M.cab, s * (gx / 2 - 0.035), 0, -trayD / 2 - 0.03, dg); });
      var hm = herbM.clone(); keep(hm);
      var herb = box(gx - 0.08, 0.05, trayD - 0.04, hm, 0, -gy / 2 + 0.065, -trayD / 2 - 0.03, dg); herb.castShadow = false;
      var lg = labelG0.clone(); keep(lg);
      var uv = lg.attributes.uv; for (var k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / 7, 1 - (row + 1 - uv.getY(k)) / 3);
      var lm = std({ map: labelT, roughness: 0.85, emissive: 0xffffff, emissiveMap: labelT, emissiveIntensity: 0 });
      var label = mesh(lg, lm, 0, gy * 0.12, 0.002, dg); label.castShadow = false;
      var pull = mesh(ringG, M.brass, 0, -gy * 0.3, 0.02, dg); pull.rotation.x = 0.25;
      mesh(plateG, M.brass, 0, -gy * 0.3 + 0.028, 0.004, dg).rotation.x = PI / 2;
      dg.userData = { i: i, out: 0, tgt: 0, glow: 0, glowT: 0, herb: hm, label: lm, x: x, y: y, z: zf };
      DRAWERS.push(dg);
    }
    // a carved plaque above: 對症下藥, "give the remedy that fits the illness"
    var pc = mkCanvas(1024, 256);
    var plaque = box(2.3, 0.56, 0.06, std({ map: texOf(pc, true), roughness: 0.5, metalness: 0.0 }), cx, 3.16, CAB.z + 0.06, g);
    function drawPlaque() {
      var q = pc.getContext("2d");
      q.fillStyle = "#3a0e08"; q.fillRect(0, 0, 1024, 256);
      var gr = q.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "rgba(255,200,160,.08)"); gr.addColorStop(1, "rgba(0,0,0,.3)"); q.fillStyle = gr; q.fillRect(0, 0, 1024, 256);
      q.strokeStyle = "#b48a46"; q.lineWidth = 8; q.strokeRect(14, 14, 996, 228); q.lineWidth = 2; q.strokeRect(30, 30, 964, 196);
      q.fillStyle = "#d8a84e"; q.textAlign = "center"; q.textBaseline = "middle"; q.font = '150px "Ma Shan Zheng", "Noto Serif CJK SC", serif';
      q.shadowColor = "rgba(0,0,0,.6)"; q.shadowBlur = 6; q.shadowOffsetY = 3;
      "對症下藥".split("").forEach(function (ch, k) { q.fillText(ch, 512 + (k - 1.5) * 220, 134); });
      plaque.material.map.needsUpdate = true;
    }
    CAB.drawPlaque = drawPlaque;
    // jars and a scale on the cabinet top
    var porcT2 = texOf(porcelainCanvas(31), true), jm = std({ map: porcT2, roughness: 0.25 });
    [[CAB.x0 + 0.4, 0.95], [CAB.x0 + 0.9, 0.75], [CAB.x1 - 0.5, 1.05], [CAB.x1 - 1.0, 0.7]].forEach(function (j, k) {
      var s = j[1];
      lathe([[0, 0], [0.1 * s, 0], [0.16 * s, 0.08 * s], [0.18 * s, 0.22 * s], [0.14 * s, 0.34 * s], [0.08 * s, 0.38 * s], [0.09 * s, 0.42 * s], [0, 0.42 * s]], 32, jm, j[0], CAB.top + 0.12, CAB.z + CAB.d / 2, g).rotation.y = k * 1.7;
    });
  })();

  /* ---- the desk and what is on it ---- */
  var DESK = { x: 0.55, z: -1.5, w: 2.5, d: 1.05, h: 0.8 };
  var deskTop = DESK.h;
  (function () {
    var g = new THREE.Group(); g.position.set(DESK.x, 0, DESK.z); room.add(g);
    box(DESK.w, 0.07, DESK.d, M.cab, 0, DESK.h - 0.035, 0, g);
    box(DESK.w - 0.1, 0.12, DESK.d - 0.1, M.dark, 0, DESK.h - 0.13, 0, g);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
      var lx = s[0] * (DESK.w / 2 - 0.1), lz = s[1] * (DESK.d / 2 - 0.08);
      box(0.08, DESK.h - 0.07, 0.08, M.cab, lx, (DESK.h - 0.07) / 2, lz, g);
      var f = box(0.11, 0.05, 0.11, M.cab, lx + s[0] * 0.02, 0.025, lz + s[1] * 0.02, g);
    });
    box(DESK.w - 0.2, 0.05, 0.04, M.cab, 0, 0.12, DESK.d / 2 - 0.08, g);
    // the curled apron at the front
    var s = new THREE.Shape(); s.moveTo(-DESK.w / 2 + 0.14, 0); s.lineTo(DESK.w / 2 - 0.14, 0); s.lineTo(DESK.w / 2 - 0.14, -0.1);
    s.bezierCurveTo(DESK.w / 2 - 0.22, -0.1, DESK.w / 2 - 0.3, -0.06, DESK.w / 2 - 0.42, -0.06); s.lineTo(-DESK.w / 2 + 0.42, -0.06);
    s.bezierCurveTo(-DESK.w / 2 + 0.3, -0.06, -DESK.w / 2 + 0.22, -0.1, -DESK.w / 2 + 0.14, -0.1); s.lineTo(-DESK.w / 2 + 0.14, 0);
    mesh(geo(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false })), M.cab, 0, DESK.h - 0.19, DESK.d / 2 - 0.06, g);
  })();
  // a rug under it
  var rug = mesh(geo(new THREE.PlaneGeometry(3.6, 2.3)), M.rug, DESK.x, 0.006, DESK.z + 0.2, room); rug.rotation.x = -PI / 2; rug.castShadow = false;

  // candles: a brass dish with three, and one more by the book
  var FLAMES = [], flameMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: "attribute float aPh; varying vec2 vUv; varying float vPh; void main(){ vUv = uv; vPh = aPh; vec3 c = (modelMatrix*vec4(0.,0.,0.,1.)).xyz; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 u = vec3(0.,1.,0.);\n" +
      " vec3 w = c + r*position.x*0.05 + u*position.y*0.11; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }",
    fragmentShader: "uniform float uTime; varying vec2 vUv; varying float vPh; void main(){ vec2 p = vUv - vec2(.5,.22); float t = uTime*9. + vPh*7.;\n" +
      " p.x += sin(p.y*7. + t)*.035*p.y*2. + sin(t*.7)*.02*p.y; float w = mix(.2,.02, clamp(p.y/.7,0.,1.)); float d = length(vec2(p.x/w*0.5, (p.y < 0. ? p.y*4. : p.y*1.15)));\n" +
      " float f = smoothstep(1.,.25,d); float core = smoothstep(.55,.05,d); vec3 c = mix(vec3(1.,.35,.06), vec3(1.,.86,.55), core)*(3.5 + 1.5*core); c = mix(c, vec3(.25,.4,1.)*2., smoothstep(-.02,-.12,p.y)*.6);\n" +
      " gl_FragColor = vec4(c*f, f); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  var flameG = geo(new THREE.PlaneGeometry(1, 1, 1, 1)); flameG.translate(0, 0.5, 0);
  function candle(x, y, z, h, parent, ph) {
    var c = cyl(0.022, 0.025, h, 16, M.wax, x, y + h / 2, z, parent);
    mesh(geo(new THREE.CylinderGeometry(0.003, 0.003, 0.02, 4)), M.iron, x, y + h + 0.008, z, parent, true);
    var fg = flameG.clone(); keep(fg); var a = new Float32Array(4).fill(ph); fg.setAttribute("aPh", new THREE.BufferAttribute(a, 1));
    var f = new THREE.Mesh(fg, flameMat); f.position.set(x, y + h + 0.004, z); f.frustumCulled = false; f.renderOrder = 3; (parent || room).add(f); FLAMES.push(f);
    return c;
  }
  var dish = lathe([[0, 0], [0.13, 0], [0.16, 0.02], [0.165, 0.03], [0.15, 0.025], [0, 0.02]], 32, M.brass, DESK.x + 0.95, deskTop, DESK.z - 0.05);
  candle(DESK.x + 0.92, deskTop + 0.02, DESK.z - 0.08, 0.26, room, 0.1);
  candle(DESK.x + 1.0, deskTop + 0.02, DESK.z, 0.17, room, 0.6);
  candle(DESK.x + 0.99, deskTop + 0.02, DESK.z - 0.13, 0.11, room, 0.33);
  candle(DESK.x - 0.95, deskTop, DESK.z - 0.25, 0.14, room, 0.85);
  // a tall brass candle stand at the right of the cabinet, so the far drawers read
  var STAND = { x: CAB.x1 + 0.22, z: CAB.z + CAB.d + 0.95 };
  (function () {
    var g = new THREE.Group(); g.position.set(STAND.x, 0, STAND.z); room.add(g);
    lathe([[0, 0], [0.17, 0], [0.17, 0.02], [0.12, 0.05], [0.05, 0.09], [0.03, 0.13], [0, 0.13]], 28, M.brass, 0, 0, 0, g);
    cyl(0.016, 0.02, 1.42, 12, M.brass, 0, 0.13 + 0.71, 0, g);
    mesh(geo(new THREE.SphereGeometry(0.04, 16, 12)), M.brass, 0, 0.72, 0, g);
    mesh(geo(new THREE.SphereGeometry(0.03, 16, 12)), M.brass, 0, 1.18, 0, g);
    lathe([[0, 0], [0.025, 0], [0.11, 0.03], [0.125, 0.05], [0.115, 0.05], [0.02, 0.025], [0, 0.025]], 28, M.brass, 0, 1.53, 0, g);
    candle(0, 1.56, 0, 0.2, g, 0.71);
  })();
  var standLight = new THREE.PointLight(0xff9c4a, 2.0, 0, 2); standLight.position.set(STAND.x, 1.86, STAND.z); room.add(standLight);
  var candleLight = new THREE.PointLight(0xff9a48, 2.4, 0, 2); candleLight.position.set(DESK.x + 0.95, deskTop + 0.36, DESK.z - 0.05); room.add(candleLight);
  var candleLight2 = new THREE.PointLight(0xff8a3a, 0.9, 0, 2); candleLight2.position.set(DESK.x - 0.95, deskTop + 0.24, DESK.z - 0.25); room.add(candleLight2);

  // the open book
  (function () {
    var bc = mkCanvas(1024, 512), q = bc.getContext("2d"); q.drawImage(paperCanvas(1024, 512, 13, "#d8c59a"), 0, 0);
    var r = rnd(8); q.strokeStyle = "rgba(40,24,14,.55)";
    for (var pg = 0; pg < 2; pg++) {
      var x0 = pg * 512 + 64; for (var col = 0; col < 7; col++) { var cx = x0 + 380 - col * 54; for (var y = 70; y < 440; y += 22) { if (r() < 0.12) { y += 22; continue; } q.lineWidth = 3 + r() * 3; q.beginPath(); q.moveTo(cx - 10 + r() * 6, y); q.lineTo(cx + 8 + r() * 6, y + 6 + r() * 6); q.stroke(); } }
    }
    q.strokeStyle = "rgba(140,30,14,.8)"; q.lineWidth = 6; q.strokeRect(590, 380, 70, 70);
    q.fillStyle = "rgba(0,0,0,.25)"; q.fillRect(508, 0, 8, 512);
    var bm = std({ map: texOf(bc, true), roughness: 0.92 });
    var pgG = geo(new THREE.PlaneGeometry(0.62, 0.42, 24, 1)); var p = pgG.attributes.position;
    for (var i = 0; i < p.count; i++) { var x = p.getX(i); p.setZ(i, 0.035 * Math.sin(Math.min(1, Math.abs(x) / 0.31) * PI * 0.5 + 0.0) * (1 - Math.abs(x) / 0.62) * 1.2 + 0.006); }
    pgG.computeVertexNormals();
    var book = mesh(pgG, bm, DESK.x - 0.28, deskTop + 0.03, DESK.z + 0.18); book.rotation.x = -PI / 2; book.rotation.z = 0.12;
    box(0.66, 0.025, 0.45, std({ color: 0x3a1008, roughness: 0.6 }), DESK.x - 0.28, deskTop + 0.012, DESK.z + 0.18).rotation.y = 0.12;
  })();
  // the case: a sheet in front of the doctor that shows the pasted error, with a seal stamped on it
  var caseC = mkCanvas(768, 1024), caseT = texOf(caseC, true), caseBase = paperCanvas(768, 1024, 29, "#dccaa4");
  var caseSheet = mesh(geo(new THREE.PlaneGeometry(0.36, 0.48)), std({ map: caseT, roughness: 0.9 }), DESK.x + 0.38, deskTop + 0.004, DESK.z - 0.12);
  caseSheet.rotation.x = -PI / 2; caseSheet.rotation.z = -0.22; caseSheet.castShadow = false;
  // a scroll of the four examinations on the near corner of the desk; the doctor unrolls it when he has a moment
  var SCR = (function () {
    var c = mkCanvas(512, 640), q = c.getContext("2d"); q.drawImage(paperCanvas(512, 640, 41, "#e2d2ac"), 0, 0);
    q.strokeStyle = "rgba(120,30,14,.55)"; q.lineWidth = 4; q.strokeRect(22, 22, 468, 596); q.lineWidth = 1.5; q.strokeRect(32, 32, 448, 576);
    var cjk = '"Noto Serif CJK SC","Noto Serif CJK TC","Source Han Serif SC","Songti SC","STSong",serif';
    q.fillStyle = "#24160e"; q.textAlign = "center"; q.textBaseline = "middle"; q.font = "900 62px " + cjk;
    var title = "望聞問切"; for (var i = 0; i < 4; i++) q.fillText(title[i], 438, 96 + i * 76);
    q.font = "600 30px " + cjk; q.fillStyle = "#3a2618";
    var body = "望其色聞其聲問其由切其脈四診合參方知病在何處寒熱虛實表裏陰陽辨之於微察之於細醫者意也", k = 0;
    for (var col = 0; col < 9 && k < body.length; col++) for (var y = 70; y < 590 && k < body.length; y += 38) { if (col === 0 && y > 360) break; q.fillText(body[k++], 372 - col * 40, y); }
    q.fillStyle = "rgba(170,34,16,.85)"; q.fillRect(52, 530, 56, 56); q.fillStyle = "#efd9b4"; q.font = "700 40px " + cjk; q.fillText("醫", 80, 559);
    var g = new THREE.Group(); g.position.set(DESK.x - 0.02, deskTop + 0.004, DESK.z - 0.08); g.rotation.y = -0.06; room.add(g);
    var pg = geo(new THREE.PlaneGeometry(1, 1)); pg.rotateX(-PI / 2); pg.rotateY(PI);   // canvas top toward +z, readable from the doctor's side
    var paper = mesh(pg, std({ map: texOf(c, true), roughness: 0.9 }), 0, 0.006, 0, g); paper.castShadow = false;
    var pos = pg.attributes.position, uv = pg.attributes.uv, W = 0.26, L = 0.36;
    var rodM = std({ color: 0x3a1a0c, roughness: 0.5 });
    function rod(z) { var r = new THREE.Group(); r.position.set(0, 0.014, z); g.add(r); var c2 = cyl(0.013, 0.013, W + 0.03, 12, rodM, 0, 0, 0, r); c2.rotation.z = PI / 2; [-1, 1].forEach(function (sd) { var e = cyl(0.017, 0.017, 0.022, 12, M.brass, sd * (W / 2 + 0.026), 0, 0, r); e.rotation.z = PI / 2; }); return r; }
    var top = rod(0), bot = rod(0), roll = cyl(0.02, 0.02, W, 14, M.paper, 0, 0.02, 0, g); roll.rotation.z = PI / 2;
    var NEAR = [], UX = []; for (var ni = 0; ni < pos.count; ni++) { NEAR.push(uv.getY(ni) < 0.5); UX.push(uv.getX(ni)); }
    function set(o) {
      var len = Math.max(0.004, L * o);
      for (var i = 0; i < pos.count; i++) { var near = NEAR[i]; pos.setXYZ(i, (UX[i] - 0.5) * -W, 0, near ? -len : 0); if (near) uv.setY(i, 1 - Math.max(0.01, o)); }
      pos.needsUpdate = true; uv.needsUpdate = true; pg.computeBoundingSphere();
      bot.position.z = -len; roll.position.z = -len - 0.006; roll.scale.set(1, 1.0 + (1 - o) * 0.6, 1.0 + (1 - o) * 0.6);
    }
    set(0.02);
    return { set: set, open: 0.02, x: g.position.x, z: g.position.z - 0.2 };
  })();
  function drawCase(text, seal) {
    var q = caseC.getContext("2d"); q.drawImage(caseBase, 0, 0);
    q.fillStyle = "#5a1a0e"; q.font = '600 30px "EB Garamond", Georgia, serif'; q.textAlign = "left"; q.fillText("THE CASE", 56, 92);
    q.fillStyle = "rgba(90,26,14,.7)"; q.fillRect(56, 108, 656, 2);
    q.fillStyle = "#2a1a10"; q.font = '22px "JetBrains Mono", ui-monospace, monospace';
    var words = String(text || "").replace(/\s+/g, " ").trim().split(" "), line = "", y = 160, lines = 0;
    for (var i = 0; i < words.length && lines < 22; i++) { var t = line ? line + " " + words[i] : words[i]; if (q.measureText(t).width > 650 && line) { q.fillText(line, 56, y); y += 34; lines++; line = words[i]; } else line = t; while (q.measureText(line).width > 650) { var cut = line.slice(0, 40); q.fillText(cut, 56, y); y += 34; lines++; line = line.slice(40); } }
    if (line && lines < 22) q.fillText(line, 56, y);
    if (seal) {
      q.save(); q.translate(560, 880); q.rotate(-0.08); q.fillStyle = "rgba(170,28,14,.88)"; q.fillRect(-90, -90, 180, 180);
      q.fillStyle = "#e9d6b0"; q.fillRect(-78, -78, 156, 156); q.fillStyle = "rgba(170,28,14,.92)"; q.fillRect(-70, -70, 140, 140);
      q.fillStyle = "#e9d6b0"; q.textAlign = "center"; q.textBaseline = "middle"; q.font = '112px "Ma Shan Zheng", "Noto Serif CJK SC", serif'; q.fillText(seal, 0, 6); q.restore();
    }
    caseT.needsUpdate = true;
  }
  drawCase("Paste an error and Doctor reads it here.", "");
  // mortar and pestle, a balance, small bottles, a magnifier
  lathe([[0, 0], [0.08, 0], [0.1, 0.03], [0.11, 0.09], [0.1, 0.1], [0.085, 0.09], [0.07, 0.03], [0, 0.025]], 28, M.stone, DESK.x - 0.85, deskTop, DESK.z + 0.25);
  var pestle = cyl(0.012, 0.02, 0.2, 12, M.stone, DESK.x - 0.82, deskTop + 0.14, DESK.z + 0.25); pestle.rotation.z = -0.5;
  (function () {
    var bx = DESK.x + 0.55, bz = DESK.z - 0.38, g = new THREE.Group(); g.position.set(bx, deskTop, bz); room.add(g);
    lathe([[0, 0], [0.07, 0], [0.07, 0.015], [0.02, 0.03], [0, 0.03]], 24, M.brass, 0, 0, 0, g);
    cyl(0.007, 0.009, 0.34, 10, M.brass, 0, 0.2, 0, g);
    var beam = box(0.36, 0.008, 0.008, M.brass, 0, 0.36, 0, g); beam.rotation.z = 0.06;
    [-1, 1].forEach(function (s) { var py = 0.36 + s * -0.06 * 0.18 - 0.14; lathe([[0, 0], [0.055, 0.0], [0.06, 0.012], [0, 0.004]], 20, M.brass, s * 0.17, py, 0, g); [0, 2.1, 4.2].forEach(function (a) { var st = cyl(0.0015, 0.0015, 0.14, 3, M.brass, s * 0.17 + Math.cos(a) * 0.025, py + 0.07, Math.sin(a) * 0.025, g); }); });
  })();
  [[DESK.x - 0.55, DESK.z - 0.3, 0x2a4a3a, 1.0], [DESK.x - 0.45, DESK.z - 0.36, 0x5a2a14, 0.8], [DESK.x + 0.7, DESK.z + 0.3, 0x24305a, 0.7]].forEach(function (b) {
    lathe([[0, 0], [0.045, 0], [0.05, 0.01], [0.05, 0.1], [0.025, 0.14], [0.014, 0.16], [0.014, 0.2], [0.018, 0.21], [0, 0.21]].map(function (p) { return [p[0] * b[3], p[1] * b[3]]; }), 20, phys({ color: b[2], roughness: 0.06, transparent: true, opacity: 0.78, clearcoat: 1, emissive: b[2], emissiveIntensity: 0.25 }), b[0], deskTop, b[1]);
  });
  (function () {
    var g = new THREE.Group(); g.position.set(DESK.x - 0.2, deskTop + 0.05, DESK.z + 0.3); g.rotation.set(-PI / 2 + 0.02, 0, 0.7); room.add(g);
    mesh(geo(new THREE.TorusGeometry(0.06, 0.008, 10, 40)), M.brass, 0, 0, 0, g);
    var gl = mesh(geo(new THREE.CircleGeometry(0.06, 32)), phys({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.2, clearcoat: 1 }), 0, 0, 0, g, true);
    cyl(0.009, 0.011, 0.14, 10, M.dark, 0, -0.13, 0, g);
  })();
  // the patient: a model junk on a stand
  (function () {
    var g = new THREE.Group(); g.position.set(DESK.x - 0.72, deskTop + 0.06, DESK.z - 0.12); g.rotation.y = 0.5; g.scale.setScalar(0.9); room.add(g);
    box(0.36, 0.02, 0.1, M.dark, 0, -0.04, 0, g); [-0.1, 0.1].forEach(function (x) { box(0.015, 0.05, 0.06, M.dark, x, -0.015, 0, g); });
    var s = new THREE.Shape(); s.moveTo(-0.24, 0.07); s.quadraticCurveTo(-0.2, -0.01, -0.06, -0.02); s.lineTo(0.12, -0.02); s.quadraticCurveTo(0.22, -0.01, 0.27, 0.1); s.lineTo(0.2, 0.06); s.lineTo(-0.16, 0.05); s.lineTo(-0.24, 0.07);
    var hull = mesh(geo(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 })), std({ color: 0x4a2a16, roughness: 0.6, map: darkT }), 0, 0, -0.04, g);
    var sailC = mkCanvas(128, 256), sq = sailC.getContext("2d"); sq.fillStyle = "#8a2a12"; sq.fillRect(0, 0, 128, 256); sq.strokeStyle = "rgba(20,8,4,.8)"; sq.lineWidth = 3; for (var y = 18; y < 256; y += 30) { sq.beginPath(); sq.moveTo(0, y); sq.lineTo(128, y - 8); sq.stroke(); }
    var sailM = std({ map: texOf(sailC, true), roughness: 0.8, side: THREE.DoubleSide });
    [[-0.13, 0.2, 0.11], [0.02, 0.27, 0.15], [0.16, 0.18, 0.1]].forEach(function (m) {
      cyl(0.004, 0.005, m[1] + 0.04, 6, M.dark, m[0], 0.06 + (m[1] + 0.04) / 2, 0, g);
      var sp = mesh(geo(new THREE.PlaneGeometry(m[2], m[1] * 0.8)), sailM, m[0] - m[2] * 0.35, 0.09 + m[1] * 0.45, 0.004, g); sp.rotation.y = 0.15;
    });
  })();

  /* ---- a red paper lantern hanging at the left, and dried herbs from the beam ---- */
  var paperLantern = new THREE.Group(); paperLantern.position.set(-3.1, 3.6, -1.6); room.add(paperLantern);
  (function () {
    var lm = std({ color: 0x8a1a0c, emissive: 0xff3a14, emissiveIntensity: 1.6, roughness: 0.8, transparent: true, opacity: 0.96 });
    var l = lathe([[0, -0.3], [0.16, -0.28], [0.26, -0.15], [0.29, 0], [0.26, 0.15], [0.16, 0.28], [0, 0.3]], 28, lm, 0, 0, 0, paperLantern); l.castShadow = false;
    cyl(0.12, 0.12, 0.05, 20, M.gold, 0, 0.31, 0, paperLantern); cyl(0.12, 0.12, 0.05, 20, M.gold, 0, -0.31, 0, paperLantern);
    cyl(0.004, 0.004, RM.h - 3.6 - 0.33, 4, M.iron, 0, 0.33 + (RM.h - 3.6 - 0.33) / 2, 0, paperLantern);
    for (var t = 0; t < 7; t++) cyl(0.004, 0.004, 0.22, 3, std({ color: 0xb8301a, roughness: 0.9 }), (t - 3) * 0.012, -0.45, 0, paperLantern);
  })();
  var redLight = new THREE.PointLight(0xff4a20, 1.6, 0, 2); redLight.position.copy(paperLantern.position); room.add(redLight);
  (function () {
    var r = rnd(61), hm = std({ color: 0x5a4a2a, roughness: 1 }), stalk = geo(new THREE.ConeGeometry(0.07, 0.38, 7, 1, true));
    for (var i = 0; i < 9; i++) { var x = -5.2 + i * 0.42 + r() * 0.1, len = 0.4 + r() * 0.3; cyl(0.003, 0.003, len, 3, M.iron, x, RM.h - 0.75 - len / 2, RM.z0 + 0.95, room); var b = mesh(stalk, hm, x, RM.h - 0.75 - len - 0.16, RM.z0 + 0.95); b.rotation.set(PI + (r() - 0.5) * 0.2, r() * 6, (r() - 0.5) * 0.2); }
  })();

  /* ================= the doctor ================= */
  var DOC = new THREE.Group(); DOC.position.set(0.85, 0, -2.66); room.add(DOC);
  // Cloth and leather, drawn once into canvases: a height field gives the normal map, and the same strokes,
  // shaded, give the colour, so the weave in the light matches the weave in the colour.
  function clothSet(seed, W, H, kind) {
    var r = rnd(seed), ph = [r() * 6, r() * 6, r() * 6, r() * 6];
    var hc = mkCanvas(W, H), hg = hc.getContext("2d", { willReadFrequently: true }), him = hg.createImageData(W, H), hd = him.data;
    var cc = mkCanvas(W, H), cg = cc.getContext("2d"), cim = cg.createImageData(W, H), cd = cim.data;
    var base = kind === "coat" ? [40, 33, 28] : kind === "cape" ? [44, 38, 35] : [34, 24, 19];
    // a few soft blotches so large areas are not one flat colour
    var blot = []; for (var b = 0; b < 26; b++) blot.push([r() * W, r() * H, 20 + r() * 70, (r() - 0.5) * 0.5]);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var u = x / W * PI * 2, v = y / H, h = 0.5, tone = 0;
      if (kind === "coat") {
        // long vertical folds that fade toward the shoulders, plus a 2/1 twill running on the diagonal
        var fold = 0.24 * Math.sin(u * 9 + ph[0]) + 0.15 * Math.sin(u * 17 + ph[1] + v * 2) + 0.08 * Math.sin(u * 31 + ph[2]);
        var tw = ((x + y * 2) % 4) < 2 ? 0.014 : -0.014, warp = (y % 2 === 0) ? -0.008 : 0;
        h = 0.5 + fold * (0.45 + 0.55 * (1 - v)) + tw + warp; tone = fold * 0.3 + tw * 1.5;
      } else if (kind === "cape") {
        // felted wool: short fibres in every direction, no regular weave
        var f1 = Math.sin(x * 0.9 + Math.sin(y * 0.33 + ph[0]) * 3), f2 = Math.sin(y * 1.1 + Math.sin(x * 0.27 + ph[1]) * 3);
        h = 0.5 + 0.08 * f1 * f2 + 0.06 * (r() - 0.5); tone = 0.12 * f1 * f2 + 0.08 * (r() - 0.5);
      } else {
        // leather: pebbled grain from a few octaves of rounded cells
        var cx = Math.sin(x * 0.55 + ph[0]) * Math.sin(y * 0.61 + ph[1]), cy = Math.sin(x * 1.3 + y * 0.4 + ph[2]) * Math.sin(y * 1.2 - x * 0.35 + ph[3]);
        h = 0.5 + 0.12 * Math.abs(cx) + 0.06 * Math.abs(cy); tone = 0.14 * Math.abs(cx) - 0.05;
      }
      for (var k = 0; k < blot.length; k++) { var B = blot[k], dx = x - B[0], dy = y - B[1], d2 = dx * dx + dy * dy, R2 = B[2] * B[2]; if (d2 < R2) tone += B[3] * (1 - d2 / R2) * 0.6; }
      var i = (y * W + x) * 4, hv = Math.max(0, Math.min(255, h * 255));
      hd[i] = hd[i + 1] = hd[i + 2] = hv; hd[i + 3] = 255;
      var m = 1 + tone; cd[i] = Math.max(0, Math.min(255, base[0] * m)); cd[i + 1] = Math.max(0, Math.min(255, base[1] * m)); cd[i + 2] = Math.max(0, Math.min(255, base[2] * m)); cd[i + 3] = 255;
    }
    hg.putImageData(him, 0, 0); cg.putImageData(cim, 0, 0);
    return { map: texOf(cc, true), nrm: normalFrom(hc, kind === "coat" ? 3.0 : kind === "cape" ? 2.6 : 3.2) };
  }
  var CL_COAT = clothSet(12, 1024, 512, "coat"), CL_CAPE = clothSet(31, 512, 256, "cape"), CL_LEATHER = clothSet(57, 256, 256, "leather");
  // The coat and cape move like cloth: the hem sways with breath and swings when he walks, the shoulders stay put.
  var CLOTH = { uT: { value: 0 }, uWk: { value: 0 }, uSw: { value: 0 } };
  function cloth(mat, top, amp) {
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uT = CLOTH.uT; sh.uniforms.uWk = CLOTH.uWk; sh.uniforms.uSw = CLOTH.uSw;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT, uWk, uSw;").replace("#include <begin_vertex>", [
        "#include <begin_vertex>",
        "float clH = clamp((" + top.toFixed(3) + " - position.y) / " + top.toFixed(3) + ", 0.0, 1.0); clH *= clH;",
        "float clA = atan(position.z, position.x);",
        "float clW = sin(uT * 1.3 + clA * 3.0 + position.y * 4.0) * 0.6 + sin(uT * 0.7 - clA * 2.0) * 0.4;",
        "transformed.xz += normalize(position.xz + 1e-4) * clW * " + amp.toFixed(4) + " * clH;",
        "transformed.z -= uWk * uSw * clH * " + (amp * 4).toFixed(4) + ";",
        "transformed.x += uWk * cos(uT * 5.0) * clH * " + (amp * 1.5).toFixed(4) + ";",
      ].join("\n"));
    };
    mat.customProgramCacheKey = function () { return "cloth" + top + amp; };
    return mat;
  }
  var DM = {
    coat: cloth(phys({ map: CL_COAT.map, roughness: 0.74, normalMap: CL_COAT.nrm, normalScale: new THREE.Vector2(0.85, 0.85), sheen: 0.35, sheenColor: new THREE.Color(0x3a2c24), sheenRoughness: 0.8, clearcoat: 0.08, clearcoatRoughness: 0.7 }), 1.5, 0.012),
    cape: cloth(phys({ map: CL_CAPE.map, roughness: 0.92, normalMap: CL_CAPE.nrm, normalScale: new THREE.Vector2(0.6, 0.6), sheen: 0.55, sheenColor: new THREE.Color(0x6a3426), sheenRoughness: 0.9 }), 1.62, 0.006),
    sleeve: phys({ map: CL_COAT.map, roughness: 0.76, normalMap: CL_COAT.nrm, normalScale: new THREE.Vector2(0.6, 0.6), sheen: 0.3, sheenColor: new THREE.Color(0x3a2c24), sheenRoughness: 0.8 }),
    hood: phys({ map: CL_LEATHER.map, roughness: 0.6, normalMap: CL_LEATHER.nrm, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.2, clearcoatRoughness: 0.55 }),
    beak: std({ color: 0xa07a44, metalness: 0.86, roughness: 0.3 }),
    seam: std({ color: 0x3a2614, metalness: 0.5, roughness: 0.5 }),
    lens: phys({ color: 0x070403, roughness: 0.03, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x6a1a06, emissiveIntensity: 1.0 }),
    hat: std({ color: 0x0f0c0b, roughness: 0.8 }),
    band: std({ color: 0x5a180d, roughness: 0.75 }),
    glove: phys({ map: CL_LEATHER.map, color: 0x9a8a80, roughness: 0.5, normalMap: CL_LEATHER.nrm, normalScale: new THREE.Vector2(0.35, 0.35), clearcoat: 0.3, clearcoatRoughness: 0.5 }),
    belt: phys({ map: CL_LEATHER.map, color: 0xb09070, roughness: 0.5, normalMap: CL_LEATHER.nrm, normalScale: new THREE.Vector2(0.4, 0.4), clearcoat: 0.25, clearcoatRoughness: 0.45 }),
    cane: std({ color: 0x26160c, roughness: 0.45, map: darkT }),
  };
  CL_COAT.map.wrapS = CL_COAT.nrm.wrapS = THREE.RepeatWrapping;
  var body = new THREE.Group(); DOC.add(body);
  // the long waxed coat, flared to the floor
  var coat = lathe([[0, 0.02], [0.41, 0.02], [0.38, 0.22], [0.31, 0.58], [0.255, 0.9], [0.215, 1.06], [0.21, 1.18], [0.222, 1.32], [0.214, 1.42], [0.165, 1.5], [0.075, 1.555], [0, 1.565]], 48, DM.coat, 0, 0, 0, body);
  coat.scale.z = 0.68;
  var belt = mesh(geo(new THREE.TorusGeometry(0.214, 0.022, 10, 48)), DM.belt, 0, 1.06, 0, body); belt.rotation.x = PI / 2; belt.scale.y = 0.68;
  box(0.055, 0.05, 0.012, M.brass, 0, 1.06, 0.214 * 0.68 + 0.016, body);
  var pouch = box(0.1, 0.12, 0.05, DM.belt, -0.17, 0.98, 0.1, body); pouch.rotation.y = -0.6;
  for (var bi = 0; bi < 5; bi++) { var by = 1.36 - bi * 0.07; mesh(geo(new THREE.SphereGeometry(0.009, 10, 8)), M.brass, 0.0, by, 0.222 * 0.68 + 0.006, body); }
  box(0.01, 0.98, 0.008, std({ color: 0x070505, roughness: 0.6 }), 0, 0.52, 0.0, body).position.z = 0.31 * 0.68 * 0.98;
  // the half cloak: charcoal wool thrown over the shoulders, open down the front, short over the chest and falling
  // to the small of the back, with soft folds that deepen toward the hem and a standing collar at the neck
  var cape = (function () {
    var NA = 72, NT = 18, G0 = 0.46, pos = [], uv = [], idx = [];
    for (var j = 0; j <= NT; j++) for (var i = 0; i <= NA; i++) {
      var th = G0 + (PI * 2 - 2 * G0) * (i / NA), t = j / NT, back = (1 - Math.cos(th)) / 2;
      var hem = 1.33 - 0.36 * Math.pow(back, 1.3), y = 1.6 + (hem - 1.6) * t;
      var r = 0.105 + 0.205 * Math.sin(Math.min(1, t * 1.7) * PI / 2) + 0.045 * t + 0.016 * Math.pow(t, 1.4) * Math.sin(th * 11 + 0.6) + 0.008 * Math.pow(t, 2) * Math.sin(th * 23);
      pos.push(Math.sin(th) * r, y, Math.cos(th) * r * 0.8); uv.push(i / NA, 1 - t);
    }
    for (j = 0; j < NT; j++) for (i = 0; i < NA; i++) { var A = j * (NA + 1) + i, B = A + 1, C = A + NA + 1, D = C + 1; idx.push(A, C, B, B, C, D); }
    var g = geo(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    DM.cape.side = THREE.DoubleSide;
    return mesh(g, DM.cape, 0, 0, 0, body);
  })();
  var collar = mesh(geo(new THREE.CylinderGeometry(0.108, 0.112, 0.07, 40, 1, true, 0.5, PI * 2 - 1.0)), DM.cape, 0, 1.63, 0, body); collar.scale.z = 0.82;
  // a clasp of dark iron at the collar's two ends, on a short chain across the throat
  [-1, 1].forEach(function (sd) { mesh(geo(new THREE.SphereGeometry(0.011, 10, 8)), M.brass, Math.sin(sd * 0.5) * 0.11, 1.6, Math.cos(0.5) * 0.11 * 0.82 + 0.004, body); });
  var capeHem = null;
  // head: a leather hood, a bronze mask with round lenses and the long beak, a wide hat
  var head = new THREE.Group(); head.position.set(0, 1.575, 0.015); head.rotation.order = "YXZ"; body.add(head);
  var hood = mesh(geo(new THREE.SphereGeometry(0.142, 36, 26, PI * 0.66, PI * 1.68, 0, PI * 0.86)), DM.hood, 0, 0.11, -0.012, head); hood.scale.set(1, 1.16, 1.06);
  var hoodNeck = mesh(geo(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 28, 1, true)), DM.hood, 0, 0.02, -0.01, head);
  var face = mesh(geo(new THREE.SphereGeometry(0.114, 32, 24, PI * 0.5 - 1.05, 2.1, PI * 0.2, PI * 0.62)), DM.beak, 0, 0.11, 0.004, head); face.scale.set(0.94, 1.08, 1);
  (function () {
    var pts = []; for (var i = 0; i <= 16; i++) { var t = i / 16; pts.push(new THREE.Vector2(0.066 * Math.pow(1 - t, 1.05) + 0.0025, t * 0.4)); }
    var g = geo(new THREE.LatheGeometry(pts, 30)), p = g.attributes.position;
    for (var k = 0; k < p.count; k++) { var y = p.getY(k), x = p.getX(k), z = p.getZ(k); p.setXYZ(k, x * 0.9, z * 1.0, y); }
    for (k = 0; k < p.count; k++) { var zz = p.getZ(k); p.setY(k, p.getY(k) - 0.62 * zz * zz * zz * 2.2); }
    g.computeVertexNormals();
    mesh(g, DM.beak, 0, 0.072, 0.085, head);
    [0.05, 0.15, 0.25].forEach(function (z) { var t = z / 0.4, rr = 0.066 * Math.pow(1 - t, 1.05) + 0.004; var sm = mesh(geo(new THREE.TorusGeometry(rr, 0.0042, 6, 30)), DM.seam, 0, 0.072 - 0.62 * z * z * z * 2.2, 0.085 + z, head); sm.scale.x = 0.9; });
    [-1, 1].forEach(function (s) { mesh(geo(new THREE.SphereGeometry(0.0045, 6, 4)), M.brass, s * 0.026, 0.09, 0.13, head); });
  })();
  [-1, 1].forEach(function (s) {
    var lg = new THREE.Group(); lg.position.set(s * 0.047, 0.142, 0.1); lg.rotation.set(-0.05, s * 0.38, 0); head.add(lg);
    var tubeG = geo(new THREE.CylinderGeometry(0.031, 0.034, 0.03, 24, 1, true)); tubeG.rotateX(PI / 2);
    mesh(tubeG, DM.seam, 0, 0, 0.01, lg);
    var rim = mesh(geo(new THREE.TorusGeometry(0.031, 0.0065, 10, 28)), M.brass, 0, 0, 0.025, lg);
    mesh(geo(new THREE.CircleGeometry(0.03, 24)), DM.lens, 0, 0, 0.022, lg);
  });
  var HAT = { g: null, pick: null };
  (function () {
    var hat = new THREE.Group(); hat.position.set(0, 0.262, 0.0); hat.rotation.x = 0.1; head.add(hat); HAT.g = hat;
    var hp = new THREE.Mesh(geo(new THREE.SphereGeometry(0.3, 12, 8)), keep(new THREE.MeshBasicMaterial({ visible: false }))); hp.position.y = 0.06; hp.scale.y = 0.55; hat.add(hp); HAT.pick = hp;
    var bp = [], n = 18; for (var i = 0; i <= n; i++) { var r = 0.1 + i / n * 0.27; bp.push(new THREE.Vector2(r, -0.04 * Math.pow(i / n, 2.4))); }
    for (i = n; i >= 0; i--) { var r2 = 0.1 + i / n * 0.27; bp.push(new THREE.Vector2(r2 - 0.002, -0.04 * Math.pow(i / n, 2.4) + 0.011)); }
    var bm = DM.hat.clone(); bm.side = THREE.DoubleSide; keep(bm);
    mesh(geo(new THREE.LatheGeometry(bp, 56)), bm, 0, 0, 0, hat);
    cyl(0.112, 0.138, 0.14, 44, DM.hat, 0, 0.075, 0, hat);
    cyl(0.112, 0.112, 0.006, 44, DM.hat, 0, 0.146, 0, hat);
    cyl(0.139, 0.141, 0.036, 44, DM.band, 0, 0.022, 0, hat);
    box(0.026, 0.03, 0.008, M.brass, 0, 0.022, 0.142, hat);
  })();
  // a gloved hand: a palm, four fingers of two joints each and a thumb. curl 0 is an open hand, about 1.4 a fist.
  // side is +1 for the doctor's left hand, -1 for his right, so the thumb sits toward his body.
  var segG = geo(new THREE.CapsuleGeometry(0.0079, 0.019, 4, 10)); segG.translate(0, -0.0174, 0);
  var tipG = geo(new THREE.CapsuleGeometry(0.0073, 0.014, 4, 10)); tipG.translate(0, -0.0143, 0);
  var palmG = geo(new THREE.SphereGeometry(1, 20, 14));
  function glove(parent, y, side) {
    var hand = new THREE.Group(); hand.position.set(0, y, 0.004); parent.add(hand);
    var palm = mesh(palmG, DM.glove, 0, -0.026, 0, hand); palm.scale.set(0.037, 0.034, 0.019);
    mesh(palmG, DM.glove, 0, -0.004, 0, hand).scale.set(0.03, 0.016, 0.018); // the wrist under the cuff
    var F = [];
    [-0.0255, -0.0085, 0.0085, 0.0255].forEach(function (x, i) {
      var len = [0.88, 1.0, 1.05, 0.9][side > 0 ? i : 3 - i];
      var k = new THREE.Group(); k.position.set(x, -0.052, 0.002); hand.add(k);
      mesh(segG, DM.glove, 0, 0, 0, k).scale.y = len;
      var j = new THREE.Group(); j.position.y = -0.0352 * len; k.add(j);
      mesh(tipG, DM.glove, 0, 0, 0, j).scale.y = len;
      F.push({ k: k, j: j, ph: i * 1.7 + side });
    });
    var th = new THREE.Group(); th.position.set(-side * 0.032, -0.022, 0.012); th.rotation.set(0.5, 0, -side * 0.75); hand.add(th);
    mesh(segG, DM.glove, 0, 0, 0, th).scale.set(1.08, 0.85, 1.08);
    var tj = new THREE.Group(); tj.position.y = -0.03; th.add(tj);
    mesh(tipG, DM.glove, 0, 0, 0, tj).scale.set(1.05, 0.9, 1.05);
    return { g: hand, F: F, th: th, tj: tj, side: side };
  }
  // poses a hand: grip is how tightly it closes, lift raises one finger (0 to 3) off the grip, by `up`
  function curlHand(H, grip, T, lift, up) {
    for (var i = 0; i < 4; i++) {
      var f = H.F[i], c = grip + Math.sin(T * 0.9 + f.ph) * 0.04 - (i === lift ? up : 0);
      f.k.rotation.x = c * 0.95; f.j.rotation.x = c * 1.1;
    }
    H.th.rotation.x = 0.5 + grip * 0.55; H.tj.rotation.x = grip * 0.6;
  }
  // arms: shoulder and elbow pivots; sleeves hang along local -y, so the cane points where the arm points
  function arm(x, up, fore, rU, rF, side) {
    var sh = new THREE.Group(); sh.position.set(x, 1.43, 0); body.add(sh);
    var gU = geo(new THREE.CylinderGeometry(0.068, 0.062, up, 22)); gU.translate(0, -up / 2, 0); mesh(gU, DM.sleeve, 0, 0, 0, sh);
    mesh(geo(new THREE.SphereGeometry(0.07, 20, 14)), DM.sleeve, 0, 0, 0, sh);
    var el = new THREE.Group(); el.position.set(0, -up, 0); sh.add(el);
    mesh(geo(new THREE.SphereGeometry(0.062, 18, 12)), DM.sleeve, 0, 0, 0, el);
    var gF = geo(new THREE.CylinderGeometry(0.062, rF * 0.82, fore - 0.04, 22, 1, true)); gF.translate(0, -(fore - 0.04) / 2, 0); mesh(gF, DM.sleeve, 0, 0, 0, el);
    // a turned-back wool cuff, closed underneath so the sleeve never reads as an open pipe; the wrist comes out of it
    var cuffG = geo(new THREE.CylinderGeometry(rF * 0.86, rF * 0.95, 0.048, 24)); cuffG.translate(0, -fore + 0.02, 0); mesh(cuffG, DM.cape, 0, 0, 0, el);
    var cuffEnd = mesh(geo(new THREE.CircleGeometry(rF * 0.94, 24)), DM.glove, 0, -fore - 0.0045, 0, el); cuffEnd.rotation.x = PI / 2;
    var H = glove(el, -fore + 0.004, side);
    return { sh: sh, el: el, len: fore + 0.05, H: H };
  }
  var AL = arm(0.235, 0.31, 0.3, 0.07, 0.088, 1);   // the doctor's left, toward the cabinet: the cane
  var AR = arm(-0.235, 0.31, 0.29, 0.07, 0.09, -1);  // the right: the lantern
  var armL = AL.sh, armR = AR.sh;
  var cane = new THREE.Group(); cane.position.set(0, -AL.len, 0.004); AL.el.add(cane);
  cyl(0.0105, 0.013, 0.86, 10, DM.cane, 0, -0.39, 0, cane);
  mesh(geo(new THREE.SphereGeometry(0.024, 14, 10)), M.brass, 0, 0.05, 0, cane);
  cyl(0.015, 0.013, 0.045, 12, M.brass, 0, 0.016, 0, cane);
  cyl(0.012, 0.009, 0.03, 10, M.brass, 0, -0.81, 0, cane);
  var lantern = new THREE.Group(); lantern.position.set(0, -AR.len, 0.01); AR.el.add(lantern);
  var LANT = { glow: 1 };
  (function () {
    var lg = new THREE.Group(); lg.position.set(0, -0.03, 0); lantern.add(lg);
    var glassM = std({ color: 0xffd8a0, emissive: 0xffa040, emissiveIntensity: 1.6, roughness: 0.3, transparent: true, opacity: 0.9 });
    LANT.mat = glassM;
    var gl = cyl(0.05, 0.05, 0.13, 6, glassM, 0, -0.12, 0, lg); gl.castShadow = false;
    var frame = std({ color: 0x3a2a18, metalness: 0.75, roughness: 0.38 });
    lathe([[0, 0], [0.068, 0], [0.068, 0.018], [0.058, 0.024], [0, 0.024]], 6, frame, 0, -0.205, 0, lg);
    lathe([[0, 0], [0.066, 0], [0.028, 0.065], [0.011, 0.075], [0.011, 0.095], [0, 0.095]], 6, frame, 0, -0.055, 0, lg);
    for (var k = 0; k < 6; k++) { var a = k / 6 * PI * 2 + PI / 6; cyl(0.0035, 0.0035, 0.13, 4, frame, Math.cos(a) * 0.052, -0.12, Math.sin(a) * 0.052, lg); }
    mesh(geo(new THREE.TorusGeometry(0.03, 0.0035, 6, 20, PI)), frame, 0, 0.042, 0, lg);
    candle(0, -0.19, 0, 0.05, lg, 0.47);
    LANT.g = lg;
  })();
  // a softer fall-off than the room lights: held a hand's width from the coat, decay 2 made a hot orange stripe on him
  var lanternLight = new THREE.PointLight(0xffa456, 0.8, 0, 1.6); LANT.base = 0.8;
  LANT.g.add(lanternLight); lanternLight.position.set(0, -0.11, 0.0);
  // by day the lantern stands on the desk, unlit, and his right hand is free
  var LANT_DESK = new THREE.Group(); LANT_DESK.position.set(DESK.x - 0.42, deskTop + 0.232, DESK.z + 0.12); room.add(LANT_DESK);
  function lanternTo(onDesk) {
    if (onDesk === !!LANT.onDesk) return; LANT.onDesk = onDesk;
    if (onDesk) { LANT_DESK.add(lantern); lantern.position.set(0, 0, 0); lantern.quaternion.identity(); }
    else { AR.el.add(lantern); lantern.position.set(0, -AR.len, 0.01); }
  }
  // by day his right hand holds an open scroll, the rods across, the paper hanging toward him so he can read it
  var HS = (function () {
    var g = new THREE.Group(), c = mkCanvas(256, 352), x = c.getContext("2d"), r = rnd(77);
    x.fillStyle = "#e8d8b2"; x.fillRect(0, 0, 256, 352);
    for (var i = 0; i < 120; i++) { x.fillStyle = "rgba(" + (r() < 0.5 ? "150,110,60," : "255,250,235,") + (0.04 + r() * 0.06) + ")"; x.beginPath(); x.arc(r() * 256, r() * 352, 5 + r() * 26, 0, PI * 2); x.fill(); }
    x.strokeStyle = "rgba(122,26,16,.7)"; x.lineWidth = 3; x.strokeRect(12, 12, 232, 328);
    x.fillStyle = "#1c140e"; x.font = "bold 34px serif"; x.textAlign = "center"; x.textBaseline = "top";
    [["望", "聞", "問", "切"], ["四", "診", "合", "參"], ["對", "症", "下", "藥"]].forEach(function (col, ci) { col.forEach(function (ch, k) { x.fillText(ch, 206 - ci * 62, 28 + k * 50); }); });
    x.fillStyle = "#9a1a0c"; x.fillRect(150, 262, 52, 52); x.fillStyle = "#e8d8b2"; x.font = "bold 20px serif"; x.fillText("醫", 176, 276);
    var pf = std({ map: texOf(c, true), roughness: 0.9 }), pb = std({ color: 0xd8c8a0, roughness: 0.92 }), rodM = std({ color: 0x3a2214, roughness: 0.5 });
    var W = 0.21, H = 0.29, pg = geo(new THREE.PlaneGeometry(W, H, 1, 6)), pp = pg.attributes.position;
    for (var k = 0; k < pp.count; k++) pp.setZ(k, 0.012 * Math.sin((pp.getY(k) / H + 0.5) * PI * 1.6));
    pg.computeVertexNormals(); pg.translate(0, -H / 2, 0);
    mesh(pg, pf, 0, 0, 0.002, g); var back = mesh(pg, pb, 0, 0, -0.002, g); back.rotation.y = PI;
    [0, -H].forEach(function (y) { var rd = mesh(geo(new THREE.CylinderGeometry(0.009, 0.009, W + 0.05, 10)), rodM, 0, y, 0, g); rd.rotation.z = PI / 2;
      [-1, 1].forEach(function (e) { mesh(geo(new THREE.SphereGeometry(0.013, 10, 8)), M.brass, e * (W / 2 + 0.03), y, 0, g); }); });
    g.visible = false; scene.add(g);
    return { g: g, k: 0, p: V3(0, 0, 0) };
  })();
  // rest pose: shoulder and elbow angles (radians)
  // the lantern is held out from the chest, not against it
  var REST = { L: { s: new THREE.Euler(0.08, 0, -0.12), e: -0.22 }, R: { s: new THREE.Euler(-0.92, 0.5, 0.52), e: -0.92 } };
  DOC.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

  /* ================= light ================= */
  var hemi = new THREE.HemisphereLight(0x3a4a70, 0x1a0e08, 0.32); scene.add(hemi);
  var MOON = { to: V3(DESK.x + 0.4, 0, DESK.z + 1.4) }; MOON.from = V3(WIN.x, WIN.y, RM.z0 - 0.17).sub(MOON.to).multiplyScalar(1.8).add(V3(WIN.x, WIN.y, RM.z0 - 0.17));
  var moon = new THREE.SpotLight(0x9ab4ff, 320, 0, 0.26, 0.5, 2);
  moon.position.copy(MOON.from); moon.target.position.copy(MOON.to); room.add(moon); room.add(moon.target);
  moon.castShadow = true; moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.camera.near = 4; moon.shadow.camera.far = 22; moon.shadow.bias = -0.0003; moon.shadow.normalBias = 0.015;
  var drawerLight = new THREE.PointLight(0xffc070, 0, 2.4, 2); room.add(drawerLight);
  var fill = new THREE.PointLight(0xff8a50, 1.1, 0, 2); fill.position.set(-1.6, 2.2, 2.4); room.add(fill);
  // by day the sun on the floorboards and the walls bounces back onto him, so he is a figure, not a cut-out against the window
  var dayFill = new THREE.PointLight(0xffe6c8, 0, 0, 2); dayFill.position.set(0.7, 2.2, 1.0); room.add(dayFill);
  /* ================= day and night =================
     The site's theme picks it: the dark theme is night (the moon in the window), the light theme is day: the sun stands
     where the moon was, its warm light pours through the lattice into the room, the candles burn low, the lantern rests
     on the desk and the doctor dozes on his feet. TOD.k fades between the two. */
  function themeDay() { return document.documentElement.dataset.theme === "light" ? 1 : 0; }
  var TOD = { k: themeDay(), t: themeDay(), set: -1, candle: 1 };
  var todObs = new MutationObserver(function () { TOD.t = themeDay(); kick(); });
  todObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  var _dc = new THREE.Color();
  function mixHex(c, a, b, k) { return c.setHex(a).lerp(_dc.setHex(b), k); }

  /* ---- the moonbeam: marched through the room, shaped by the lattice ---- */
  var depthRT = keep(new THREE.WebGLRenderTarget(8, 8, { depthBuffer: true })), depthMat = keep(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
  var BMIN = V3(WIN.x - 2.6, 0.01, RM.z0 + 0.02), BMAX = V3(WIN.x + 2.4, WIN.y + WIN.r + 0.2, DESK.z + 3.6);
  var beamMat = keep(new THREE.ShaderMaterial({
    uniforms: { uL: { value: MOON.from }, uWin: { value: V3(WIN.x, WIN.y, RM.z0 - 0.17) }, uR: { value: LAT.R }, tLat: { value: LAT.tex }, uBMin: { value: BMIN }, uBMax: { value: BMAX },
      uCol: { value: new THREE.Color(0.32, 0.44, 0.85) }, uTime: { value: 0 }, uAmt: { value: 0.085 }, tDepth: { value: depthRT.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(0.05, 60) }, uFwd: { value: V3(0, 0, -1) } },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: "#include <packing>\nuniform vec3 uL; uniform vec3 uWin; uniform float uR; uniform sampler2D tLat; uniform vec3 uBMin; uniform vec3 uBMax; uniform vec3 uCol; uniform float uTime; uniform float uAmt;\n" +
      "uniform sampler2D tDepth; uniform vec2 uRes; uniform vec2 uNF; uniform vec3 uFwd; varying vec3 vW;\n" +
      "float h3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }\n" +
      "float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }\n" +
      "float lat(vec2 q){ vec2 uv = q/(2.*uR) + .5; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 0.; return texture2D(tLat, uv).r; }\n" +
      "float dens(vec3 p){ if (p.z < uWin.z+.2 || p.y < 0.) return 0.; vec3 d = p - uL; float t = (uWin.z - uL.z)/d.z; vec2 q = (uL + d*t).xy - uWin.xy; float m = lat(q);\n" +
      " float fall = exp(-distance(p, uWin)*.24); float nz = .78 + .22*n3(p*1.6 + vec3(0., uTime*.06, uTime*.04)); return m*fall*nz; }\n" +
      "void main(){ vec3 ro = cameraPosition, rd = normalize(vW - ro); vec3 inv = 1./rd; vec3 a0 = (uBMin-ro)*inv, a1 = (uBMax-ro)*inv; vec3 tn = min(a0,a1), tx = max(a0,a1);\n" +
      " float a = max(max(tn.x,tn.y),max(tn.z,0.)), b = min(min(tx.x,tx.y),tx.z);\n" +
      " vec2 suv = gl_FragCoord.xy/uRes; float vz = perspectiveDepthToViewZ(unpackRGBAToDepth(texture2D(tDepth, suv)), uNF.x, uNF.y); b = min(b, -vz/max(dot(rd,uFwd),1e-3));\n" +
      " if (b <= a) discard; float st = (b-a)/44., j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))*st, acc = 0.;\n" +
      " for (int i = 0; i < 44; i++) acc += dens(ro + rd*(a + j + st*float(i)));\n" +
      " gl_FragColor = vec4(uCol*acc*st*uAmt, 1.); }",
    side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  var beamScene = new THREE.Scene(), beamRT = keep(new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false })), beamRT2 = keep(new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false }));
  var beam = new THREE.Mesh(BOX, beamMat); beam.position.copy(BMIN).add(BMAX).multiplyScalar(0.5); beam.scale.copy(BMAX).sub(BMIN); beam.frustumCulled = false; beamScene.add(beam);

  // dust in the beam
  var DN = 900, dpos = new Float32Array(DN * 3), dph = new Float32Array(DN), dr = rnd(4);
  for (var di = 0; di < DN; di++) { dpos[di * 3] = BMIN.x + dr() * (BMAX.x - BMIN.x); dpos[di * 3 + 1] = BMIN.y + dr() * (BMAX.y - BMIN.y); dpos[di * 3 + 2] = BMIN.z + dr() * (BMAX.z - BMIN.z); dph[di] = dr(); }
  var dg = geo(new THREE.BufferGeometry()); dg.setAttribute("position", new THREE.BufferAttribute(dpos, 3)); dg.setAttribute("aPh", new THREE.BufferAttribute(dph, 1));
  var dustMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uL: beamMat.uniforms.uL, uWin: beamMat.uniforms.uWin, uR: beamMat.uniforms.uR, uBMin: { value: BMIN }, uBMax: { value: BMAX }, uPx: { value: 1 }, uDC: { value: new THREE.Color(0.75 * 2.2, 0.85 * 2.2, 2.2) } },
    vertexShader: "attribute float aPh; uniform float uTime; uniform vec3 uL; uniform vec3 uWin; uniform float uR; uniform vec3 uBMin; uniform vec3 uBMax; uniform float uPx; varying float vA;\n" +
      "void main(){ vec3 p = position; vec3 sz = uBMax - uBMin; p.y = uBMin.y + mod(p.y - uBMin.y - uTime*(.02 + aPh*.03), sz.y); p.x += sin(uTime*.3 + aPh*30.)*.08; p.z += cos(uTime*.23 + aPh*20.)*.08;\n" +
      " vec3 d = p - uL; float t = (uWin.z - uL.z)/d.z; vec2 q = (uL + d*t).xy - uWin.xy; float inb = smoothstep(uR, uR*.8, length(q)) * step(uWin.z+.2, p.z);\n" +
      " vA = inb * (.35 + .65*fract(aPh*7.31 + uTime*.15)) * exp(-distance(p, uWin)*.2); vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uPx*(1.2 + aPh*1.6)*(2.6/ -mv.z); }",
    fragmentShader: "uniform vec3 uDC; varying float vA; void main(){ vec2 c = gl_PointCoord - .5; float a = smoothstep(.5,.1,length(c))*vA; gl_FragColor = vec4(uDC*a, a); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  var dust = new THREE.Points(dg, dustMat); dust.frustumCulled = false; dust.renderOrder = 6; scene.add(dust);

  /* ================= post: bloom, glow rays from the moon, vignette, grain ================= */
  var sceneRT = keep(new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }));
  function mkRT() { return keep(new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false })); }
  var lv = [[mkRT(), mkRT()], [mkRT(), mkRT()], [mkRT(), mkRT()]], raysRT = mkRT();
  var postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  var quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), null); quad.frustumCulled = false; postScene.add(quad);
  var PV = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
  function post(frag, u) { return keep(new THREE.ShaderMaterial({ uniforms: u, vertexShader: PV, fragmentShader: frag, depthTest: false, depthWrite: false })); }
  var brightMat = post("uniform sampler2D tSrc; uniform vec2 uTx; uniform float uThr; varying vec2 vUv;\n" +
    "void main(){ vec3 c = (texture2D(tSrc, vUv+uTx*vec2(-1.,-1.)).rgb + texture2D(tSrc, vUv+uTx*vec2(1.,-1.)).rgb + texture2D(tSrc, vUv+uTx*vec2(-1.,1.)).rgb + texture2D(tSrc, vUv+uTx*vec2(1.,1.)).rgb)*0.25;\n" +
    " float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * (max(l-uThr,0.)/max(l,1e-4)), 1.); }",
    { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uThr: { value: 1.1 } });
  var blurMat = post("uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;\n" +
    "void main(){ vec3 s = texture2D(tSrc, vUv).rgb*0.227027;\n" +
    " s += (texture2D(tSrc, vUv+uDir*1.3846).rgb + texture2D(tSrc, vUv-uDir*1.3846).rgb)*0.316216;\n" +
    " s += (texture2D(tSrc, vUv+uDir*3.2308).rgb + texture2D(tSrc, vUv-uDir*3.2308).rgb)*0.070270; gl_FragColor = vec4(s,1.); }",
    { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  var raysMat = post("uniform sampler2D tSrc; uniform vec2 uSun; varying vec2 vUv;\n" +
    "void main(){ vec2 d = (vUv - uSun) * (0.7/40.0); vec2 uv = vUv; vec3 acc = vec3(0.); float w = 1.0;\n" +
    " for(int i=0;i<40;i++){ uv -= d; acc += texture2D(tSrc, uv).rgb * w * smoothstep(.2, .02, distance(uv, uSun)); w *= 0.955; } gl_FragColor = vec4(acc/40.0, 1.); }",
    { tSrc: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) } });
  var compMat = post("uniform float uGrain; uniform vec2 uTx; uniform float uSharp; uniform sampler2D tScene; uniform sampler2D tB0; uniform sampler2D tB1; uniform sampler2D tB2; uniform sampler2D tRays; uniform sampler2D tBeam; uniform float uBloom; uniform float uRays; uniform float uTime; uniform vec2 uAsp; uniform float uFade; varying vec2 vUv;\n" +
    "float hh(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }\n" +
    "void main(){ vec3 c = texture2D(tScene, vUv).rgb;\n" +
    " vec3 nb = texture2D(tScene, vUv+vec2(uTx.x,0.)).rgb + texture2D(tScene, vUv-vec2(uTx.x,0.)).rgb + texture2D(tScene, vUv+vec2(0.,uTx.y)).rgb + texture2D(tScene, vUv-vec2(0.,uTx.y)).rgb;\n" +
    " c = max(c + clamp((c - nb*0.25)*uSharp, vec3(-0.1), vec3(0.1)), vec3(0.));\n" +
    " c += (texture2D(tB0, vUv).rgb*0.45 + texture2D(tB1, vUv).rgb*0.65 + texture2D(tB2, vUv).rgb*0.9) * uBloom;\n" +
    " c += texture2D(tRays, vUv).rgb * uRays + texture2D(tBeam, vUv).rgb;\n" +
    " float v = smoothstep(1.25, 0.25, length((vUv-0.5)*uAsp)); c *= mix(0.42, 1.0, v); c *= uFade;\n" +
    " gl_FragColor = vec4(c, 1.);" + OUT + " gl_FragColor.rgb += (hh(vUv*1000.+uTime) - 0.5) * uGrain; }",
    { uGrain: { value: 0.018 }, tScene: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tRays: { value: null }, tBeam: { value: null }, uBloom: { value: 0.42 }, uTx: { value: new THREE.Vector2(1e-3, 1e-3) }, uSharp: { value: 0.4 }, uRays: { value: 0.5 }, uTime: { value: 0 }, uAsp: { value: new THREE.Vector2(1.3, 1) }, uFade: { value: 0 } });
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(postScene, postCam); }

  // First visit: the GPU driver builds every shader before the first frame, on its own threads where the browser allows it
  // (KHR_parallel_shader_compile), so the page never freezes while it compiles. One dry frame records what a real frame
  // draws (each scene, camera, target, clipping and post-pass material); all of that is compiled, then frames start.
  var WARM = { on: false };
  function warmUp() {
    if (!renderer.compileAsync) return Promise.resolve();
    var calls = [], real = renderer.render, none = new THREE.Scene();
    renderer.render = function (s, c) { calls.push({ s: s, c: c, t: renderer.getRenderTarget(), clip: renderer.clippingPlanes.slice(), m: s === postScene ? quad.material : null }); };
    WARM.on = false;
    try { frame(performance.now()); } catch (e) { if (window.console) console.error(e); } finally { renderer.render = real; WARM.on = true; }
    var jobs = [], seen = {};
    calls.forEach(function (k) {
      var key = (k.m ? k.m.uuid : k.s.uuid) + "|" + k.clip.length;
      if (seen[key]) return; seen[key] = 1;
      try {
        renderer.setRenderTarget(k.t); renderer.clippingPlanes = k.clip; real.call(renderer, none, k.c);
        if (k.m) quad.material = k.m;
        jobs.push(renderer.compileAsync(k.s, k.c).catch(function () {}));
      } catch (e) { if (window.console) console.error(e); }
    });
    renderer.clippingPlanes = []; renderer.setRenderTarget(null);
    return Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 15000); })]);
  }

  /* ================= environment for the brass and glass ================= */
  // painted, not captured: a capture renders the room once more with every shader built twice
  (function () {
    var W = 1024, H = 512, c = mkCanvas(W, H), g = c.getContext("2d");
    var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#07060a"); bg.addColorStop(0.45, "#1a120d"); bg.addColorStop(0.55, "#22160e"); bg.addColorStop(1, "#120b07"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // u = atan2(z, x) / 2pi + .5, v from the top: the back wall (-z) sits at u .25
    function glow(u, v, r, col, a) { var x = u * W, y = v * H; [x - W, x, x + W].forEach(function (xx) { var gr = g.createRadialGradient(xx, y, 0, xx, y, r); gr.addColorStop(0, col.replace("A", a)); gr.addColorStop(1, col.replace("A", 0)); g.fillStyle = gr; g.fillRect(xx - r, y - r, 2 * r, 2 * r); }); }
    glow(0.25, 0.4, 90, "rgba(150,180,255,A)", 0.85);   // the moon window
    glow(0.25, 0.4, 34, "rgba(235,242,255,A)", 0.9);
    glow(0.47, 0.49, 60, "rgba(255,160,80,A)", 0.7);   // the candle stand
    glow(0.48, 0.63, 70, "rgba(255,150,70,A)", 0.8);   // the candles on the desk
    glow(0.01, 0.34, 70, "rgba(255,70,30,A)", 0.6);    // the red lantern
    glow(0.75, 0.5, 260, "rgba(255,120,60,A)", 0.12);  // the warm room behind the camera
    var t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
    var pm = new THREE.PMREMGenerator(renderer), envRT = pm.fromEquirectangular(t);
    scene.environment = envRT.texture; keep(envRT); pm.dispose(); t.dispose();
    scene.traverse(function (m) { if (m.material && m.material.isMeshStandardMaterial) m.material.envMapIntensity = m.material.metalness > 0.5 ? 1.0 : 0.35; });
  })();

  /* ================= camera ================= */
  // p: camera, l: look-at, f: vertical fov, s/v: lens shift (+s puts the subject right of centre, +v above it)
  var PAGES = [
    { p: [0.25, 1.66, 1.9], l: [1.3, 1.5, -2.8], f: 42, s: 0.42, v: 0 },
    { p: [3.9, 1.7, 3.3], l: [4.15, 1.5, -3.44], f: 36, s: 0.42, v: 0 },
  ];
  var PORT = [
    { p: [0.95, 1.72, 2.9], l: [0.65, 1.98, -2.8], f: 64, s: -0.45, v: 0.75 },   // the moon off to the upper left, behind the header, so the heading reads clear
    { p: [4.0, 1.72, 2.7], l: [4.05, 1.62, -3.44], f: 60, s: 0, v: 0.62 },
  ];
  // while a drawer is open on the consult page, the camera turns to take in the cabinet
  var DIAG = { p: [0.6, 1.75, 2.9], l: [2.6, 1.45, -3.2], f: 47, s: 0.33, v: 0 }, DIAGP = { p: [-1.75, 2.0, -0.5], l: [2.5, 1.5, -3.3], f: 58, s: 0, v: 0.5 }; // portrait: from beside the desk, the doctor in front of the whole cabinet
  var size = { w: 1, h: 1 }, portrait = false, mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  var CAMS = { from: 0, to: 0, t0: 0, dur: 1, k: 0 }, cur = { p: V3(0, 0, 0), l: V3(0, 0, 0), f: 40, s: 0, v: 0 };
  function poseOf(i) { var a = (portrait ? PORT : PAGES)[i]; return a; }
  function lerpPose(a, b, t, out) {
    out.p.set(a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t + Math.sin(t * PI) * 0.12, a.p[2] + (b.p[2] - a.p[2]) * t);
    out.l.set(a.l[0] + (b.l[0] - a.l[0]) * t, a.l[1] + (b.l[1] - a.l[1]) * t, a.l[2] + (b.l[2] - a.l[2]) * t);
    out.f = a.f + (b.f - a.f) * t; out.s = a.s + (b.s - a.s) * t; out.v = a.v + (b.v - a.v) * t; return out;
  }
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  var INTRO = { t0: 0, dur: reduce ? 1 : 2600 };

  function resize() {
    var w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    size.w = w; size.h = h; portrait = w / h < 0.9;
    renderer.setSize(w, h, false);
    var pw = Math.floor(w * PR), ph = Math.floor(h * PR);
    sceneRT.setSize(pw, ph); depthRT.setSize(Math.floor(pw / 2), Math.floor(ph / 2)); beamRT.setSize(Math.floor(pw / 2), Math.floor(ph / 2)); beamRT2.setSize(Math.floor(pw / 2), Math.floor(ph / 2));
    for (var i = 0; i < 3; i++) { var d = Math.pow(2, i + 1); lv[i][0].setSize(Math.max(1, Math.floor(pw / d)), Math.max(1, Math.floor(ph / d))); lv[i][1].setSize(Math.max(1, Math.floor(pw / d)), Math.max(1, Math.floor(ph / d))); }
    raysRT.setSize(Math.floor(pw / 4), Math.floor(ph / 4));
    compMat.uniforms.uTx.value.set(1 / pw, 1 / ph); compMat.uniforms.uAsp.value.set(w / h, 1);
    beamMat.uniforms.uRes.value.set(Math.floor(pw / 2), Math.floor(ph / 2)); dustMat.uniforms.uPx.value = ph / 900 * 3.0;
    camera.aspect = w / h;
    kick();
  }

  /* ================= the doctor's acting ================= */
  var BODY_REST = 0.62;   // he stands half turned to the cabinet, reading the case
  var ACT = { page: 0, yaw: BODY_REST, hy: BODY_REST, hx: 0.36, hz: 0, point: 0, lift: 0, seq: null, listen: 0, nod: 0, glow: 1, hover: -1, open: -1 };
  var _down = V3(0, -1, 0), _e = new THREE.Euler(), _q2 = new THREE.Quaternion(), qRestL = new THREE.Quaternion().setFromEuler(REST.L.s), qPt = new THREE.Quaternion(), _v = V3(0, 0, 0), _w = V3(0, 0, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
  function damp(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }
  function pulse(T, per, dur, off) { var t = ((T + off) % per) / dur; return t >= 1 ? 0 : Math.sin(t * PI) * Math.sin(t * PI); }
  function wrapA(a) { return a - Math.round(a / (2 * PI)) * 2 * PI; }
  var HOME = { x: DOC.position.x, z: DOC.position.z }, SPOT = { win: { x: 0.3, z: -3.15 }, cab: { x: 1.8, z: -2.95 }, desk: { x: 0.56, z: -2.4 }, shelf: { x: 3.35, z: -2.15 } };   // shelf: where he stands while the cabinet page is open
  var IDLE = { tap: 0, t0: performance.now() + 2500, x: HOME.x, z: HOME.z, step: 0, wk: 0, lean: 0 };
  function drawerWorld(i, out) { var d = DRAWERS[i]; return out.set(d.userData.x, d.userData.y, d.userData.z + 0.12); }
  function angTo(x, z) { return Math.atan2(x - DOC.position.x, z - DOC.position.z); }
  function diagnose(i, text) {
    ACT.seq = { t0: performance.now(), i: i, known: i >= 0 };
    DRAWERS.forEach(function (d) { d.userData.tgt = 0; d.userData.glowT = 0; });
    ACT.open = i;
    if (text != null) drawCase(text, "");
    kick();
  }
  function todApply(k) {
    skyMat.uniforms.uDay.value = k;
    mixHex(moon.color, 0x9ab4ff, 0xffe2b8, k); moon.intensity = 320 + 300 * k;
    mixHex(hemi.color, 0x3a4a70, 0xc8d8ee, k); mixHex(hemi.groundColor, 0x1a0e08, 0x6e5034, k); hemi.intensity = 0.32 + 1.5 * k;
    mixHex(fill.color, 0xff8a50, 0xffe2c0, k); fill.intensity = 1.1 + 2.6 * k; dayFill.intensity = 4.5 * k; renderer.toneMappingExposure = 1.0 + 0.22 * k;
    beamMat.uniforms.uCol.value.setRGB(0.32 + 0.68 * k, 0.44 + 0.38 * k, 0.85 - 0.33 * k); beamMat.uniforms.uAmt.value = 0.085 + 0.02 * k; compMat.uniforms.uGrain.value = 0.018 * (1 - 0.75 * k);
    dustMat.uniforms.uDC.value.setRGB((0.75 + 0.25 * k) * 2.2, (0.85 - 0.05 * k) * 2.2, (1 - 0.35 * k) * 2.2);
    redLight.intensity = 1.6 * (1 - 0.6 * k); TOD.candle = 1 - 0.55 * k;
  }
  function todStep(dt) {
    TOD.k += (TOD.t - TOD.k) * (1 - Math.exp(-dt * 2.2));
    if (Math.abs(TOD.t - TOD.k) < 0.002) TOD.k = TOD.t;
    if (TOD.k !== TOD.set) { TOD.set = TOD.k; todApply(TOD.k); }
  }
  /* ================= asleep by day, and the hat ================= */
  var SLEEP = { k: 0 }, HAT_REST = { p: V3(0, 0.262, 0), rx: 0.1 }, _hp = V3(0, 0, 0), _hq = new THREE.Quaternion(), _hq2 = new THREE.Quaternion(), _he = new THREE.Euler();
  var POKE = { ph: 0, t0: 0, bend: 0, aim: 0, grip: 1.32, tgt: V3(0, 0, 0), from: V3(0, 0, 0), to: V3(0, 0, 0), spin: V3(0, 0, 0), q0: new THREE.Quaternion(), qRest: new THREE.Quaternion(), hp0: V3(0, 0, 0), hq0: new THREE.Quaternion() };
  function headPoint(out) { head.updateMatrixWorld(true); return head.localToWorld(out.set(0, 0.42, 0.1)); }
  /** knocks the hat off a sleeping doctor; returns whether it did */
  function poke() {
    if (POKE.ph || SLEEP.k < 0.5 || TOD.k < 0.5 || HAT.g.parent !== head) return false;
    room.attach(HAT.g);
    POKE.ph = 1; POKE.t0 = performance.now();
    POKE.from.copy(HAT.g.position); POKE.q0.copy(HAT.g.quaternion);
    var yaw = ACT.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), side = Math.random() < 0.5 ? -1 : 1;
    // it lands on the desk in front of him if the desk is there (where the visitor can see it), else on the floor
    POKE.to.set(DOC.position.x + fx * 0.78 + fz * 0.14 * side, 0.004, DOC.position.z + fz * 0.78 - fx * 0.14 * side);
    POKE.onDesk = Math.abs(POKE.to.x - DESK.x) < DESK.w / 2 - 0.15 && Math.abs(POKE.to.z - DESK.z) < DESK.d / 2 - 0.1;
    if (POKE.onDesk) POKE.to.y = deskTop + 0.006;
    POKE.spin.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 8);
    POKE.qRest.setFromEuler(_he.set(0, yaw + side * 0.8, 0));
    kick(); return true;
  }
  function pokeStep(now, dt) {
    if (!POKE.ph) return;
    var e = (now - POKE.t0) / 1000, ee;
    if (ACT.seq || ACT.page !== 0) {   // someone asks him something: the hat goes straight back on
      head.attach(HAT.g); HAT.g.position.copy(HAT_REST.p); HAT.g.rotation.set(HAT_REST.rx, 0, 0); POKE.ph = 0; return;
    }
    if (POKE.ph === 1) {   // the hat flies off: up a little, over and down to the floor, tumbling; then a small bounce
      var FT = 0.82;
      if (e < FT) {
        var k = e / FT, g = 9.8, vy = (POKE.to.y - POKE.from.y + 0.5 * g * FT * FT) / FT;
        HAT.g.position.set(POKE.from.x + (POKE.to.x - POKE.from.x) * k, POKE.from.y + vy * e - 0.5 * g * e * e, POKE.from.z + (POKE.to.z - POKE.from.z) * k);
        HAT.g.quaternion.copy(POKE.q0).multiply(_hq.setFromEuler(_he.set(POKE.spin.x * e, POKE.spin.y * e, POKE.spin.z * e)));
      } else {
        var b = e - FT; HAT.g.position.copy(POKE.to); HAT.g.position.y += Math.abs(Math.sin(b * 15)) * 0.05 * Math.exp(-b * 9);
        HAT.g.quaternion.slerp(POKE.qRest, Math.min(1, dt * 12));
        if (b > 0.5) { HAT.g.quaternion.copy(POKE.qRest); POKE.ph = 2; POKE.t0 = now; }
      }
    } else if (POKE.ph === 2) {   // awake with a start; looks for it
      if (e > 0.75) { POKE.ph = 3; POKE.t0 = now; }
    } else if (POKE.ph === 3) {   // bends down and reaches for it
      ee = ease(Math.min(1, e / 1.1)); POKE.bend = ee * (POKE.onDesk ? 0.62 : 1); POKE.aim = ee; POKE.grip = 1.32 - ee * 0.95;
      HAT.g.getWorldPosition(POKE.tgt); POKE.tgt.y += 0.05;
      if (e > 1.15) {
        AR.H.g.attach(HAT.g); POKE.hp0.copy(HAT.g.position); POKE.hq0.copy(HAT.g.quaternion);
        POKE.ph = 4; POKE.t0 = now;
      }
    } else if (POKE.ph === 4) {   // takes it by the brim and straightens up, lifting it to his head
      ee = ease(Math.min(1, e / 1.1)); POKE.bend = (1 - ee) * (POKE.onDesk ? 0.62 : 1); POKE.aim = 1; POKE.grip = 0.37 + Math.min(1, e / 0.25) * 0.75;
      HAT.g.position.lerpVectors(POKE.hp0, _hp.set(0, -0.06, 0.07), Math.min(1, e / 0.3));
      headPoint(POKE.tgt);
      if (e > 1.15) { head.attach(HAT.g); POKE.hp0.copy(HAT.g.position); POKE.hq0.copy(HAT.g.quaternion); POKE.ph = 5; POKE.t0 = now; }
    } else if (POKE.ph === 5) {   // sets it back on, then lets the arm drop
      ee = ease(Math.min(1, e / 0.7));
      HAT.g.position.lerpVectors(POKE.hp0, HAT_REST.p, ee);
      _hq2.setFromEuler(_he.set(HAT_REST.rx, 0, 0)); HAT.g.quaternion.copy(POKE.hq0).slerp(_hq2, ee);
      headPoint(POKE.tgt); POKE.aim = 1 - ee; POKE.grip = 1.32 - (1 - ee) * 0.2;
      if (e > 0.75) { POKE.ph = 0; POKE.aim = 0; POKE.bend = 0; POKE.grip = 1.32; }
    }
  }

  function frameAct(now, dt, T) {
    pokeStep(now, dt);
    var S = ACT.seq, e = S ? (now - S.t0) / 1000 : 99;
    var toCam = angTo(camera.position.x, camera.position.z);
    // targets: body yaw, head yaw (world), head pitch, lantern lift, cane point
    var yawT = BODY_REST, hyT = BODY_REST + mouse.x * 0.12, hxT = 0.36 - mouse.y * 0.04, hzT = 0, pointT = 0, liftT = 0, glowT = 1;
    if (ACT.listen) { yawT = BODY_REST - 0.22; hyT = toCam + mouse.x * 0.08; hxT = 0.02; hzT = -0.1; }
    if (S && S.known) {
      var dw = drawerWorld(S.i, _w), ang = angTo(dw.x, dw.z), pitch = -Math.atan2(dw.y - 1.68, Math.hypot(dw.x - DOC.position.x, dw.z - DOC.position.z));
      if (e < 3.8) { yawT = BODY_REST + (ang - BODY_REST) * 0.55; hyT = ang; hxT = pitch * 0.9; pointT = e > 0.3 ? 1 : 0; liftT = 1; }
      else if (e < 5.6) { hyT = toCam; hxT = 0.04; }
      if (e > 0.85 && !S.opened) { S.opened = true; DRAWERS[S.i].userData.tgt = 1; DRAWERS[S.i].userData.glowT = 1; drawCase(S.text || caseText, S.seal || "方"); }
    } else if (S && !S.known) {
      var a0 = angTo(CAB.x0 + 0.4, CAB.z + CAB.d), a1 = angTo(CAB.x1 - 0.4, CAB.z + CAB.d);
      if (e < 2.2) { yawT = BODY_REST + 0.2; hyT = a0 + (a1 - a0) * (0.5 - 0.5 * Math.cos(e * 2.6)); hxT = -0.05; liftT = 1; glowT = e > 1.5 ? 0.6 : 1; }
      else if (e < 4.4) { hyT = toCam + Math.sin((e - 2.2) * 13) * 0.2 * Math.max(0, 1 - (e - 2.2) / 1.3); hxT = 0.06; glowT = e < 3 ? 0.6 : 1; }
      if (e > 2.0 && !S.marked) { S.marked = true; drawCase(S.text || caseText, ""); }
    }
    // idle: when nobody is asking him anything he keeps busy. he reads the case, walks to the window and looks
    // up at the moon, crosses to the cabinet and runs his eye along the drawers, then comes back and unrolls the
    // scroll of the four examinations on the desk. walking is driven by distance, so an interruption sends him home.
    var busy = S || ACT.listen || ACT.hover >= 0 || reduce, tgtX = HOME.x, tgtZ = HOME.z, leanT = 0, scrollT = 0;
    if (busy) IDLE.t0 = Math.max(IDLE.t0, now + 2500);
    else if (now > IDLE.t0) {
      var ie = ((now - IDLE.t0) / 1000) % 34;
      if (ie >= 7 && ie < 14) { tgtX = SPOT.win.x; tgtZ = SPOT.win.z; yawT = PI + 0.35; hyT = PI + 0.15 + Math.sin((ie - 7) * 0.7) * 0.3; hxT = -0.34 + Math.sin(ie * 0.9) * 0.05; }
      else if (ie >= 14 && ie < 22) {
        tgtX = SPOT.cab.x; tgtZ = SPOT.cab.z; var c0 = angTo(CAB.x0 + 0.5, CAB.z + CAB.d), c1 = angTo(CAB.x1 - 0.6, CAB.z + CAB.d);
        yawT = (c0 + c1) / 2; hyT = c0 + (c1 - c0) * (0.5 - 0.5 * Math.cos((ie - 14) * 0.85)); hxT = -0.12 + Math.sin((ie - 14) * 0.6) * 0.16; liftT = ie > 15.5 ? 1 : 0;
      } else if (ie >= 22) { tgtX = SPOT.desk.x; tgtZ = SPOT.desk.z; yawT = -0.04; hyT = -0.04 + Math.sin(ie * 0.5) * 0.06; hxT = 0.8; leanT = 0.1; liftT = 0.7; scrollT = ie > 24.5 && ie < 32.5 ? 1 : 0; }
    }
    // the cabinet page: he walks over to the drawers and stays there, his lantern up, reading along the rows, and turns
    // to whichever drawer is pointed at or picked
    if (ACT.page === 1 && !S) {
      busy = true; IDLE.t0 = Math.max(IDLE.t0, now + 2500); tgtX = SPOT.shelf.x + (portrait ? 0.45 : 0); tgtZ = SPOT.shelf.z; leanT = 0; scrollT = 0;
      var s0 = angTo(CAB.x0 + 0.5, CAB.z + CAB.d), s1 = angTo(CAB.x1 - 0.8, CAB.z + CAB.d);
      yawT = s0 + (s1 - s0) * 0.35; liftT = 1;
      if (ACT.hover >= 0) { var hw = drawerWorld(ACT.hover, _w); hyT = angTo(hw.x, hw.z); hxT = -Math.atan2(hw.y - 1.68, Math.hypot(hw.x - DOC.position.x, hw.z - DOC.position.z)) * 0.9; }
      else { hyT = s0 + (s1 - s0) * (0.5 - 0.5 * Math.cos(T * 0.5)); hxT = -0.1 + Math.sin(T * 0.37) * 0.14; }
    }
    // small life on top of everything, so he is never a statue: reading eyes that run down the lines, a tilt of
    // the head, a glance up at the visitor now and then, weight shifting from foot to foot, a cane tap, the lantern
    // brought closer to the page. while the visitor types he listens: small nods and a look down at the case.
    var calm = !(S && S.known && e < 3.8) && !(S && !S.known && e < 4.4), tapK = 0, peekK = 0;
    if (calm) {
      if (hxT > 0.25) {
        var lp = (T % 2.4) / 2.4, ln = Math.floor(T / 2.4) % 5;
        hyT += lp < 0.82 ? -0.085 + 0.17 * (lp / 0.82) : 0.085 - 0.17 * ((lp - 0.82) / 0.18);
        hxT += ln * 0.022;
        var gl = pulse(T, 11, 1.6, 4);
        if (gl > 0 && !busy) { hyT += (toCam - hyT) * gl * 0.85; hxT += (0.05 - hxT) * gl * 0.85; }
        peekK = pulse(T, 13, 2.4, 7.5);
      }
      if (ACT.listen) { if (pulse(T, 4.2, 0.5, 1.2) > 0.9 && ACT.nod <= 0) ACT.nod = PI; var dn = TOD.k > 0.5 ? 0 : pulse(T, 9, 2, 5); hxT += (0.5 - hxT) * dn; hyT += (BODY_REST - hyT) * dn * 0.7; }
      hzT += Math.sin(T * 0.7) * 0.05 + pulse(T, 8.5, 1.8, 2) * 0.12;
      tapK = pulse(T, 9.5, 0.9, 3.3);
      liftT = Math.max(liftT, peekK * 0.8);
    }
    IDLE.tap = tapK;
    // day: he dozes on his feet by the desk with his hat over his eyes; a poke knocks it off (pokeStep above)
    var dayOn = TOD.k > 0.5, poking = POKE.ph > 0;
    lanternTo(dayOn);
    if (dayOn) { glowT = 0; liftT = 0; pointT = Math.min(pointT, 0.3); }
    // his day, on a 44 s round: he reads the scroll in his hand, dozes on his feet (the hat can be poked then), and
    // walks to the window to look out at the harbour. Anyone typing wakes him and he looks up at them.
    var dph = 0;
    if (dayOn && !busy) {
      var dc = Math.max(0, (now - IDLE.t0) / 1000) % 44; leanT = 0; scrollT = 0;
      if (dc < 14) { dph = 1; tgtX = HOME.x; tgtZ = HOME.z; yawT = BODY_REST; hyT = angTo(HS.p.x, HS.p.z); hxT = Math.min(0.95, -Math.atan2(HS.p.y - 0.12 - 1.68, Math.max(0.2, Math.hypot(HS.p.x - DOC.position.x, HS.p.z - DOC.position.z)))) + Math.sin(T * 0.4) * 0.03; }
      else if (dc < 32) { dph = 2; tgtX = HOME.x; tgtZ = HOME.z; }
      else { dph = 3; tgtX = SPOT.win.x; tgtZ = SPOT.win.z; yawT = PI + 0.35; hyT = PI + 0.15 + Math.sin((dc - 32) * 0.6) * 0.25; hxT = -0.04 + Math.sin(dc * 0.9) * 0.03; }
    }
    var sleepT = dayOn && !busy && !poking && dph === 2 && Math.hypot(HOME.x - IDLE.x, HOME.z - IDLE.z) < 0.08 ? 1 : 0;
    // the scroll rides in his right hand by day; it goes while he reaches for the hat
    HS.k = damp(HS.k, dayOn && !poking ? 1 : 0, 5, dt); HS.g.visible = HS.k > 0.03;
    if (HS.g.visible) { AR.el.updateMatrixWorld(true); AR.el.localToWorld(HS.p.set(0, -AR.len - 0.012, 0.02)); HS.g.position.copy(HS.p); HS.g.rotation.set(-0.38, ACT.yaw + PI, 0, "YXZ"); HS.g.scale.setScalar(HS.k); }
    SLEEP.k = damp(SLEEP.k, sleepT, sleepT ? 0.9 : 4.5, dt);
    if (SLEEP.k > 0.01) {
      var sk = SLEEP.k, sy = toCam * 0.55 + BODY_REST * 0.45, nodK = pulse(T, 11, 2.4, 3);
      yawT += (sy - yawT) * sk; hyT += (sy + Math.sin(T * 0.23) * 0.05 - hyT) * sk;
      hxT += (0.62 + nodK * 0.18 - Math.max(0, nodK - 0.85) * 0.9 - hxT) * sk; hzT += (0.08 - hzT) * sk; leanT += (-0.05 - leanT) * sk;
      tapK *= 1 - sk; IDLE.tap = tapK;
    }
    if (poking) {
      var hw = HAT.g.getWorldPosition(_hp), ha = angTo(hw.x, hw.z), hp = -Math.atan2(hw.y - 1.55 + POKE.bend * 0.4, Math.max(0.25, Math.hypot(hw.x - DOC.position.x, hw.z - DOC.position.z)));
      if (POKE.ph <= 3) { yawT = ACT.yaw + wrapA(ha - ACT.yaw) * 0.5; hyT = ha; hxT = Math.min(1.0, hp); hzT = POKE.ph === 2 ? Math.sin(T * 9) * 0.06 : 0; }
      else { hyT = toCam; hxT = 0.05; }
    }
    var wdx = tgtX - IDLE.x, wdz = tgtZ - IDLE.z, wdist = Math.hypot(wdx, wdz), walking = wdist > 0.02;
    if (walking) {
      var v = (busy ? 0.75 : 0.42) * Math.min(1, 0.25 + wdist / 0.35), stp = Math.min(wdist, v * dt);
      IDLE.x += (wdx / wdist) * stp; IDLE.z += (wdz / wdist) * stp; IDLE.step += (stp / 0.34) * PI;
      if (wdist > 0.12) { yawT = Math.atan2(wdx, wdz); hyT = yawT + mouse.x * 0.05; hxT = 0.14; }
    }
    IDLE.wk = damp(IDLE.wk, walking && wdist > 0.06 ? 1 : 0, 5, dt); IDLE.lean = damp(IDLE.lean, leanT, 2.2, dt);
    SCR.open = damp(SCR.open, scrollT ? 1 : 0.02, scrollT ? 1.6 : 2.4, dt); SCR.set(SCR.open);
    yawT = ACT.yaw + wrapA(yawT - ACT.yaw); hyT = yawT + wrapA(hyT - yawT);
    ACT.yaw = damp(ACT.yaw, yawT, 2.6, dt); ACT.hy = damp(ACT.hy, hyT, 4.2, dt); ACT.hx = damp(ACT.hx, hxT, 3.6, dt); ACT.hz = damp(ACT.hz, hzT, 3, dt);
    ACT.point = damp(ACT.point, pointT, 3.2, dt); ACT.lift = damp(ACT.lift, liftT, 2.4, dt); ACT.glow = damp(ACT.glow, glowT, 4, dt);
    var breath = Math.sin(T * (1.45 - 0.6 * SLEEP.k)) * (1 + 1.6 * SLEEP.k);
    DOC.rotation.y = ACT.yaw;
    var sw = Math.sin(IDLE.step), wk = IDLE.wk;
    DOC.position.set(IDLE.x, Math.abs(sw) * 0.016 * wk, IDLE.z);
    var shift = Math.sin(T * 0.33) * (1 - wk);
    body.rotation.set(IDLE.lean + 0.025 * wk + Math.sin(T * 0.21) * 0.008, shift * 0.025, sw * 0.03 * wk + shift * 0.014); coat.rotation.y = sw * 0.05 * wk;
    body.scale.set(1 + breath * 0.004, 1 + breath * 0.003, 1 + breath * 0.006);
    if (POKE.bend > 0.001) { DOC.position.y -= POKE.bend * (POKE.onDesk ? 0.05 : 0.3); body.rotation.x += POKE.bend * 0.82; }
    var rel = Math.max(-1.25, Math.min(1.25, ACT.hy - ACT.yaw));
    head.rotation.set(ACT.hx + breath * 0.01 + Math.sin(ACT.nod) * 0.07, rel, ACT.hz + Math.sin(T * 0.37) * 0.02);
    ACT.nod = Math.max(0, ACT.nod - dt * 7);
    DOC.updateMatrixWorld(true);
    // the lantern arm reaches toward the drawer and lifts the light to it
    if (S && S.known) {
      body.worldToLocal(_v.copy(drawerWorld(S.i, _w)));
      _v.sub(armR.position); _v.y += 0.35; _v.normalize();
      qPt.setFromUnitVectors(_down, _v);
    }
    var pe = ease(Math.min(1, ACT.point));
    armL.quaternion.copy(qRestL).multiply(_q2.setFromEuler(_e.set(sw * 0.32 * wk, 0, 0))); AL.el.rotation.x = REST.L.e - Math.max(0, sw) * 0.2 * wk - IDLE.tap * 0.32;
    _e.set(REST.R.s.x - ACT.lift * 0.22 - sw * 0.1 * wk, REST.R.s.y + ACT.lift * 0.1, REST.R.s.z); _q2.setFromEuler(_e);
    armR.quaternion.copy(_q2).slerp(qPt, pe * 0.85); AR.el.rotation.x = REST.R.e * (1 - pe * 0.75) - ACT.lift * 0.08;
    if (POKE.aim > 0.001) {
      DOC.updateMatrixWorld(true); body.worldToLocal(_v.copy(POKE.tgt)); _v.sub(armR.position).normalize();
      armR.quaternion.slerp(_hq.setFromUnitVectors(_down, _v), POKE.aim); AR.el.rotation.x += (-0.14 - AR.el.rotation.x) * POKE.aim;
    }
    // the lantern hangs straight under the hand and swings a little
    if (!LANT.onDesk) {
      armR.updateMatrixWorld(true);
      _q.setFromRotationMatrix(_m.extractRotation(AR.el.matrixWorld)).invert();
      lantern.quaternion.copy(_q).multiply(_q2.setFromEuler(_e.set(Math.sin(T * 1.1) * 0.05, 0, Math.sin(T * 1.37) * 0.07)));
    }
    var fl = 0.88 + 0.12 * Math.sin(T * 9.3) * Math.sin(T * 5.7 + 1.3);
    lanternLight.intensity = LANT.base * ACT.glow * fl; LANT.mat.emissiveIntensity = 1.6 * ACT.glow * fl;
    // cloth and hands: the hem follows breath and stride; the cane hand drums a finger now and then and grips
    // harder on a tap; the lantern hand keeps its hold on the ring
    CLOTH.uT.value = T; CLOTH.uWk.value = wk; CLOTH.uSw.value = sw;
    var drum = calm ? pulse(T, 7.3, 1.4, 2.5) : 0;
    curlHand(AL.H, 1.28 + IDLE.tap * 0.18, T, 1, drum * (0.45 + 0.45 * Math.sin(T * 13)));
    curlHand(AR.H, POKE.ph ? POKE.grip : 1.32 - (LANT.onDesk ? 0.25 : 0), T, -1, 0);
    if (HAT.g.parent === head && POKE.ph === 0) { var tip = SLEEP.k; HAT.g.position.set(0, HAT_REST.p.y - 0.035 * tip, 0.05 * tip); HAT.g.rotation.set(HAT_REST.rx + 0.5 * tip, 0, 0); }
    AL.H.g.rotation.set(-0.12 + IDLE.tap * 0.15, 0, 0.05 + Math.sin(T * 0.6) * 0.02);
    AR.H.g.rotation.set(0.1 + ACT.lift * 0.1, 0, -0.04);
    // drawers
    DRAWERS.forEach(function (d) {
      var u = d.userData;
      if (ACT.hover >= 0 && !S) { u.tgt = u.i === ACT.hover ? 0.55 : u.i === ACT.open ? u.tgt : 0; u.glowT = u.i === ACT.hover ? 0.7 : u.i === ACT.open ? u.glowT : 0; }
      u.out = damp(u.out, u.tgt, u.tgt > u.out ? 3.2 : 4.5, dt); u.glow = damp(u.glow, u.glowT, 3, dt);
      d.position.z = u.z + u.out * 0.34;
      u.herb.emissiveIntensity = u.glow * 0.9; u.label.emissiveIntensity = 0.05 + u.glow * 0.25;
    });
    var lit = -1, best = 0.02; DRAWERS.forEach(function (d) { if (d.userData.glow > best) { best = d.userData.glow; lit = d.userData.i; } });
    if (lit >= 0) { var dd = DRAWERS[lit]; drawerLight.position.set(dd.userData.x, dd.userData.y + CAB.gy / 2 + 0.08, dd.position.z + 0.3); drawerLight.intensity = best * 1.3 * fl; } else drawerLight.intensity = 0;
    if (S && e > 6.5) ACT.seq = null;
  }
  var caseText = "";
  var stamp = { t0: 0 };

  /* ================= frame ================= */
  var raf = 0, running = false, last = 0, T0 = performance.now(), visible = true, _p = { p: V3(0, 0, 0), l: V3(0, 0, 0), f: 40, s: 0, v: 0 };
  var moonNdc = V3(0, 0, 0), FR = 0, _dv = V3(0, 0, 0);
  function frame(now) {
    if (WARM.on) return;
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = Math.max(last, now);
    var T = (now - T0) / 1000;
    mouse.x = damp(mouse.x, mouse.tx, 2.2, dt); mouse.y = damp(mouse.y, mouse.ty, 2.2, dt);
    // camera
    var kx = CAMS.t0 ? Math.min(1, (now - CAMS.t0) / CAMS.dur) : 1; if (kx >= 1 && CAMS.t0) { CAMS.t0 = 0; CAMS.from = CAMS.to; }
    var ek = ease(kx); lerpPose(poseOf(CAMS.from), poseOf(CAMS.to), ek, cur);
    var w0 = (CAMS.from === 0 ? 1 - ek : 0) + (CAMS.to === 0 ? ek : 0), dS = ACT.seq, dT = ACT.open >= 0 || (dS && !dS.known && now - dS.t0 < 3200) ? 1 : 0;
    ACT.dk = damp(ACT.dk || 0, dT, 1.5, dt);
    var dw = ease(Math.min(1, ACT.dk)) * w0, dp = portrait ? DIAGP : DIAG;
    if (dw > 1e-4) { cur.p.lerp(_dv.fromArray(dp.p), dw); cur.l.lerp(_dv.fromArray(dp.l), dw); cur.f += (dp.f - cur.f) * dw; cur.s += (dp.s - cur.s) * dw; cur.v += (dp.v - cur.v) * dw; }
    var ik = INTRO.t0 ? Math.min(1, (now - INTRO.t0) / INTRO.dur) : 1, ie = 1 - Math.pow(1 - ik, 3);
    camera.position.copy(cur.p).add(_v.set(-0.4, 0.25, 1.6).multiplyScalar(1 - ie));
    camera.position.x += mouse.x * 0.08; camera.position.y -= mouse.y * 0.04;
    camera.position.y += Math.sin(T * 0.4) * 0.008;
    camera.lookAt(cur.l); camera.fov = cur.f + (1 - ie) * 4; camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -cur.s; camera.projectionMatrix.elements[9] = -cur.v; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    compMat.uniforms.uFade.value = Math.min(1, ik * 2.2);
    frameAct(now, dt, T);
    todStep(dt);
    flameMat.uniforms.uTime.value = T; skyMat.uniforms.uTime.value = T; beamMat.uniforms.uTime.value = T; dustMat.uniforms.uTime.value = T; compMat.uniforms.uTime.value = T % 10;
    var cf = 0.85 + 0.15 * Math.sin(T * 10.3) * Math.sin(T * 6.1);
    candleLight.intensity = 2.4 * cf * TOD.candle; candleLight2.intensity = 0.9 * TOD.candle * (0.85 + 0.15 * Math.sin(T * 8.7 + 2)); standLight.intensity = 2.0 * TOD.candle * (0.86 + 0.14 * Math.sin(T * 9.1 + 1) * Math.sin(T * 5.3));
    paperLantern.rotation.y = Math.sin(T * 0.3) * 0.2; paperLantern.position.x = -3.1 + Math.sin(T * 0.5) * 0.01;
    // 1. depth for the moonbeam (and the moon's shadow, every other frame: only the doctor and the drawers move)
    if ((FR = (FR + 1) % 2) === 0) moon.shadow.needsUpdate = true;
    camera.updateMatrixWorld();
    dust.visible = false; FLAMES.forEach(function (f) { f.visible = false; }); scene.overrideMaterial = depthMat; var bg = scene.background; renderer.setRenderTarget(depthRT); renderer.setClearColor(0xffffff, 1); renderer.render(scene, camera);
    scene.overrideMaterial = null; dust.visible = true; FLAMES.forEach(function (f) { f.visible = true; });
    beamMat.uniforms.uNF.value.set(camera.near, camera.far); camera.getWorldDirection(beamMat.uniforms.uFwd.value);
    renderer.setClearColor(0x000000, 1); renderer.setRenderTarget(beamRT); renderer.render(beamScene, camera); renderer.setClearColor(0x050403, 1);
    // one soft blur over the shaft so the march reads as light, not as sand
    blurMat.uniforms.tSrc.value = beamRT.texture; blurMat.uniforms.uDir.value.set(1 / beamRT.width, 0); pass(blurMat, beamRT2);
    blurMat.uniforms.tSrc.value = beamRT2.texture; blurMat.uniforms.uDir.value.set(0, 1 / beamRT.height); pass(blurMat, beamRT);
    // 2. the scene in HDR
    renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
    // 3. bloom
    brightMat.uniforms.tSrc.value = sceneRT.texture; brightMat.uniforms.uTx.value.set(0.5 / size.w, 0.5 / size.h); pass(brightMat, lv[0][0]);
    for (var l = 0; l < 3; l++) {
      var A = lv[l][0], Bt = lv[l][1];
      blurMat.uniforms.tSrc.value = l > 0 ? lv[l - 1][0].texture : A.texture; blurMat.uniforms.uDir.value.set(1 / A.width, 0); pass(blurMat, Bt);
      blurMat.uniforms.tSrc.value = Bt.texture; blurMat.uniforms.uDir.value.set(0, 1 / A.height); pass(blurMat, A);
    }
    // 4. rays from the moon through the lattice
    var mu = skyMat.uniforms.uMoon.value; moonNdc.set(sky.position.x + (mu.x - 0.5) * 5.6, sky.position.y + (mu.y - 0.5) * 5.6, sky.position.z).project(camera);
    raysMat.uniforms.tSrc.value = lv[0][0].texture; raysMat.uniforms.uSun.value.set(moonNdc.x * 0.5 + 0.5, moonNdc.y * 0.5 + 0.5); pass(raysMat, raysRT);
    compMat.uniforms.uRays.value = 0.55 * (1 - Math.min(1, Math.max(Math.abs(moonNdc.x), Math.abs(moonNdc.y)) - 0.6));
    compMat.uniforms.tScene.value = sceneRT.texture; compMat.uniforms.tB0.value = lv[0][0].texture; compMat.uniforms.tB1.value = lv[1][0].texture; compMat.uniforms.tB2.value = lv[2][0].texture; compMat.uniforms.tRays.value = raysRT.texture; compMat.uniforms.tBeam.value = beamRT.texture;
    pass(compMat, null);
  }
  function loop(now) { raf = requestAnimationFrame(loop); if (Q.skip(now)) return; frame(now); Q.tick(now); }
  function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function kick() { if (!running) frame(performance.now()); }
  function onMove(e) {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1; mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
    if (TOD.k > 0.5 && SLEEP.k > 0.5 && !POKE.ph && HAT.g && (HAT.n = (HAT.n || 0) + 1) % 4 === 0) document.documentElement.classList.toggle("dd-poke", onHat(e));
    else if (POKE.ph || TOD.k <= 0.5) document.documentElement.classList.remove("dd-poke");
  }
  var NOPOKE = "button,a,input,textarea,select,label,summary,[role=button],[role=tab],.dd-panel,.dd-rule,.dd-card,.dd-top,.dd-dots,.dd-edge";
  function onHat(e) {
    if (e.target && e.target.closest && e.target.closest(NOPOKE)) return false;
    var r = canvas.getBoundingClientRect(); if (!r.width) return false;
    PICK.ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); PICK.ray.setFromCamera(PICK.ndc, camera);
    return PICK.ray.intersectObject(HAT.pick, false).length > 0;
  }
  function onDown(e) { if (TOD.k > 0.5 && SLEEP.k > 0.5 && !POKE.ph && onHat(e)) { poke(); document.documentElement.classList.remove("dd-poke"); } }
  function onVis() { if (document.hidden) stop(); else if (visible) start(); }
  var ro = new ResizeObserver(resize); ro.observe(canvas);
  var offQ = Q.on(function () { PR = Q.pr(); renderer.setPixelRatio(PR); resize(); });
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  WARM.on = true;
  resize();
  // fonts first, so the plaque, the labels and the case are drawn in them
  (document.fonts && document.fonts.load ? Promise.all(['150px "Ma Shan Zheng"', '27px "JetBrains Mono"', '30px "EB Garamond"'].map(function (f) { return document.fonts.load(f, "對症下藥方一二三十ABC"); })).catch(function () {}) : Promise.resolve()).then(function () {
    drawLabels(); CAB.drawPlaque(); drawCase(caseText || "Paste an error and Doctor reads it here.", ""); kick();
  });
  drawLabels(); CAB.drawPlaque();
  var disposed = false;
  warmUp().then(function () {
    if (disposed) return;
    WARM.on = false;
    INTRO.t0 = performance.now();
    if (reduce) { INTRO.t0 = 0; compMat.uniforms.uFade.value = 1; }
    if (!reduce) start(); else kick();
    if (o.onReady) o.onReady();
  });

  var PICK = { ray: new THREE.Raycaster(), ndc: new THREE.Vector2() };
  var api = {
    page: function (i, instant) {
      i = Math.max(0, Math.min(PAGES.length - 1, i | 0));
      ACT.page = i;
      if (instant || reduce) { var sp = i === 1 ? SPOT.shelf : HOME; IDLE.x = sp.x + (i === 1 && portrait ? 0.45 : 0); IDLE.z = sp.z; }
      if (instant || reduce) { CAMS.from = CAMS.to = i; CAMS.t0 = 0; kick(); return 0; }
      var nowp = performance.now(), k = CAMS.t0 ? ease(Math.min(1, (nowp - CAMS.t0) / CAMS.dur)) : 1;
      if (CAMS.t0 && k < 1) { var mid = lerpPose(poseOf(CAMS.from), poseOf(CAMS.to), k, { p: V3(0, 0, 0), l: V3(0, 0, 0) }); }
      CAMS.from = CAMS.t0 && k < 0.5 ? CAMS.from : CAMS.to; CAMS.to = i; CAMS.t0 = nowp; CAMS.dur = 1500; kick(); return 1500;
    },
    diagnose: function (ruleIndex, text, seal) { caseText = text || ""; diagnose(ruleIndex, text); if (ACT.seq) { ACT.seq.text = text; ACT.seq.seal = seal; } if (reduce) { frameAct(performance.now() + 5000, 1, 0); kick(); } },
    listen: function (on) { ACT.listen = on ? 1 : 0; },
    nod: function () { ACT.nod = PI; },
    // which drawer is under the pointer (client px), or -1
    pick: function (x, y) {
      var r = canvas.getBoundingClientRect(); if (!r.width) return -1;
      PICK.ndc.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); PICK.ray.setFromCamera(PICK.ndc, camera);
      var hit = PICK.ray.intersectObjects(DRAWERS, true)[0]; if (!hit) return -1;
      for (var o = hit.object; o; o = o.parent) if (DRAWERS.indexOf(o) >= 0) return o.userData.i;
      return -1;
    },
    hover: function (i) { ACT.hover = i == null ? -1 : i; if (i == null) DRAWERS.forEach(function (d) { if (d.userData.i !== ACT.open) { d.userData.tgt = 0; d.userData.glowT = 0; } }); kick(); },
    clear: function () { ACT.open = -1; ACT.seq = null; DRAWERS.forEach(function (d) { d.userData.tgt = 0; d.userData.glowT = 0; }); caseText = ""; drawCase("Paste an error and Doctor reads it here.", ""); kick(); },
    fadeIn: function () { compMat.uniforms.uFade.value = 1; kick(); },
    fadeOut: function (ms) { var t0 = performance.now(); return new Promise(function (res) { (function f() { var k = Math.min(1, (performance.now() - t0) / ms); compMat.uniforms.uFade.value = 1 - k; if (!running) kick(); if (k < 1) requestAnimationFrame(f); else res(); })(); }); },
    start: start, stop: stop, kick: kick,
    setVisible: function (v) { visible = v; if (v && !document.hidden && !reduce) start(); else stop(); },
    dispose: function () { offQ(); todObs.disconnect(); disposed = true; stop(); ro.disconnect(); window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerdown", onDown); document.documentElement.classList.remove("dd-poke"); document.removeEventListener("visibilitychange", onVis); bin.forEach(function (x) { if (x && x.dispose) x.dispose(); }); renderer.dispose(); },
  };
  
  return api;
}
