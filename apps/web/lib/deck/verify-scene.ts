// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
import * as THREE from "three";

/* Shipyard Verify's room: the harbour registry at night. The register lies open on the desk, the ship's certificate beside it,
   and each of the three signers sets a wax seal on it; when the proof is recorded the registrar's stamp comes down.
   Built on the Doctor room's engine (light, moonbeam, post). three.js r158 (UMD build). */
export function mountRegistry(THREE, canvas, opts) {
  var o = Object.assign({}, opts || {});
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: "high-performance" });
  var PR = Math.min(window.devicePixelRatio || 1, 1.5);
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
  // the lattice: a compass rose, sixteen rays from the clear centre to the rim, the four cardinal points drawn as
  // diamonds, and a ring of short chords between them, the harbour registry's mark
  var LAT = (function () {
    var R = WIN.r + 0.02, r2 = WIN.r2, out = [], i, a, n = 16;
    for (i = 0; i < n; i++) {
      a = i / n * 2 * PI; var r0 = i % 4 === 0 ? r2 : i % 2 ? r2 + 0.26 : r2 + 0.12;
      out.push([Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * R, Math.sin(a) * R]);
      if (i % 4 === 0) [-1, 1].forEach(function (s) { var b = a + s * 0.2, rm = r2 + (R - r2) * 0.42; out.push([Math.cos(a) * r2, Math.sin(a) * r2, Math.cos(b) * rm, Math.sin(b) * rm]); out.push([Math.cos(b) * rm, Math.sin(b) * rm, Math.cos(a) * (R - 0.02), Math.sin(a) * (R - 0.02)]); });
    }
    var rr = r2 + (R - r2) * 0.62, m = 48;
    for (i = 0; i < m; i++) { a = i / m * 2 * PI; var b2 = (i + 1) / m * 2 * PI; out.push([Math.cos(a) * rr, Math.sin(a) * rr, Math.cos(b2) * rr, Math.sin(b2) * rr]); }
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
    uniforms: { tSil: { value: skyT }, uTime: { value: 0 }, uMoon: { value: new THREE.Vector2(0.54, 0.565) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "uniform sampler2D tSil; uniform float uTime; uniform vec2 uMoon; varying vec2 vUv;\n" +
      "float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }\n" +
      "float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x), mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x), f.y); }\n" +
      "float fb(vec2 p){ float s = 0., a = .5; for(int i=0;i<5;i++){ s += a*n(p); p *= 2.03; a *= .5; } return s; }\n" +
      "void main(){ vec2 uv = vUv; vec3 c = mix(vec3(.05,.08,.16), vec3(.012,.02,.05), smoothstep(.2,1.,uv.y));\n" +
      " float d = length((uv-uMoon)*vec2(1.,1.)); c += vec3(.35,.45,.7)*exp(-d*7.)*0.9 + vec3(.5,.6,.9)*exp(-d*22.)*1.2;\n" +
      " float disc = smoothstep(.062,.056,d); float mare = fb(uv*38.+3.)*.35; c = mix(c, vec3(4.2,4.3,4.6)*(1.-mare), disc);\n" +
      " float cl = smoothstep(.45,.85, fb(vec2(uv.x*3.+uTime*.012, uv.y*7.))); c = mix(c, c*.35 + vec3(.06,.07,.1)*(1.+3.*exp(-d*6.)), cl*.8*smoothstep(.35,.6,uv.y));\n" +
      " float st = step(.9975, h(floor(uv*420.))) * smoothstep(.4,.9,uv.y) * (1.-disc); c += st*vec3(1.5);\n" +
      " vec4 s = texture2D(tSil, uv); c = mix(c, vec3(.004,.005,.01), s.a*(1.-s.r)); c += s.rgb*s.r*3.;\n" +
      " gl_FragColor = vec4(c,1.);" + OUT + "}",
    depthWrite: true, fog: false,
  }));
  var sky = mesh(geo(new THREE.PlaneGeometry(5.6, 5.6)), skyMat, WIN.x + 0.3, WIN.y + 0.2, RM.z0 - 2.4, room, true);

  /* ---- the shelves to the left of the window: the registers, one ledger for every season of the harbour ---- */
  var SH = { x0: -5.6, x1: -2.15, z: RM.z0 + 0.25, y: [0.08, 0.95, 1.75, 2.55, 3.3], d: 0.48 };
  (function () {
    var w = SH.x1 - SH.x0, cx = (SH.x0 + SH.x1) / 2;
    SH.y.forEach(function (y) { box(w, 0.05, SH.d, M.dark, cx, y, SH.z); });
    for (var x = SH.x0; x <= SH.x1 + 1e-3; x += w / 3) box(0.06, SH.y[SH.y.length - 1], SH.d, M.dark, x, SH.y[SH.y.length - 1] / 2, SH.z);
    box(w + 0.1, 0.08, SH.d + 0.06, M.dark, cx, SH.y[SH.y.length - 1] + 0.05, SH.z);
    // spines: cloth and leather, a gold band near the head and the foot
    var sc = mkCanvas(64, 256), q = sc.getContext("2d"); q.fillStyle = "#fff"; q.fillRect(0, 0, 64, 256);
    q.fillStyle = "rgba(0,0,0,.25)"; for (var k = 0; k < 400; k++) q.fillRect(Math.random() * 64, Math.random() * 256, 1, 2);
    q.fillStyle = "#e0b060"; [26, 34, 214, 222].forEach(function (y) { q.fillRect(0, y, 64, 3); }); q.fillRect(14, 90, 36, 46);
    q.fillStyle = "rgba(0,0,0,.35)"; q.fillRect(0, 0, 5, 256); q.fillRect(59, 0, 5, 256);
    var spM = std({ map: texOf(sc, true), roughness: 0.62 });
    var r = rnd(19), books = [];
    for (var s = 0; s < SH.y.length - 1; s++) for (var b = 0; b < 3; b++) {
      var bx0 = SH.x0 + b * w / 3 + 0.06, bx1 = bx0 + w / 3 - 0.12, y0 = SH.y[s] + 0.025, xx = bx0, top = SH.y[s + 1] - SH.y[s] - 0.1;
      if ((s * 3 + b) % 5 === 3) { // a stack lying flat
        for (var f = 0; f < 5; f++) books.push([bx0 + 0.32 + (r() - 0.5) * 0.04, y0 + 0.03 + f * 0.062, SH.z, 0.5, 0.058, 0.34, 1, r()]);
        xx = bx0 + 0.62;
      }
      while (xx < bx1 - 0.04) {
        var t = 0.04 + r() * 0.05, h = top * (0.62 + r() * 0.3), lean = xx > bx1 - 0.2 && r() < 0.5 ? 0.18 : 0;
        books.push([xx + t / 2, y0 + h / 2, SH.z + (r() - 0.5) * 0.04, t, h, 0.3 + r() * 0.08, 0, r(), lean]); xx += t + 0.004;
        if (r() < 0.06) xx += 0.12;
      }
    }
    var im = new THREE.InstancedMesh(BOX, spM, books.length), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    var hues = [0x5a1a10, 0x2a1a12, 0x1e2a3a, 0x3a2a14, 0x4a3418, 0x18261c, 0x6a2a14];
    books.forEach(function (it, i) {
      qq.setFromEuler(e.set(0, it[6] ? 1.57 + (it[7] - 0.5) * 0.2 : 0, it[8] ? -it[8] : 0));
      m4.compose(V3(it[0], it[1], it[2]), qq, it[6] ? V3(it[5], it[4], it[3]) : V3(it[3], it[4], it[5])); im.setMatrixAt(i, m4);
      im.setColorAt(i, col.setHex(hues[Math.floor(it[7] * hues.length)]).multiplyScalar(1.6));
    });
    im.castShadow = im.receiveShadow = true; room.add(im);
  })();

  /* ---- the rack of certificates: a pigeonhole for every proof, rolled and tied ---- */
  var CAB = { x0: 2.15, x1: 5.95, z: RM.z0, d: 0.56, yd0: 0.84, yd1: 2.34, top: 2.62, cols: 7, rows: 4 };
  (function () {
    var g = new THREE.Group(); room.add(g);
    var W = CAB.x1 - CAB.x0, cx = (CAB.x0 + CAB.x1) / 2, zf = CAB.z + CAB.d, side = 0.07, sep = 0.04;
    box(W, CAB.top, 0.04, M.cab, cx, CAB.top / 2, CAB.z + 0.02, g);
    [CAB.x0 + side / 2, CAB.x1 - side / 2].forEach(function (x) { box(side, CAB.top, CAB.d, M.cab, x, CAB.top / 2, CAB.z + CAB.d / 2, g); });
    box(W + 0.16, 0.07, CAB.d + 0.1, M.cab, cx, CAB.top + 0.035, CAB.z + CAB.d / 2 + 0.03, g);
    box(W + 0.24, 0.05, CAB.d + 0.16, M.cab, cx, CAB.top + 0.095, CAB.z + CAB.d / 2 + 0.05, g);
    box(W + 0.04, 0.12, CAB.d + 0.02, M.dark, cx, 0.06, CAB.z + CAB.d / 2, g);
    var gx = (W - 2 * side - (CAB.cols - 1) * sep) / CAB.cols, gy = (CAB.yd1 - CAB.yd0 - (CAB.rows - 1) * sep) / CAB.rows;
    for (var c = 1; c < CAB.cols; c++) box(sep, CAB.yd1 - CAB.yd0, CAB.d - 0.02, M.cab, CAB.x0 + side + c * (gx + sep) - sep / 2, (CAB.yd0 + CAB.yd1) / 2, CAB.z + CAB.d / 2, g);
    for (var rr = 0; rr <= CAB.rows; rr++) box(W - 2 * side, sep, CAB.d - 0.02, M.cab, cx, CAB.yd0 - sep / 2 + rr * (gy + sep), CAB.z + CAB.d / 2, g);
    box(W - 2 * side, 0.04, CAB.d - 0.02, M.cab, cx, CAB.top - 0.02, CAB.z + CAB.d / 2, g);
    // the counter below: two doors with brass plates
    var dh = CAB.yd0 - 0.12 - sep - 0.04;
    [-1, 1].forEach(function (s) {
      var dw = (W - 2 * side) / 2 - 0.02, dx = cx + s * (dw / 2 + 0.01);
      box(dw, dh, 0.04, M.cab, dx, 0.12 + dh / 2 + 0.02, zf - 0.02, g);
      box(dw - 0.14, dh - 0.14, 0.012, M.dark, dx, 0.12 + dh / 2 + 0.02, zf + 0.002, g);
      box(0.05, 0.16, 0.012, M.brass, cx + s * 0.06, 0.12 + dh / 2 + 0.02, zf + 0.008, g);
    });
    // rolled certificates, tied with red cord; a few cells hold a ledger lying flat instead
    var r = rnd(33), rolls = [], ties = [], flat = [];
    for (var i = 0; i < CAB.rows * CAB.cols; i++) {
      var row = Math.floor(i / CAB.cols), col = i % CAB.cols, x = CAB.x0 + side + col * (gx + sep) + gx / 2, y = CAB.yd1 - row * (gy + sep) - gy / 2, y0 = y - gy / 2;
      if (r() < 0.14) { flat.push([x, y0 + 0.03, zf - CAB.d / 2]); continue; }
      var n = 3 + Math.floor(r() * 5);
      for (var k = 0; k < n; k++) {
        var lay = k < 3 ? 0 : 1, px = x + (k % 3 - 1) * 0.105 + (r() - 0.5) * 0.02, py = y0 + 0.04 + lay * 0.07, ln = 0.36 + r() * 0.12;
        if (lay) px = x + (k - 3.5) * 0.1;
        rolls.push([px, py, zf - ln / 2 - 0.02 + (r() - 0.5) * 0.04, ln, r()]);
        ties.push([px, py, zf - 0.12 - r() * 0.05]);
      }
    }
    var rollG = geo(new THREE.CylinderGeometry(0.034, 0.034, 1, 14)), rollM = std({ map: paperT, color: 0xe2d0a6, roughness: 0.85 });
    var tieG = geo(new THREE.TorusGeometry(0.036, 0.006, 6, 18)), tieM = std({ color: 0x8a1a0c, roughness: 0.7 });
    var im = new THREE.InstancedMesh(rollG, rollM, rolls.length), it = new THREE.InstancedMesh(tieG, tieM, ties.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    rolls.forEach(function (a, j) { q.setFromEuler(e.set(PI / 2, 0, (a[4] - 0.5) * 0.12)); m4.compose(V3(a[0], a[1], a[2]), q, V3(1, a[3], 1)); im.setMatrixAt(j, m4); });
    ties.forEach(function (a, j) { q.identity(); m4.compose(V3(a[0], a[1], a[2]), q, V3(1, 1, 1)); it.setMatrixAt(j, m4); });
    im.castShadow = im.receiveShadow = it.receiveShadow = true; g.add(im); g.add(it);
    flat.forEach(function (f) { box(gx - 0.08, 0.05, CAB.d - 0.12, std({ color: 0x3a1a10, roughness: 0.6 }), f[0], f[1], f[2], g); });
    // a carved plaque above: 船舶登記, "the registry of ships"
    var pc = mkCanvas(1024, 256);
    var plaque = box(2.3, 0.56, 0.06, std({ map: texOf(pc, true), roughness: 0.5, metalness: 0.0 }), cx, 3.16, CAB.z + 0.06, g);
    CAB.drawPlaque = function () {
      var q2 = pc.getContext("2d");
      q2.fillStyle = "#3a0e08"; q2.fillRect(0, 0, 1024, 256);
      var gr = q2.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "rgba(255,200,160,.08)"); gr.addColorStop(1, "rgba(0,0,0,.3)"); q2.fillStyle = gr; q2.fillRect(0, 0, 1024, 256);
      q2.strokeStyle = "#b48a46"; q2.lineWidth = 8; q2.strokeRect(14, 14, 996, 228); q2.lineWidth = 2; q2.strokeRect(30, 30, 964, 196);
      q2.fillStyle = "#d8a84e"; q2.textAlign = "center"; q2.textBaseline = "middle"; q2.font = '150px "Ma Shan Zheng", "Noto Serif CJK SC", serif';
      q2.shadowColor = "rgba(0,0,0,.6)"; q2.shadowBlur = 6; q2.shadowOffsetY = 3;
      "船舶登記".split("").forEach(function (ch, k) { q2.fillText(ch, 512 + (k - 1.5) * 220, 134); });
      plaque.material.map.needsUpdate = true;
    };
    // a ship's bell and a brass telescope on the top
    var bell = lathe([[0, 0.2], [0.03, 0.2], [0.05, 0.17], [0.06, 0.08], [0.085, 0.01], [0.09, 0], [0, 0]], 32, M.brass, CAB.x0 + 0.6, CAB.top + 0.14, CAB.z + CAB.d / 2, g);
    var tel = cyl(0.03, 0.045, 0.9, 20, M.brass, CAB.x1 - 1.1, CAB.top + 0.2, CAB.z + CAB.d / 2, g); tel.rotation.z = PI / 2 - 0.08;
    [[-0.4, 0.04], [0.3, 0.04]].forEach(function (s) { box(0.04, 0.08, 0.12, M.dark, CAB.x1 - 1.1 + s[0], CAB.top + 0.16, CAB.z + CAB.d / 2, g); });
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
  candle(DESK.x - 1.12, deskTop, DESK.z - 0.08, 0.14, room, 0.85);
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
  var candleLight2 = new THREE.PointLight(0xff8a3a, 0.9, 0, 2); candleLight2.position.set(DESK.x - 1.12, deskTop + 0.24, DESK.z - 0.08); room.add(candleLight2);

  /* ---- the register, open on the desk: every proof is a line in it ---- */
  var LEDGER = { x: DESK.x - 0.42, z: DESK.z + 0.06, w: 0.74, d: 0.5, ry: 0.08 };
  var ledgerC = mkCanvas(1536, 1024), ledgerT = texOf(ledgerC, true), ledgerBase = (function () {
    var c = mkCanvas(1536, 1024), q = c.getContext("2d"); q.drawImage(paperCanvas(1536, 1024, 13, "#dac79c"), 0, 0);
    q.fillStyle = "rgba(0,0,0,.28)"; q.fillRect(764, 0, 8, 1024);
    var sh = q.createLinearGradient(700, 0, 836, 0); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(0.5, "rgba(60,30,10,.35)"); sh.addColorStop(1, "rgba(0,0,0,0)"); q.fillStyle = sh; q.fillRect(700, 0, 136, 1024);
    return c;
  })();
  var LROWS = 16, LROW0 = 210, LROWH = 46, ledgerRow = 11;
  function drawLedger(entry) {
    var q = ledgerC.getContext("2d"), r = rnd(8); q.drawImage(ledgerBase, 0, 0);
    for (var pg = 0; pg < 2; pg++) {
      var x0 = pg * 768 + 64, x1 = x0 + 640;
      q.fillStyle = "#5a1a0e"; q.textAlign = "left"; q.font = '600 34px "EB Garamond", Georgia, serif';
      q.fillText(pg ? "OF SHIPS AND THEIR KEEPERS" : "REGISTER", x0, 112);
      q.fillStyle = "rgba(90,26,14,.75)"; q.fillRect(x0, 130, 640, 3); q.fillRect(x0, 138, 640, 1);
      q.font = '600 19px "EB Garamond", Georgia, serif'; q.fillStyle = "rgba(60,30,14,.8)";
      ["No.", "WALLET", "LEVEL", "SEALS", "UNTIL"].forEach(function (h, i) { q.fillText(h, x0 + [0, 70, 380, 470, 560][i], 182); });
      q.strokeStyle = "rgba(120,40,20,.35)"; q.lineWidth = 1.2;
      [62, 370, 460, 550].forEach(function (cx) { q.beginPath(); q.moveTo(x0 + cx, 160); q.lineTo(x0 + cx, LROW0 + LROWS * LROWH - 20); q.stroke(); });
      for (var i = 0; i < LROWS; i++) {
        var y = LROW0 + i * LROWH; q.strokeStyle = "rgba(60,80,120,.22)"; q.beginPath(); q.moveTo(x0, y + 12); q.lineTo(x1, y + 12); q.stroke();
        var idx = pg * LROWS + i;
        if (pg === 1 && i >= ledgerRow) continue;
        // a hand-written entry: a number, a scrawled address, a level, three little seals, a date
        q.fillStyle = "rgba(40,24,14,.75)"; q.font = 'italic 22px "EB Garamond", Georgia, serif'; q.fillText(String(310 + idx), x0 + 6, y);
        q.strokeStyle = "rgba(36,22,14," + (0.5 + r() * 0.3).toFixed(2) + ")"; q.lineWidth = 2;
        q.beginPath(); var wx = x0 + 74; q.moveTo(wx, y - 4);
        for (var k = 0; k < 26; k++) { wx += 8 + r() * 3; q.lineTo(wx, y - 4 + (r() - 0.5) * 12); } q.stroke();
        q.fillText("L" + (r() < 0.7 ? 1 : 2), x0 + 400, y);
        for (var s = 0; s < 3; s++) { if (s === 2 && r() < 0.5) continue; q.fillStyle = "rgba(150,30,14,.75)"; q.beginPath(); q.arc(x0 + 486 + s * 18, y - 8, 6, 0, 2 * PI); q.fill(); }
        q.fillStyle = "rgba(40,24,14,.7)"; q.fillText((1 + Math.floor(r() * 28)) + " Jan", x0 + 568, y);
      }
    }
    if (entry) {
      var x2 = 768 + 64, y2 = LROW0 + ledgerRow * LROWH;
      q.fillStyle = "#7a1608"; q.font = 'italic 600 23px "EB Garamond", Georgia, serif'; q.fillText(String(310 + LROWS + ledgerRow), x2 + 6, y2);
      q.font = '500 21px "JetBrains Mono", ui-monospace, monospace'; q.fillText(entry.who || "", x2 + 74, y2);
      q.font = 'italic 600 23px "EB Garamond", Georgia, serif'; q.fillText(entry.level ? "L" + entry.level : "", x2 + 400, y2);
      for (var s2 = 0; s2 < (entry.seals || 0); s2++) { q.beginPath(); q.arc(x2 + 486 + s2 * 18, y2 - 8, 6, 0, 2 * PI); q.fill(); }
      if (entry.until) q.fillText(entry.until, x2 + 568, y2);
    }
    ledgerT.needsUpdate = true;
  }
  (function () {
    var g = new THREE.Group(); g.position.set(LEDGER.x, deskTop, LEDGER.z); g.rotation.y = LEDGER.ry; room.add(g); LEDGER.g = g;
    var pgG = geo(new THREE.PlaneGeometry(LEDGER.w, LEDGER.d, 32, 1)), p = pgG.attributes.position;
    for (var i = 0; i < p.count; i++) { var x = p.getX(i), u = Math.abs(x) / (LEDGER.w / 2); p.setZ(i, 0.042 * Math.sin(Math.min(1, u) * PI * 0.5) * (1 - u) * 1.6 + 0.02 * (1 - u * u) + 0.008); }
    pgG.computeVertexNormals();
    var pages = mesh(pgG, std({ map: ledgerT, roughness: 0.92 }), 0, 0.03, 0, g); pages.rotation.x = -PI / 2;
    box(LEDGER.w + 0.05, 0.03, LEDGER.d + 0.04, std({ color: 0x3a1008, roughness: 0.55, map: darkT }), 0, 0.015, 0, g);
    // the page block under the open pages, and a ribbon
    box(LEDGER.w - 0.02, 0.022, LEDGER.d - 0.01, M.paper, 0, 0.036, 0, g);
    var rib = box(0.018, 0.002, 0.2, std({ color: 0x9a1a0c, roughness: 0.6 }), 0.02, 0.006, LEDGER.d / 2 + 0.08, g); rib.rotation.y = 0.2;
    // a warm line of light that finds the wallet's row
    var hl = mesh(geo(new THREE.PlaneGeometry(0.31, 0.024)), keep(new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })), LEDGER.w / 4 - 0.004, 0.068, -LEDGER.d / 2 + (LROW0 + ledgerRow * LROWH - 8) / 1024 * LEDGER.d, g, true);
    hl.rotation.x = -PI / 2; LEDGER.hl = hl;
  })();

  /* ---- the certificate: what the wallet gets, with a place for each signer's seal ---- */
  var CERT = { x: DESK.x + 0.32, z: DESK.z + 0.1, w: 0.36, h: 0.48, ry: -0.14 };
  var certC = mkCanvas(768, 1024), certT = texOf(certC, true), certBase = paperCanvas(768, 1024, 29, "#e2d1a8");
  var SEALUV = [[0.24, 0.815], [0.5, 0.815], [0.76, 0.815]], STAMPUV = [0.72, 0.58];
  var certData = {};
  function drawCert(d) {
    d = d || certData; certData = d;
    var q = certC.getContext("2d"); q.drawImage(certBase, 0, 0);
    q.strokeStyle = "rgba(150,34,16,.8)"; q.lineWidth = 6; q.strokeRect(30, 30, 708, 964); q.strokeStyle = "rgba(170,130,60,.9)"; q.lineWidth = 2; q.strokeRect(44, 44, 680, 936);
    [[44, 44], [724, 44], [44, 980], [724, 980]].forEach(function (c) { q.fillStyle = "rgba(150,34,16,.85)"; q.beginPath(); q.arc(c[0], c[1], 9, 0, 2 * PI); q.fill(); });
    q.textAlign = "center"; q.fillStyle = "#5a1a0e"; q.font = '600 28px "EB Garamond", Georgia, serif'; q.fillText("HARBOUR OF ME NETWORK", 384, 112);
    q.fillStyle = "#24160e"; q.font = '600 62px "EB Garamond", Georgia, serif'; q.fillText("Certificate", 384, 190);
    q.font = 'italic 30px "EB Garamond", Georgia, serif'; q.fillStyle = "#3a2618"; q.fillText("of a real person behind this wallet", 384, 236);
    q.fillStyle = "rgba(150,34,16,.7)"; q.fillRect(184, 262, 400, 2);
    q.textAlign = "left"; q.font = '600 19px "EB Garamond", Georgia, serif'; q.fillStyle = "rgba(90,40,20,.85)";
    var rows = [["WALLET", d.who || "awaiting a wallet"], ["ME ID", d.level ? "Level " + d.level + (d.level >= 2 ? ", Advanced" : ", Real person") : "not yet read"], ["VALID UNTIL", d.until || "set when recorded"], ["ASKED BY", d.app || "any Solidity app"]];
    rows.forEach(function (rw, i) {
      var y = 330 + i * 92; q.font = '600 19px "EB Garamond", Georgia, serif'; q.fillStyle = "rgba(90,40,20,.85)"; q.fillText(rw[0], 92, y);
      q.font = (i === 0 ? '500 27px "JetBrains Mono", ui-monospace, monospace' : 'italic 34px "EB Garamond", Georgia, serif'); q.fillStyle = "#24160e"; q.fillText(rw[1], 92, y + 40);
      q.fillStyle = "rgba(90,40,20,.25)"; q.fillRect(92, y + 56, 584, 1);
    });
    q.textAlign = "center"; q.font = '600 17px "EB Garamond", Georgia, serif';
    ["RENDER", "CLOUDFLARE", "VERCEL"].forEach(function (n, i) {
      var cx = SEALUV[i][0] * 768, cy = SEALUV[i][1] * 1024;
      q.strokeStyle = "rgba(120,40,20,.45)"; q.lineWidth = 2; q.setLineDash([5, 5]); q.beginPath(); q.arc(cx, cy, 60, 0, 2 * PI); q.stroke(); q.setLineDash([]);
      q.fillStyle = "rgba(90,40,20,.85)"; q.fillText(n, cx, cy + 92);
    });
    q.font = 'italic 22px "EB Garamond", Georgia, serif'; q.fillStyle = "#3a2618"; q.fillText("Two of three seals make it good.", 384, 960);
    if (d.stamped) {
      q.save(); q.translate(STAMPUV[0] * 768, STAMPUV[1] * 1024); q.rotate(-0.12); q.globalAlpha = 0.9;
      q.fillStyle = "rgba(170,28,14,.9)"; q.fillRect(-82, -82, 164, 164); q.fillStyle = "#efdcb6"; q.fillRect(-71, -71, 142, 142); q.fillStyle = "rgba(170,28,14,.94)"; q.fillRect(-64, -64, 128, 128);
      q.fillStyle = "#efdcb6"; q.textBaseline = "middle"; q.font = '54px "Ma Shan Zheng", "Noto Serif CJK SC", serif'; q.fillText("登", -28, -26); q.fillText("記", 28, -26);
      q.font = '600 17px "EB Garamond", Georgia, serif'; q.fillText("ME TESTNET", 0, 34); q.restore();
    }
    certT.needsUpdate = true;
  }
  var certG = new THREE.Group(); certG.position.set(CERT.x, deskTop + 0.004, CERT.z); certG.rotation.y = CERT.ry; room.add(certG);
  var certSheet = mesh(geo(new THREE.PlaneGeometry(CERT.w, CERT.h)), std({ map: certT, roughness: 0.88, emissive: 0xffd8a0, emissiveMap: certT, emissiveIntensity: 0 }), 0, 0, 0, certG);
  certSheet.rotation.x = -PI / 2; certSheet.castShadow = false;
  function onCert(u, v, y, out) { return out.set((u - 0.5) * CERT.w, y, (v - 0.5) * CERT.h); }
  // the three seals: dull until a signer is asked, then red wax that glows as it sets
  var SEALS = [];
  (function () {
    var waxG = geo(new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.039, 0.003], [0.04, 0.008], [0.034, 0.012], [0.022, 0.013], [0, 0.011]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 28));
    var ringG = geo(new THREE.TorusGeometry(0.018, 0.0022, 6, 28)), tmp = V3(0, 0, 0);
    for (var i = 0; i < 3; i++) {
      var m = std({ color: 0x6e1208, roughness: 0.3, metalness: 0.05, emissive: 0xc8300e, emissiveIntensity: 0 });
      var g = new THREE.Group(); onCert(SEALUV[i][0], SEALUV[i][1], 0.001, tmp); g.position.copy(tmp); certG.add(g);
      var w = mesh(waxG, m, 0, 0, 0, g); var rg = mesh(ringG, m, 0, 0.0125, 0, g); rg.rotation.x = PI / 2;
      g.rotation.y = i * 1.3; g.scale.setScalar(0.001);
      SEALS.push({ g: g, m: m, st: "idle", k: 0, glow: 0, t0: 0 });
    }
  })();
  var sealLight = new THREE.PointLight(0xff6a30, 0, 1.2, 2); certG.add(sealLight); sealLight.position.set(0, 0.12, (SEALUV[1][1] - 0.5) * CERT.h);
  // the brass stamp on its ink pad, which comes down once the proof is recorded
  var STAMP = { home: V3(DESK.x + 0.7, deskTop, DESK.z + 0.32), t0: 0, done: false };
  (function () {
    box(0.15, 0.022, 0.11, M.dark, STAMP.home.x, deskTop + 0.011, STAMP.home.z);
    box(0.13, 0.004, 0.09, std({ color: 0x6a0e06, roughness: 0.8 }), STAMP.home.x, deskTop + 0.024, STAMP.home.z).castShadow = false;
    var g = new THREE.Group(); room.add(g); STAMP.g = g;
    box(0.07, 0.028, 0.07, M.brass, 0, 0.014, 0, g);
    lathe([[0, 0], [0.03, 0], [0.018, 0.03], [0.012, 0.07], [0.02, 0.1], [0.028, 0.13], [0.02, 0.16], [0, 0.165]], 24, std({ color: 0x3a1a0c, roughness: 0.4, map: darkT }), 0, 0.028, 0, g);
    STAMP.rest = V3(STAMP.home.x, deskTop + 0.026, STAMP.home.z); g.position.copy(STAMP.rest);
  })();
  var stampFlash = new THREE.PointLight(0xffb070, 0, 1.4, 2); room.add(stampFlash);
  // ink, a quill, and the ship this certificate is for: a model junk on a stand
  (function () {
    var x = DESK.x - 1.0, z = DESK.z + 0.28;
    lathe([[0, 0], [0.045, 0], [0.05, 0.02], [0.048, 0.05], [0.025, 0.06], [0.02, 0.075], [0, 0.075]], 24, phys({ color: 0x101820, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9 }), x, deskTop, z);
    var quill = new THREE.Group(); quill.position.set(x + 0.01, deskTop + 0.06, z); quill.rotation.set(0.15, 0.4, -0.55); room.add(quill);
    cyl(0.0025, 0.0015, 0.3, 6, std({ color: 0xd8c8a8, roughness: 0.6 }), 0, 0.15, 0, quill);
    var vane = mesh(geo(new THREE.PlaneGeometry(0.045, 0.22)), std({ color: 0xe8dcc8, roughness: 0.8, side: THREE.DoubleSide }), 0.012, 0.19, 0, quill); vane.rotation.y = 0.3;
  })();
  // the patient: a model junk on a stand
  (function () {
    var g = new THREE.Group(); g.position.set(DESK.x - 0.86, deskTop + 0.06, DESK.z - 0.34); g.rotation.y = 0.35; g.scale.setScalar(0.9); room.add(g);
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
  /* ================= light ================= */
  var hemi = new THREE.HemisphereLight(0x3a4a70, 0x1a0e08, 0.32); scene.add(hemi);
  var MOON = { to: V3(DESK.x + 0.4, 0, DESK.z + 1.4) }; MOON.from = V3(WIN.x, WIN.y, RM.z0 - 0.17).sub(MOON.to).multiplyScalar(1.8).add(V3(WIN.x, WIN.y, RM.z0 - 0.17));
  var moon = new THREE.SpotLight(0x9ab4ff, 320, 0, 0.26, 0.5, 2);
  moon.position.copy(MOON.from); moon.target.position.copy(MOON.to); room.add(moon); room.add(moon.target);
  moon.castShadow = true; moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.camera.near = 4; moon.shadow.camera.far = 22; moon.shadow.bias = -0.0003; moon.shadow.normalBias = 0.015;
  var fill = new THREE.PointLight(0xff8a50, 1.1, 0, 2); fill.position.set(-1.6, 2.2, 2.4); room.add(fill);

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
      " float fall = exp(-distance(p, uWin)*.24); float nz = .55 + .45*n3(p*2.3 + vec3(0., uTime*.06, uTime*.04)); return m*fall*nz; }\n" +
      "void main(){ vec3 ro = cameraPosition, rd = normalize(vW - ro); vec3 inv = 1./rd; vec3 a0 = (uBMin-ro)*inv, a1 = (uBMax-ro)*inv; vec3 tn = min(a0,a1), tx = max(a0,a1);\n" +
      " float a = max(max(tn.x,tn.y),max(tn.z,0.)), b = min(min(tx.x,tx.y),tx.z);\n" +
      " vec2 suv = gl_FragCoord.xy/uRes; float vz = perspectiveDepthToViewZ(unpackRGBAToDepth(texture2D(tDepth, suv)), uNF.x, uNF.y); b = min(b, -vz/max(dot(rd,uFwd),1e-3));\n" +
      " if (b <= a) discard; float st = (b-a)/28., j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)) + uTime*7.)*43758.5453)*st, acc = 0.;\n" +
      " for (int i = 0; i < 28; i++) acc += dens(ro + rd*(a + j + st*float(i)));\n" +
      " gl_FragColor = vec4(uCol*acc*st*uAmt, 1.); }",
    side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  var beamScene = new THREE.Scene(), beamRT = keep(new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false }));
  var beam = new THREE.Mesh(BOX, beamMat); beam.position.copy(BMIN).add(BMAX).multiplyScalar(0.5); beam.scale.copy(BMAX).sub(BMIN); beam.frustumCulled = false; beamScene.add(beam);

  // dust in the beam
  var DN = 900, dpos = new Float32Array(DN * 3), dph = new Float32Array(DN), dr = rnd(4);
  for (var di = 0; di < DN; di++) { dpos[di * 3] = BMIN.x + dr() * (BMAX.x - BMIN.x); dpos[di * 3 + 1] = BMIN.y + dr() * (BMAX.y - BMIN.y); dpos[di * 3 + 2] = BMIN.z + dr() * (BMAX.z - BMIN.z); dph[di] = dr(); }
  var dg = geo(new THREE.BufferGeometry()); dg.setAttribute("position", new THREE.BufferAttribute(dpos, 3)); dg.setAttribute("aPh", new THREE.BufferAttribute(dph, 1));
  var dustMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uL: beamMat.uniforms.uL, uWin: beamMat.uniforms.uWin, uR: beamMat.uniforms.uR, uBMin: { value: BMIN }, uBMax: { value: BMAX }, uPx: { value: 1 } },
    vertexShader: "attribute float aPh; uniform float uTime; uniform vec3 uL; uniform vec3 uWin; uniform float uR; uniform vec3 uBMin; uniform vec3 uBMax; uniform float uPx; varying float vA;\n" +
      "void main(){ vec3 p = position; vec3 sz = uBMax - uBMin; p.y = uBMin.y + mod(p.y - uBMin.y - uTime*(.02 + aPh*.03), sz.y); p.x += sin(uTime*.3 + aPh*30.)*.08; p.z += cos(uTime*.23 + aPh*20.)*.08;\n" +
      " vec3 d = p - uL; float t = (uWin.z - uL.z)/d.z; vec2 q = (uL + d*t).xy - uWin.xy; float inb = smoothstep(uR, uR*.8, length(q)) * step(uWin.z+.2, p.z);\n" +
      " vA = inb * (.35 + .65*fract(aPh*7.31 + uTime*.15)) * exp(-distance(p, uWin)*.2); vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uPx*(1.2 + aPh*1.6)*(2.6/ -mv.z); }",
    fragmentShader: "varying float vA; void main(){ vec2 c = gl_PointCoord - .5; float a = smoothstep(.5,.1,length(c))*vA; gl_FragColor = vec4(vec3(.75,.85,1.)*2.2*a, a); }",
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
  var compMat = post("uniform vec2 uTx; uniform float uSharp; uniform sampler2D tScene; uniform sampler2D tB0; uniform sampler2D tB1; uniform sampler2D tB2; uniform sampler2D tRays; uniform sampler2D tBeam; uniform float uBloom; uniform float uRays; uniform float uTime; uniform vec2 uAsp; uniform float uFade; varying vec2 vUv;\n" +
    "float hh(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }\n" +
    "void main(){ vec3 c = texture2D(tScene, vUv).rgb;\n" +
    " vec3 nb = texture2D(tScene, vUv+vec2(uTx.x,0.)).rgb + texture2D(tScene, vUv-vec2(uTx.x,0.)).rgb + texture2D(tScene, vUv+vec2(0.,uTx.y)).rgb + texture2D(tScene, vUv-vec2(0.,uTx.y)).rgb;\n" +
    " c = max(c + clamp((c - nb*0.25)*uSharp, vec3(-0.1), vec3(0.1)), vec3(0.));\n" +
    " c += (texture2D(tB0, vUv).rgb*0.45 + texture2D(tB1, vUv).rgb*0.65 + texture2D(tB2, vUv).rgb*0.9) * uBloom;\n" +
    " c += texture2D(tRays, vUv).rgb * uRays + texture2D(tBeam, vUv).rgb;\n" +
    " float v = smoothstep(1.25, 0.25, length((vUv-0.5)*uAsp)); c *= mix(0.42, 1.0, v); c *= uFade;\n" +
    " gl_FragColor = vec4(c, 1.);" + OUT + " gl_FragColor.rgb += (hh(vUv*1000.+uTime) - 0.5) * 0.018; }",
    { tScene: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tRays: { value: null }, tBeam: { value: null }, uBloom: { value: 0.42 }, uTx: { value: new THREE.Vector2(1e-3, 1e-3) }, uSharp: { value: 0.4 }, uRays: { value: 0.5 }, uTime: { value: 0 }, uAsp: { value: new THREE.Vector2(1.3, 1) }, uFade: { value: 0 } });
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
  // one pose for each step of the flow: the room, the register, the certificate, the seals, the stamp, the certificate done
  var PAGES = [
    { p: [0.4, 1.65, 1.15], l: [1.15, 0.98, -2.0], f: 43, s: 0.42, v: 0 },
    { p: [0.55, 1.62, -0.25], l: [0.1, 0.82, -1.45], f: 40, s: 0.38, v: 0 },
    { p: [0.55, 1.75, 0.15], l: [0.82, 0.8, -1.45], f: 38, s: 0.4, v: 0 },
    { p: [0.7, 1.45, -0.25], l: [0.9, 0.8, -1.38], f: 36, s: 0.4, v: 0 },
    { p: [1.05, 1.62, 0.05], l: [1.05, 0.82, -1.38], f: 40, s: 0.4, v: 0 },
    { p: [0.6, 1.62, -0.05], l: [0.88, 0.8, -1.42], f: 40, s: 0.4, v: 0 },
  ];
  var PORT = [
    { p: [0.7, 1.9, 2.4], l: [0.7, 1.4, -2.4], f: 60, s: 0, v: 0.5 },
    { p: [0.15, 1.9, -0.15], l: [0.15, 0.82, -1.45], f: 52, s: 0, v: 0.45 },
    { p: [0.87, 1.85, -0.2], l: [0.87, 0.8, -1.4], f: 50, s: 0, v: 0.45 },
    { p: [0.88, 1.6, -0.45], l: [0.88, 0.8, -1.3], f: 48, s: 0, v: 0.45 },
    { p: [1.05, 1.8, -0.2], l: [1.05, 0.8, -1.35], f: 52, s: 0, v: 0.45 },
    { p: [0.87, 1.85, -0.2], l: [0.87, 0.8, -1.4], f: 50, s: 0, v: 0.45 },
  ];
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
    sceneRT.setSize(pw, ph); depthRT.setSize(Math.floor(pw / 2), Math.floor(ph / 2)); beamRT.setSize(Math.floor(pw / 2), Math.floor(ph / 2));
    for (var i = 0; i < 3; i++) { var d = Math.pow(2, i + 1); lv[i][0].setSize(Math.max(1, Math.floor(pw / d)), Math.max(1, Math.floor(ph / d))); lv[i][1].setSize(Math.max(1, Math.floor(pw / d)), Math.max(1, Math.floor(ph / d))); }
    raysRT.setSize(Math.floor(pw / 4), Math.floor(ph / 4));
    compMat.uniforms.uTx.value.set(1 / pw, 1 / ph); compMat.uniforms.uAsp.value.set(w / h, 1);
    beamMat.uniforms.uRes.value.set(Math.floor(pw / 2), Math.floor(ph / 2)); dustMat.uniforms.uPx.value = ph / 900 * 3.0;
    camera.aspect = w / h;
    kick();
  }

  /* ================= the registry's acting ================= */
  // the seals, the register's line, the certificate's glow and the stamp follow the flow on the page
  var ACT = { ledger: 0, ledgerT: 0, cert: 0, certT: 0 };
  function damp(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }
  function sm(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  var _s = V3(0, 0, 0), _a = V3(0, 0, 0), _b = V3(0, 0, 0), _v = V3(0, 0, 0);
  var WAX = new THREE.Color(0x6e1208), COLD = new THREE.Color(0x221c1a);
  function frameAct(now, dt, T) {
    var lightSum = 0;
    SEALS.forEach(function (s, i) {
      var e = (now - s.t0) / 1000, sc = 0.001, gl = 0, cold = 0;
      if (s.st === "ask") { sc = 0.42; gl = 0.08 + 0.08 * Math.sin(T * 4 + i * 1.7); cold = 0.85; }
      else if (s.st === "ok") { sc = e < 0.35 ? 1.05 - e / 0.35 * 0.35 : 0.7; gl = e < 0.2 ? 1.2 : 0.12 + 1.08 * Math.exp(-(e - 0.2) * 2.6); }
      else if (s.st === "bad") { sc = 0.6; gl = 0; cold = 1; }
      s.k = damp(s.k, sc, s.st === "ok" && e < 0.35 ? 30 : 7, dt); s.glow = damp(s.glow, gl, 9, dt); s.cold = damp(s.cold || 0, cold, 5, dt);
      s.g.scale.setScalar(Math.max(0.001, s.k)); s.m.emissiveIntensity = s.glow; s.m.color.copy(WAX).lerp(COLD, s.cold);
      lightSum += s.glow;
    });
    sealLight.intensity = lightSum * 0.12;
    ACT.ledger = damp(ACT.ledger, ACT.ledgerT, 3, dt); LEDGER.hl.material.opacity = ACT.ledger * (0.32 + 0.08 * Math.sin(T * 2.4));
    ACT.cert = damp(ACT.cert, ACT.certT, 2, dt); certSheet.material.emissiveIntensity = ACT.cert * (0.035 + 0.012 * Math.sin(T * 1.7));
    // the stamp: up off the pad, over the certificate, down, and home again
    if (STAMP.t0) {
      var t = (now - STAMP.t0) / 1000, home = STAMP.rest, spot = certG.localToWorld(onCert(STAMPUV[0], STAMPUV[1], 0.004, _s)), up = 0.24;
      _a.copy(home); _b.copy(spot);
      var p = STAMP.g.position;
      if (t < 0.45) p.copy(home).setY(home.y + up * sm(0, 0.45, t));
      else if (t < 1.0) { p.copy(home).lerp(_b, sm(0.45, 1.0, t)); p.y = home.y + up + (spot.y - home.y) * sm(0.45, 1.0, t); }
      else if (t < 1.16) { p.copy(_b); p.y = spot.y + up * (1 - sm(1.0, 1.16, t)); }
      else if (t < 1.55) { p.copy(_b); if (!STAMP.done) { STAMP.done = true; certData.stamped = true; drawCert(); stampFlash.position.copy(_b).setY(_b.y + 0.1); stampFlash.intensity = 0.5; } }
      else if (t < 1.95) { p.copy(_b); p.y = spot.y + up * sm(1.55, 1.95, t); }
      else if (t < 2.6) { p.copy(_b).lerp(home, sm(1.95, 2.6, t)); p.y = spot.y + up + (home.y - spot.y) * sm(1.95, 2.6, t); }
      else if (t < 2.9) p.copy(home).setY(home.y + up * (1 - sm(2.6, 2.9, t)));
      else { p.copy(home); STAMP.t0 = 0; }
      STAMP.g.rotation.y = Math.sin(Math.min(1, t / 2.9) * PI) * 0.12;
    }
    stampFlash.intensity = damp(stampFlash.intensity, 0, 2.5, dt);
  }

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
    var ik = INTRO.t0 ? Math.min(1, (now - INTRO.t0) / INTRO.dur) : 1, ie = 1 - Math.pow(1 - ik, 3);
    camera.position.copy(cur.p).add(_v.set(-0.4, 0.25, 1.6).multiplyScalar(1 - ie));
    camera.position.x += mouse.x * 0.08; camera.position.y -= mouse.y * 0.04;
    camera.position.y += Math.sin(T * 0.4) * 0.008;
    camera.lookAt(cur.l); camera.fov = cur.f + (1 - ie) * 4; camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -cur.s; camera.projectionMatrix.elements[9] = -cur.v; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    compMat.uniforms.uFade.value = Math.min(1, ik * 2.2);
    frameAct(now, dt, T);
    flameMat.uniforms.uTime.value = T; skyMat.uniforms.uTime.value = T; beamMat.uniforms.uTime.value = T; dustMat.uniforms.uTime.value = T; compMat.uniforms.uTime.value = T % 10;
    var cf = 0.85 + 0.15 * Math.sin(T * 10.3) * Math.sin(T * 6.1);
    candleLight.intensity = 2.4 * cf; candleLight2.intensity = 0.9 * (0.85 + 0.15 * Math.sin(T * 8.7 + 2)); standLight.intensity = 2.0 * (0.86 + 0.14 * Math.sin(T * 9.1 + 1) * Math.sin(T * 5.3));
    paperLantern.rotation.y = Math.sin(T * 0.3) * 0.2; paperLantern.position.x = -3.1 + Math.sin(T * 0.5) * 0.01;
    // 1. depth for the moonbeam (and the moon's shadow, every other frame: only the doctor and the drawers move)
    if ((FR = (FR + 1) % 2) === 0) moon.shadow.needsUpdate = true;
    camera.updateMatrixWorld();
    dust.visible = false; FLAMES.forEach(function (f) { f.visible = false; }); scene.overrideMaterial = depthMat; var bg = scene.background; renderer.setRenderTarget(depthRT); renderer.setClearColor(0xffffff, 1); renderer.render(scene, camera);
    scene.overrideMaterial = null; dust.visible = true; FLAMES.forEach(function (f) { f.visible = true; });
    beamMat.uniforms.uNF.value.set(camera.near, camera.far); camera.getWorldDirection(beamMat.uniforms.uFwd.value);
    renderer.setClearColor(0x000000, 1); renderer.setRenderTarget(beamRT); renderer.render(beamScene, camera); renderer.setClearColor(0x050403, 1);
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
  function loop(now) { raf = requestAnimationFrame(loop); frame(now); }
  function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function kick() { if (!running) frame(performance.now()); }
  function onMove(e) { mouse.tx = (e.clientX / window.innerWidth) * 2 - 1; mouse.ty = (e.clientY / window.innerHeight) * 2 - 1; }
  function onVis() { if (document.hidden) stop(); else if (visible) start(); }
  var ro = new ResizeObserver(resize); ro.observe(canvas);
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  WARM.on = true;
  resize();
  // fonts first, so the plaque, the register and the certificate are drawn in them
  (document.fonts && document.fonts.load ? Promise.all(['150px "Ma Shan Zheng"', '27px "JetBrains Mono"', '30px "EB Garamond"', 'italic 30px "EB Garamond"'].map(function (f) { return document.fonts.load(f, "船舶登記ABC"); })).catch(function () {}) : Promise.resolve()).then(function () {
    CAB.drawPlaque(); drawCert(); drawLedger(ACT.entry); kick();
  });
  CAB.drawPlaque(); drawCert({}); drawLedger(null);
  var disposed = false;
  warmUp().then(function () {
    if (disposed) return;
    WARM.on = false;
    INTRO.t0 = performance.now();
    if (reduce) { INTRO.t0 = 0; compMat.uniforms.uFade.value = 1; }
    if (!reduce) start(); else kick();
    if (o.onReady) o.onReady();
  });

  var api = {
    // which step of the flow is showing: the camera goes to the part of the desk it is about
    step: function (i, instant) {
      i = Math.max(0, Math.min(PAGES.length - 1, i | 0));
      if (i === CAMS.to && !CAMS.t0) return 0;
      if (instant || reduce) { CAMS.from = CAMS.to = i; CAMS.t0 = 0; kick(); return 0; }
      var nowp = performance.now(), k = CAMS.t0 ? ease(Math.min(1, (nowp - CAMS.t0) / CAMS.dur)) : 1;
      CAMS.from = CAMS.t0 && k < 0.5 ? CAMS.from : CAMS.to; CAMS.to = i; CAMS.t0 = nowp; CAMS.dur = 1700; kick(); return 1700;
    },
    // the wallet's line in the register; found lights it
    ledger: function (entry, found) { drawLedger(entry || null); ACT.ledgerT = found ? 1 : 0; kick(); },
    // fields left undefined keep what the certificate already shows
    cert: function (d) { var nd = Object.assign({}, certData); for (var k in d || {}) if (d[k] !== undefined) nd[k] = d[k]; drawCert(nd); kick(); },
    // a signer's seal: "idle" (none), "ask", "ok" or "bad"
    seal: function (i, st) { var s = SEALS[i]; if (!s || s.st === st) return; s.st = st; s.t0 = performance.now(); if (reduce) { s.t0 -= 5000; frameAct(performance.now(), 1, 0); } kick(); },
    stamp: function () {
      if (STAMP.t0 || certData.stamped) return;
      if (reduce) { certData.stamped = true; drawCert(); kick(); return; }
      STAMP.done = false; STAMP.t0 = performance.now(); kick();
    },
    glow: function (on) { ACT.certT = on ? 1 : 0; kick(); },
    reset: function () { SEALS.forEach(function (s) { s.st = "idle"; }); ACT.ledgerT = 0; ACT.certT = 0; STAMP.t0 = 0; STAMP.g.position.copy(STAMP.rest); certData = {}; drawCert({}); drawLedger(null); kick(); },
    fadeIn: function () { compMat.uniforms.uFade.value = 1; kick(); },
    fadeOut: function (ms) { var t0 = performance.now(); return new Promise(function (res) { (function f() { var k = Math.min(1, (performance.now() - t0) / ms); compMat.uniforms.uFade.value = 1 - k; if (!running) kick(); if (k < 1) requestAnimationFrame(f); else res(); })(); }); },
    start: start, stop: stop, kick: kick,
    setVisible: function (v) { visible = v; if (v && !document.hidden && !reduce) start(); else stop(); },
    dispose: function () { disposed = true; stop(); ro.disconnect(); window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", onVis); bin.forEach(function (x) { if (x && x.dispose) x.dispose(); }); renderer.dispose(); },
  };
  
  return api;
}

/** Build the registry on a canvas; the page never touches three itself. */
export function startRegistry(canvas, opts) {
  return mountRegistry(THREE, canvas, opts);
}
