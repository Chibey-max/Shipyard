// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
/* The port beyond the moon gate: sky, mountains, the two banks of the harbour and one district for every section of
   the page. Built once at mount. Static parts are merged per material and district (a few draw calls each); boats and
   crane tops keep their own groups so they can move. Returns the camera stations and a per-frame update. */
export function buildPort(K) {
  var THREE = K.THREE, world = K.world, keep = K.keep, rnd = K.rnd, V3 = K.V3, mkCanvas = K.mkCanvas, texOf = K.texOf, tex = K.tex;
  var NOISE = K.NOISE, OUT = K.OUT, SUND = K.SUND, HZ = K.HZ, UDAY = K.UDAY;
  var PI = Math.PI, TAU = PI * 2, R = rnd(4242);
  var port = new THREE.Group(); world.add(port);
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rr(a, b) { return a + (b - a) * R(); }
  function rot(ry, lx, lz) { var c = Math.cos(ry), s = Math.sin(ry); return [lx * c + lz * s, -lx * s + lz * c]; }
  function HDR(r, g, b) { return [r, g, b]; }

  /* ================= textures ================= */
  function tile9(w, h, x, y, ext, draw) { for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) { var px = x + i * w, py = y + j * h; if (px + ext < 0 || px - ext > w || py + ext < 0 || py - ext > h) continue; draw(px, py); } }
  function grime(g, w, h, r, n) {
    for (var i = 0; i < n; i++) {
      var x = r() * w, y = r() * h, len = 30 + r() * h * 0.45, wd = 2 + r() * 12, gr = g.createLinearGradient(0, y, 0, y + len);
      gr.addColorStop(0, "rgba(12,8,6," + (0.12 + r() * 0.28) + ")"); gr.addColorStop(1, "rgba(12,8,6,0)");
      g.fillStyle = gr; g.fillRect(x, y, wd, len);
    }
    for (i = 0; i < n; i++) {
      var bx = r() * w, by = r() * h, br = 6 + r() * 40; g.fillStyle = "rgba(" + (r() < 0.55 ? "0,0,0," : "110,96,80,") + (0.03 + r() * 0.06) + ")";
      tile9(w, h, bx, by, br, function (px, py) { g.beginPath(); g.arc(px, py, br, 0, TAU); g.fill(); });
    }
  }
  function bricks(g, w, h, ch, cw, r, tone) {
    for (var y = 0, row = 0; y < h; y += ch, row++) for (var x = -(row % 2) * cw / 2; x < w; x += cw) {
      var t = (0.68 + r() * 0.5) * (tone || 1), burnt = r() < 0.12 ? 0.6 : 1;
      g.fillStyle = "rgb(" + ((104 + r() * 36) * t * burnt | 0) + "," + ((56 + r() * 18) * t * burnt | 0) + "," + ((40 + r() * 14) * t * burnt | 0) + ")";
      g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
    }
  }
  var brickTex = tex(512, 512, function (g, w, h) { var r = rnd(11); g.fillStyle = "#6e655a"; g.fillRect(0, 0, w, h); bricks(g, w, h, 16, 44, r); grime(g, w, h, r, 60); }, true);
  brickTex.repeat.set(0.25, 0.25);

  function arch(g, cx, top, w, h, fill) { var r0 = w / 2; g.beginPath(); g.moveTo(cx - r0, top + h); g.lineTo(cx - r0, top + r0); g.arc(cx, top + r0, r0, PI, 0); g.lineTo(cx + r0, top + h); g.closePath(); g.fillStyle = fill; g.fill(); }
  // 16 x 8 units, four bays of 4, two storeys of 4. kind 0: brick with arched windows; 1: lime plaster with shutters
  function facade(kind) {
    var W = 1024, H = 512, cv = mkCanvas(W, H), g = cv.getContext("2d"), ev = mkCanvas(W, H), e = ev.getContext("2d"), r = rnd(kind ? 31 : 29);
    e.fillStyle = "#000"; e.fillRect(0, 0, W, H);
    if (kind === 0) { g.fillStyle = "#7a7064"; g.fillRect(0, 0, W, H); bricks(g, W, H, 9, 26, r, 1.15); }
    else {
      g.fillStyle = "#b3a893"; g.fillRect(0, 0, W, H);
      for (var i = 0; i < 1200; i++) { var px = r() * W, py = r() * H, pr = 4 + r() * 34; g.fillStyle = "rgba(" + (r() < 0.6 ? "70,58,44," : "235,228,214,") + (0.03 + r() * 0.07) + ")"; tile9(W, H, px, py, pr, function (x, y) { g.beginPath(); g.arc(x, y, pr, 0, TAU); g.fill(); }); }
    }
    for (var s = 0; s < 2; s++) {
      var fy = s * 256 + 256; // the floor line under storey s (canvas y grows down; s = 1 is the ground storey)
      g.fillStyle = kind ? "#d6ccb8" : "#857360"; g.fillRect(0, fy - 14, W, 14); g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(0, fy - 2, W, 2);
      for (var b = 0; b < 4; b++) {
        var cx = b * 256 + 128, lit = r() < 0.45, k = 0.7 + r() * 0.3, col = "rgb(" + (255 * k | 0) + "," + (196 * k | 0) + "," + (128 * k | 0) + ")";
        if (kind === 0) {
          var ww = 92, wh = 160, top = fy - 14 - 52 - wh;
          arch(g, cx, top - 10, ww + 20, wh + 14, "#8b7a66"); arch(g, cx, top, ww, wh, "#10151a");
          if (lit) arch(e, cx, top, ww, wh, col);
          [g, e].forEach(function (c, ci) { c.fillStyle = ci ? "#000" : "#6e6253"; c.fillRect(cx - 2, top, 4, wh); for (var yy = top + ww / 2; yy < top + wh; yy += 36) c.fillRect(cx - ww / 2, yy, ww, 3); });
          g.fillStyle = "#9c8b76"; g.fillRect(cx - 9, top - 12, 18, 14); // keystone
        } else {
          var w2 = 78, h2 = 150, t2 = fy - 14 - 48 - h2, shut = r() < 0.3;
          g.fillStyle = "#8f8574"; g.fillRect(cx - w2 / 2 - 8, t2 - 12, w2 + 16, h2 + 20); g.fillStyle = "#11161a"; g.fillRect(cx - w2 / 2, t2, w2, h2);
          g.fillStyle = "#26372d"; g.fillRect(cx - w2 / 2 - 40, t2, 36, h2); g.fillRect(cx + w2 / 2 + 4, t2, 36, h2);
          if (shut) { g.fillStyle = "#2c3d33"; g.fillRect(cx - w2 / 2, t2, w2, h2); g.fillStyle = "rgba(0,0,0,0.35)"; for (var sl = t2; sl < t2 + h2; sl += 8) g.fillRect(cx - w2 / 2, sl, w2, 2); }
          else {
            if (lit) { e.fillStyle = col; e.fillRect(cx - w2 / 2, t2, w2, h2); }
            [g, e].forEach(function (c, ci) { c.fillStyle = ci ? "#000" : "#c9bfae"; c.fillRect(cx - 2, t2, 4, h2); c.fillRect(cx - w2 / 2, t2 + h2 / 3, w2, 3); c.fillRect(cx - w2 / 2, t2 + (2 * h2) / 3, w2, 3); });
          }
          g.fillStyle = "#d9d0bf"; g.fillRect(cx - w2 / 2 - 12, t2 - 18, w2 + 24, 8);
        }
      }
    }
    grime(g, W, H, r, kind ? 90 : 60);
    var t1 = texOf(cv, true, true), t3 = texOf(ev, true, true); t1.repeat.set(1 / 16, 1 / 8); t3.repeat.set(1 / 16, 1 / 8);
    var tn = K.normalFrom ? K.normalFrom(cv, kind ? 1.4 : 2.4) : null; if (tn) { tn.wrapS = tn.wrapT = THREE.RepeatWrapping; tn.repeat.set(1 / 16, 1 / 8); }
    return [t1, t3, tn];
  }
  var F0 = facade(0), F1 = facade(1);
  var limeTex = tex(256, 256, function (g, w, h) {
    var r = rnd(33); g.fillStyle = "#b0a58f"; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 400; i++) { var px = r() * w, py = r() * h, pr = 3 + r() * 24; g.fillStyle = "rgba(" + (r() < 0.6 ? "70,58,44," : "235,228,214,") + (0.03 + r() * 0.08) + ")"; tile9(w, h, px, py, pr, function (x, y) { g.beginPath(); g.arc(x, y, pr, 0, TAU); g.fill(); }); }
  }, true);
  limeTex.repeat.set(0.25, 0.25);
  var tileTex = tex(256, 256, function (g, w, h) {
    var r = rnd(41); g.fillStyle = "#17181b"; g.fillRect(0, 0, w, h);
    for (var x = 0; x < w; x += 32) {
      var gr = g.createLinearGradient(x, 0, x + 32, 0);
      gr.addColorStop(0, "#111215"); gr.addColorStop(0.3, "#3c3d41"); gr.addColorStop(0.55, "#4d4e52"); gr.addColorStop(0.8, "#25262a"); gr.addColorStop(1, "#0f1013");
      g.fillStyle = gr; g.fillRect(x + 2, 0, 28, h);
      for (var y = 0; y < h; y += 23) { g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(x + 2, y, 28, 3); g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(x + 2, y + 3, 28, 2); }
    }
    for (var i = 0; i < 160; i++) { g.fillStyle = "rgba(" + (r() < 0.5 ? "0,0,0," : "110,100,80,") + (0.04 + r() * 0.08) + ")"; g.fillRect(r() * w, r() * h, 3 + r() * 26, 3 + r() * 26); }
  }, true);
  tileTex.repeat.set(0.5, 0.5);
  var slateTex = tex(256, 256, function (g, w, h) {
    var r = rnd(43); g.fillStyle = "#1c1f23"; g.fillRect(0, 0, w, h);
    for (var y = 0, row = 0; y < h; y += 26, row++) for (var x = -(row % 2) * 20; x < w; x += 40) {
      var t = 0.6 + r() * 0.7; g.fillStyle = "rgb(" + (66 * t | 0) + "," + (72 * t | 0) + "," + (80 * t | 0) + ")"; g.fillRect(x + 1, y + 1, 38, 24);
      g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(x + 1, y + 20, 38, 5);
    }
    grime(g, w, h, r, 16);
  }, true);
  slateTex.repeat.set(0.5, 0.5);
  var groundTex = tex(512, 512, function (g, w, h) {
    var r = rnd(47); g.fillStyle = "#4a4036"; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 2600; i++) {
      var t = 0.55 + r() * 0.6, x = r() * w, y = r() * h, a = 4 + r() * 4, b = 3 + r() * 3, an = r() * PI;
      g.fillStyle = "rgb(" + (118 * t | 0) + "," + (106 * t | 0) + "," + (92 * t | 0) + ")";
      tile9(w, h, x, y, a, function (px, py) { g.beginPath(); g.ellipse(px, py, a, b, an, 0, TAU); g.fill(); });
    }
    for (i = 0; i < 90; i++) { var bx = r() * w, by = r() * h, br = 10 + r() * 60; g.fillStyle = "rgba(" + (r() < 0.5 ? "18,14,10," : "84,70,50,") + (0.12 + r() * 0.2) + ")"; tile9(w, h, bx, by, br, function (px, py) { g.beginPath(); g.arc(px, py, br, 0, TAU); g.fill(); }); }
  }, true);
  groundTex.repeat.set(1 / 16, 1 / 16);
  // a steamer's hull: riveted plates in staggered strakes, seams, rust weeping from the rivets, a scuffed waterline.
  // Neutral grey so the paint colour tints it; plateH is the matching height map (seams low, rivet heads high).
  var plateH = mkCanvas(512, 512), plateTex = tex(512, 512, function (g, w, h) {
    var r = rnd(61), hg = plateH.getContext("2d"); g.fillStyle = "#b9b9bb"; g.fillRect(0, 0, w, h); hg.fillStyle = "#808080"; hg.fillRect(0, 0, w, h);
    for (var y = 0, row = 0; y < h; y += 64, row++) for (var x = -(row % 2) * 96; x < w; x += 192) {
      var t = 0.86 + r() * 0.2; g.fillStyle = "rgb(" + (185 * t | 0) + "," + (185 * t | 0) + "," + (188 * t | 0) + ")"; g.fillRect(x + 1, y + 1, 190, 62);
      var lg = g.createLinearGradient(0, y, 0, y + 64); lg.addColorStop(0, "rgba(255,255,255,.07)"); lg.addColorStop(1, "rgba(0,0,0,.1)"); g.fillStyle = lg; g.fillRect(x + 1, y + 1, 190, 62);
      g.fillStyle = "rgba(20,20,22,.55)"; g.fillRect(x, y, 192, 2); g.fillRect(x, y, 2, 64);
      hg.fillStyle = "#3a3a3a"; hg.fillRect(x, y, 192, 2); hg.fillRect(x, y, 2, 64); hg.fillStyle = "#9a9a9a"; hg.fillRect(x + 2, y + 2, 188, 6);
      for (var k = 6; k < 192; k += 12) { [y + 6, y + 58].forEach(function (yy) { g.fillStyle = "rgba(30,30,32,.5)"; g.fillRect(x + k, yy, 3, 3); hg.fillStyle = "#e0e0e0"; hg.fillRect(x + k, yy, 3, 3); }); }
      for (k = 8; k < 64; k += 12) { g.fillStyle = "rgba(30,30,32,.5)"; g.fillRect(x + 6, y + k, 3, 3); hg.fillStyle = "#e0e0e0"; hg.fillRect(x + 6, y + k, 3, 3); }
    }
    for (var i = 0; i < 70; i++) {   // rust weeping down from seams and rivets
      var rx = r() * w, ry = Math.floor(r() * 8) * 64 + 6, len = 20 + r() * 120, wd = 1.5 + r() * 5, gr = g.createLinearGradient(0, ry, 0, ry + len);
      gr.addColorStop(0, "rgba(120,58,24," + (0.35 + r() * 0.35) + ")"); gr.addColorStop(1, "rgba(120,58,24,0)"); g.fillStyle = gr; g.fillRect(rx, ry, wd, len);
    }
    for (i = 0; i < 260; i++) { var bx = r() * w, by = r() * h, br = 3 + r() * 22; g.fillStyle = "rgba(" + (r() < 0.6 ? "30,28,26," : "235,232,225,") + (0.03 + r() * 0.06) + ")"; tile9(w, h, bx, by, br, function (px, py) { g.beginPath(); g.arc(px, py, br, 0, TAU); g.fill(); }); }
  }, true);
  plateTex.repeat.set(1 / 9, 1 / 9);
  // the white superstructure: painted steel panels, a row of square windows with frames, a door now and then
  var cabinTex = tex(512, 256, function (g, w, h) {
    var r = rnd(67); g.fillStyle = "#e9e5dc"; g.fillRect(0, 0, w, h);
    for (var x = 0; x < w; x += 64) { g.fillStyle = "rgba(60,50,40,.18)"; g.fillRect(x, 0, 2, h); }
    g.fillStyle = "rgba(60,50,40,.25)"; g.fillRect(0, h - 10, w, 10); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(0, 0, w, 4);
    for (x = 0; x < w; x += 64) {
      if (r() < 0.16) { g.fillStyle = "#8a7a62"; g.fillRect(x + 18, 70, 30, 176); g.fillStyle = "#5a4a36"; g.fillRect(x + 21, 74, 24, 168); g.fillStyle = "#c8a050"; g.fillRect(x + 40, 160, 3, 6); continue; }
      g.fillStyle = "#6a5a46"; g.fillRect(x + 14, 64, 38, 64); g.fillStyle = "#1a2630"; g.fillRect(x + 18, 68, 30, 56);
      var sk = g.createLinearGradient(0, 68, 0, 124); sk.addColorStop(0, "rgba(170,200,230,.55)"); sk.addColorStop(1, "rgba(40,60,80,.1)"); g.fillStyle = sk; g.fillRect(x + 18, 68, 30, 56);
      g.fillStyle = "#6a5a46"; g.fillRect(x + 32, 68, 2, 56);
    }
    for (var i = 0; i < 40; i++) { var gx = r() * w, gy = 128 + r() * 60, gl = 20 + r() * 70, gg = g.createLinearGradient(0, gy, 0, gy + gl); gg.addColorStop(0, "rgba(110,70,40,.22)"); gg.addColorStop(1, "rgba(110,70,40,0)"); g.fillStyle = gg; g.fillRect(gx, gy, 2 + r() * 3, gl); }
  }, true);
  cabinTex.repeat.set(1 / 8, 1 / 2.6);
  var sailT = tex(256, 512, function (g, w, h) {
    var r = rnd(53); g.fillStyle = "#6a2412"; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 260; i++) { g.fillStyle = "rgba(" + (r() < 0.5 ? "24,6,2," : "150,64,36,") + (0.05 + r() * 0.12) + ")"; g.fillRect(r() * w, r() * h, 10 + r() * 60, 4 + r() * 22); }
    for (var x = 0; x < w; x += 32) { g.fillStyle = "rgba(0,0,0,0.14)"; g.fillRect(x, 0, 1.5, h); }
    for (var y = 0; y <= h; y += 64) { g.fillStyle = "#1e0d07"; g.fillRect(0, Math.min(y, h - 5), w, 5); }
  });
  var canvasT = tex(256, 256, function (g, w, h) {
    var r = rnd(57); g.fillStyle = "#b9ad94"; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 160; i++) { g.fillStyle = "rgba(" + (r() < 0.6 ? "60,50,36," : "240,232,214,") + (0.04 + r() * 0.08) + ")"; g.fillRect(r() * w, r() * h, 6 + r() * 50, 3 + r() * 16); }
    for (var y = 0; y < h; y += 42) { g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, y, w, 2); }
  });
  var smokeTex = tex(128, 128, function (g, w, h) {
    var r = rnd(59);
    for (var i = 0; i < 14; i++) {
      var x = w / 2 + (r() - 0.5) * 40, y = h / 2 + (r() - 0.5) * 40, rad = 22 + r() * 30, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(255,255,255,0.32)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  });
  var foamTex = tex(128, 128, function (g, w, h) {
    var r = rnd(61);
    for (var i = 0; i < 260; i++) { var a = r() * TAU, d = 30 + r() * 26 + Math.sin(a * 5) * 4; g.fillStyle = "rgba(255,255,255," + (0.05 + r() * 0.14) + ")"; g.beginPath(); g.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 1 + r() * 4, 0, TAU); g.fill(); }
  });
  // the office clock, drawn from the visitor's own clock
  var clockC = mkCanvas(256, 256), clockT = texOf(clockC, true, false), clockS = -1;
  function hand(g, a, len, wd, col) { g.save(); g.translate(128, 128); g.rotate(a); g.fillStyle = col || "#21160c"; g.fillRect(-wd / 2, -len, wd, len + 14); g.restore(); }
  function drawClock() {
    var d = new Date(), s = d.getSeconds(); if (s === clockS) return; clockS = s;
    var m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60, g = clockC.getContext("2d");
    g.fillStyle = "#24180e"; g.fillRect(0, 0, 256, 256);
    g.beginPath(); g.arc(128, 128, 118, 0, TAU); g.fillStyle = "#f2e3bf"; g.fill(); g.lineWidth = 9; g.strokeStyle = "#6a4a22"; g.stroke();
    for (var i = 0; i < 60; i++) { var a = (i / 60) * TAU, r0 = i % 5 ? 101 : 86; g.beginPath(); g.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); g.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110); g.lineWidth = i % 5 ? 2 : 7; g.strokeStyle = "#2a1c10"; g.stroke(); }
    hand(g, (h / 12) * TAU, 58, 10); hand(g, (m / 60) * TAU, 92, 6); hand(g, (s / 60) * TAU, 104, 2.5, "#9a2a10");
    g.beginPath(); g.arc(128, 128, 9, 0, TAU); g.fillStyle = "#21160c"; g.fill();
    clockT.needsUpdate = true;
  }
  drawClock();

  // calligraphy boards: a canvas per board, brushed characters on lacquer; all boards share one basic-material program
  var PLQ = [];
  function plaque(Dd, text, x, y, z, ry, w, h, o) {
    o = o || {}; var horiz = !!o.h, n = text.length, cw = 128, cv = mkCanvas(horiz ? cw * n + 64 : cw + 40, horiz ? cw + 40 : cw * n + 64), g = cv.getContext("2d");
    var W = cv.width, H = cv.height; g.fillStyle = o.rim || "#2a160a"; g.fillRect(0, 0, W, H);
    g.fillStyle = o.bg || "#16100c"; g.fillRect(10, 10, W - 20, H - 20);
    g.strokeStyle = o.fg || "#e0b052"; g.globalAlpha = 0.5; g.lineWidth = 3; g.strokeRect(18, 18, W - 36, H - 36); g.globalAlpha = 1;
    g.fillStyle = o.fg || "#e0b052"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 " + (cw * 0.82 | 0) + "px 'Noto Serif CJK SC','Noto Serif CJK TC','Source Han Serif SC','Songti SC','STSong','SimSun',serif";
    for (var i = 0; i < n; i++) g.fillText(text[horiz ? i : i], horiz ? 32 + cw * (i + 0.5) : W / 2, horiz ? H / 2 + 4 : 32 + cw * (i + 0.5) + 4);
    var t = texOf(cv, true, false), m = keep(new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(o.k || 0.85, (o.k || 0.85) * 0.92, (o.k || 0.85) * 0.84) }));
    var me = new THREE.Mesh(tp("plq", function () { return new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); }), m);
    me.position.set(x, y, z); me.rotation.y = ry; me.scale.set(w, h, 1); Dd.g.add(me); PLQ.push(me);
    var bk = rot(ry, 0, -0.06); put(Dd.b("wood"), gBox(), { x: x + bk[0], y: y - 0.06, z: z + bk[1], ry: ry, sx: w + 0.16, sy: h + 0.12, sz: 0.1, c: 0x2a1a10 });
    return me;
  }

  /* ================= materials ================= */
  function M(o) { o.vertexColors = true; return keep(new THREE.MeshStandardMaterial(o)); }
  var mat = {
    brick: M({ map: brickTex, roughness: 0.92 }),
    facade: M({ map: F0[0], emissiveMap: F0[1], emissive: 0xffa060, emissiveIntensity: 1.7, roughness: 0.9, normalMap: F0[2] || null }),
    plaster: M({ map: F1[0], emissiveMap: F1[1], emissive: 0xffaa66, emissiveIntensity: 1.6, roughness: 0.95, normalMap: F1[2] || null }),
    lime: M({ map: limeTex, roughness: 0.95 }),
    tile: M({ map: tileTex, roughness: 0.62, side: THREE.DoubleSide }),
    slate: M({ map: slateTex, roughness: 0.6, side: THREE.DoubleSide }),
    stone: M({ map: K.stoneTex, roughness: 0.95 }),
    ground: M({ map: groundTex, roughness: 0.97 }),
    wood: M({ map: K.woodTex, roughness: 0.8 }),
    iron: M({ roughness: 0.5, metalness: 0.55 }),
    paint: M({ roughness: 0.62 }),
    hill: M({ roughness: 1 }),
    sail: M({ map: sailT, roughness: 0.9, side: THREE.DoubleSide }),
    canvas: M({ map: canvasT, roughness: 0.9, side: THREE.DoubleSide }),
    lamp: keep(new THREE.MeshBasicMaterial({ vertexColors: true })),
    plate: M({ map: plateTex, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide }),
    cabin: M({ map: cabinTex, roughness: 0.7 }),
  };
  if (K.normalFrom) { var pn = K.normalFrom(plateH, 3.0); pn.wrapS = pn.wrapT = THREE.RepeatWrapping; pn.repeat.copy(plateTex.repeat); mat.plate.normalMap = pn; mat.plate.normalScale = new THREE.Vector2(1, 1); }
  // relief: roof tiles, slate, brick and timber catch the light instead of reading as flat paint
  if (K.normalFrom) [[mat.tile, tileTex, 3.2], [mat.slate, slateTex, 2.6], [mat.brick, brickTex, 2.2], [mat.wood, K.woodTex, 1.6]].forEach(function (q) {
    if (!q[1] || !q[1].image || !q[1].image.getContext) return;
    var n = K.normalFrom(q[1].image, q[2]); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.repeat.copy(q[1].repeat); q[0].normalMap = n; q[0].normalScale = new THREE.Vector2(0.9, 0.9);
  });
  // sails and canvas glow when the sun is behind them
  [mat.sail, mat.canvas].forEach(function (m) {
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uDay = UDAY;
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uDay;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef USE_FOG\n totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.45,0.55,0.9)*1.4, vec3(1.0,0.9,0.7)*0.8, uDay) * pow(max(dot(normalize(vHzW - cameraPosition), hzS), 0.), 5.);\n#endif");
    };
  });
  // the ground: slow patches of light and dark so the cobbles do not tile
  mat.ground.onBeforeCompile = function (sh) {
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + NOISE)
      .replace("#include <map_fragment>", "#include <map_fragment>\n#ifdef USE_FOG\n diffuseColor.rgb *= 0.62 + 0.75 * fbm3(vHzW.xz * 0.03);\n#endif");
  };

  /* ================= builder ================= */
  var _e = new THREE.Euler(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _c = new THREE.Color(), _p = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  var buckets = [];
  function Bk(m, parent, l2) { var b = { m: m, P: [], N: [], U: [], C: [], parent: parent, l2: l2 }; buckets.push(b); return b; }
  function D(name) {
    var g = new THREE.Group(); g.name = name; port.add(g); var bk = {};
    return { g: g, b: function (k, l2) { var key = k + (l2 ? "2" : ""); return bk[key] || (bk[key] = Bk(mat[k], g, l2)); } };
  }
  var TP = {};
  function tp(k, f) { if (!TP[k]) { var g = f(); if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); TP[k] = g; } return TP[k]; }
  function gBox() { return tp("box", function () { return new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); }); }
  function gBoxC() { return tp("boxc", function () { return new THREE.BoxGeometry(1, 1, 1); }); }
  function gCyl(n, open) { return tp("cyl" + n + (open ? "o" : ""), function () { return new THREE.CylinderGeometry(1, 1, 1, n, 1, !!open).translate(0, 0.5, 0); }); }
  function gCone(n, k, open) { return tp("cone" + n + "_" + k + (open ? "o" : ""), function () { return new THREE.CylinderGeometry(k, 1, 1, n, 1, !!open).translate(0, 0.5, 0); }); }
  function gSph(dt) { return tp("sph" + dt, function () { return new THREE.IcosahedronGeometry(1, dt); }); }
  function gPrism() {
    return tp("prism", function () { var s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.lineTo(-0.5, 0); var g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); g.rotateY(PI / 2); return g; });
  }
  // put geometry g into bucket b: t = { x y z, ry rx rz (YXZ) or q, sx sy sz, c (hex or [r,g,b] linear), uv: "keep", us, u0, v0 }
  function put(b, g, t) {
    var sx = t.sx == null ? 1 : t.sx, sy = t.sy == null ? 1 : t.sy, sz = t.sz == null ? 1 : t.sz;
    if (t.q) _q.copy(t.q); else { _e.set(t.rx || 0, t.ry || 0, t.rz || 0, "YXZ"); _q.setFromEuler(_e); }
    _m.compose(_p.set(t.x || 0, t.y || 0, t.z || 0), _q, ONE);
    var e = _m.elements, pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv ? g.attributes.uv.array : null;
    var cr, cg, cb; if (Array.isArray(t.c)) { cr = t.c[0]; cg = t.c[1]; cb = t.c[2]; } else { _c.set(t.c == null ? 0xffffff : t.c); cr = _c.r; cg = _c.g; cb = _c.b; }
    var keepUV = t.uv === "keep" && ua, us = t.us || 1, u0 = t.u0 || 0, v0 = t.v0 || 0, P = b.P, N = b.N, U = b.U, Cc = b.C;
    for (var i = 0, n = pa.length; i < n; i += 9) {
      var ax = pa[i] * sx, ay = pa[i + 1] * sy, az = pa[i + 2] * sz, bx = pa[i + 3] * sx, by = pa[i + 4] * sy, bz = pa[i + 5] * sz, qx = pa[i + 6] * sx, qy = pa[i + 7] * sy, qz = pa[i + 8] * sz;
      var fx = (by - ay) * (qz - az) - (bz - az) * (qy - ay), fy = (bz - az) * (qx - ax) - (bx - ax) * (qz - az), fz = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax);
      var Ax = Math.abs(fx), Ay = Math.abs(fy), Az = Math.abs(fz), mode = Ax >= Ay && Ax >= Az ? 0 : Ay >= Az ? 1 : 2;
      for (var k = 0; k < 3; k++) {
        var j = i + k * 3, lx = pa[j] * sx, ly = pa[j + 1] * sy, lz = pa[j + 2] * sz;
        P.push(e[0] * lx + e[4] * ly + e[8] * lz + e[12], e[1] * lx + e[5] * ly + e[9] * lz + e[13], e[2] * lx + e[6] * ly + e[10] * lz + e[14]);
        var nx = na[j] / sx, ny = na[j + 1] / sy, nz = na[j + 2] / sz, nl = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= nl; ny *= nl; nz *= nl;
        N.push(e[0] * nx + e[4] * ny + e[8] * nz, e[1] * nx + e[5] * ny + e[9] * nz, e[2] * nx + e[6] * ny + e[10] * nz);
        if (keepUV) { var ui = (j / 3) * 2; U.push(ua[ui] * us + u0, ua[ui + 1] * us + v0); }
        else if (mode === 0) U.push((fx > 0 ? -lz : lz) + u0, ly + v0);
        else if (mode === 2) U.push((fz > 0 ? lx : -lx) + u0, ly + v0);
        else U.push(lx + u0, lz + v0);
        Cc.push(cr, cg, cb);
      }
    }
  }
  var _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3(), _qq = new THREE.Quaternion();
  // a square beam from a to b
  function strut(b, ax, ay, az, bx, by, bz, w, c, d) {
    _dir.set(bx - ax, by - ay, bz - az); var L = _dir.length(); if (L < 1e-4) return; _dir.multiplyScalar(1 / L);
    _qq.setFromUnitVectors(_up, _dir);
    put(b, gBox(), { x: ax, y: ay, z: az, q: _qq, sx: w, sy: L, sz: d == null ? w : d, c: c });
  }
  function pole(b, ax, ay, az, bx, by, bz, r, c, n) {
    _dir.set(bx - ax, by - ay, bz - az); var L = _dir.length(); if (L < 1e-4) return; _dir.multiplyScalar(1 / L);
    _qq.setFromUnitVectors(_up, _dir);
    put(b, gCyl(n || 6), { x: ax, y: ay, z: az, q: _qq, sx: r, sy: L, sz: r, c: c });
  }
  // a square lattice girder of side w from a to b, with chords, battens and a diagonal on every face of every bay
  var _a = new THREE.Vector3(), _bb = new THREE.Vector3(), _s1 = new THREE.Vector3(), _s2 = new THREE.Vector3();
  function lattice(b, A, B, w, n, t, c) {
    _a.copy(A); _bb.copy(B); _dir.subVectors(_bb, _a).normalize();
    _s1.crossVectors(_dir, Math.abs(_dir.y) > 0.95 ? V3(1, 0, 0) : _up).normalize(); _s2.crossVectors(_s1, _dir).normalize();
    var cs = [[1, 1], [1, -1], [-1, -1], [-1, 1]], h = w / 2;
    function at(u, ci) { var o = cs[ci]; return [lerp(_a.x, _bb.x, u) + (_s1.x * o[0] + _s2.x * o[1]) * h, lerp(_a.y, _bb.y, u) + (_s1.y * o[0] + _s2.y * o[1]) * h, lerp(_a.z, _bb.z, u) + (_s1.z * o[0] + _s2.z * o[1]) * h]; }
    for (var ci = 0; ci < 4; ci++) { var p0 = at(0, ci), p1 = at(1, ci); strut(b, p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], t * 1.4, c); }
    for (var i = 0; i < n; i++) {
      var u0 = i / n, u1 = (i + 1) / n;
      for (ci = 0; ci < 4; ci++) {
        var q0 = at(u0, ci), q1 = at(u0, (ci + 1) % 4), q2 = at(u1, (ci + 1) % 4);
        strut(b, q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], t, c);
        if (i % 2) strut(b, q0[0], q0[1], q0[2], q2[0], q2[1], q2[2], t * 0.8, c); else { var q3 = at(u1, ci); strut(b, q1[0], q1[1], q1[2], q3[0], q3[1], q3[2], t * 0.8, c); }
      }
    }
  }

  /* ================= glows, light pools, smoke ================= */
  var GP = { P: [], C: [], S: [], B: [] };
  function gp(x, y, z, c, s, blink) { GP.P.push(x, y, z); GP.C.push(c[0], c[1], c[2]); GP.S.push(s); GP.B.push(blink || 0, R()); }
  var poolMat = keep(new THREE.MeshBasicMaterial({ map: K.glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  var POOL = Bk(poolMat, port, true);
  function pool(x, y, z, s, c) { put(POOL, tp("quad", function () { return new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2); }), { x: x, y: y + 0.04, z: z, sx: s, sz: s, uv: "keep", c: c }); }
  var FOAM = Bk(keep(new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, vertexColors: true })), port, true);
  function foam(x, z, s) { put(FOAM, tp("quad", null), { x: x, y: 0.06, z: z, sx: s, sz: s, uv: "keep", ry: R() * TAU, c: [0.5, 0.42, 0.36] }); }
  var SMK = [];
  function smoke(x, y, z, size, rate, n) { for (var i = 0; i < (n || 14); i++) SMK.push(x, y, z, rate || 0.05, i / (n || 14), 20 + size * 3, size); }
  // a gas lamp on a post: an iron post, a lit head, a glow and a pool of light on the cobbles
  function lamp(Dd, x, z, h, c) {
    h = h || 4.6; var y = 2;
    pole(Dd.b("iron", true), x, y, z, x, y + h, z, 0.09, 0x231c18);
    put(Dd.b("iron", true), gBoxC(), { x: x, y: y + h + 0.05, z: z, sx: 0.55, sy: 0.12, sz: 0.55, c: 0x231c18 });
    put(Dd.b("lamp"), gBoxC(), { x: x, y: y + h + 0.38, z: z, sx: 0.4, sy: 0.55, sz: 0.4, c: c || HDR(3.2, 2.1, 1.1) });
    put(Dd.b("iron", true), gCone(4, 0, false), { x: x, y: y + h + 0.66, z: z, sx: 0.42, sy: 0.32, sz: 0.42, ry: PI / 4, c: 0x231c18 });
    gp(x, y + h + 0.38, z, c ? [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5] : [1.4, 0.85, 0.42], 2.4);
    pool(x, y, z, 9, [0.5, 0.3, 0.14]);
  }
  function bollard(Dd, x, z, y) { put(Dd.b("iron", true), gCyl(8), { x: x, y: y == null ? 2 : y, z: z, sx: 0.32, sy: 0.75, sz: 0.32, c: 0x1c1714 }); put(Dd.b("iron", true), gCyl(8), { x: x, y: (y == null ? 2 : y) + 0.75, z: z, sx: 0.42, sy: 0.14, sz: 0.42, c: 0x1c1714 }); }
  function crate(Dd, x, y, z, s, ry) { put(Dd.b("wood", true), gBox(), { x: x, y: y, z: z, sx: s, sy: s * 0.8, sz: s, ry: ry || 0, c: 0xa08870 }); }
  function barrel(Dd, x, y, z) { put(Dd.b("wood", true), gCyl(10), { x: x, y: y, z: z, sx: 0.42, sy: 1.15, sz: 0.42, c: 0x8a7058 }); put(Dd.b("iron", true), gCyl(10, true), { x: x, y: y + 0.25, z: z, sx: 0.44, sy: 0.08, sz: 0.44, c: 0x2a2420 }); put(Dd.b("iron", true), gCyl(10, true), { x: x, y: y + 0.8, z: z, sx: 0.44, sy: 0.08, sz: 0.44, c: 0x2a2420 }); }
  function clutter(Dd, x, z, n, spread) {
    for (var i = 0; i < n; i++) {
      var px = x + rr(-spread, spread), pz = z + rr(-spread, spread);
      if (R() < 0.5) { crate(Dd, px, 2, pz, rr(0.9, 1.6), R() * PI); if (R() < 0.4) crate(Dd, px, 2 + 1.1, pz, rr(0.8, 1.1), R() * PI); }
      else { barrel(Dd, px, 2, pz); if (R() < 0.5) barrel(Dd, px + 0.9, 2, pz + rr(-0.3, 0.3)); }
    }
  }
  var ROPE = [];   // rope segments, merged at the end: [a, b, sag]
  function rope(ax, ay, az, bx, by, bz, sag) { ROPE.push([V3(ax, ay, az), V3(bx, by, bz), sag || 0]); }

  /* ================= kit: buildings ================= */
  // gable roof over a w x d block (ridge along local x) whose walls end at height y
  function gable(Dd, k, x, y, z, w, d, ry, pitch, o) {
    o = o || {}; var ov = o.ov == null ? 0.7 : o.ov, ovE = o.ovE == null ? 0.5 : o.ovE, th = 0.28, t = Math.tan(pitch), rise = (d / 2) * t;
    var run = d / 2 + ov, drop = ov * t, L = Math.hypot(run, rise + drop), zc = run / 2, yc = y + rise - (rise + drop) / 2;
    [1, -1].forEach(function (sd) { var p = rot(ry, 0, sd * zc); put(Dd.b(k), gBoxC(), { x: x + p[0], y: yc, z: z + p[1], ry: ry, rx: sd * pitch, sx: w + 2 * ovE, sy: th, sz: L, c: o.c }); });
    put(Dd.b(o.gk || "brick"), gPrism(), { x: x, y: y, z: z, ry: ry, sx: w, sy: rise, sz: d, c: o.gc || 0xffffff });
    put(Dd.b("iron", true), gBoxC(), { x: x, y: y + rise + 0.12, z: z, ry: ry, sx: w + 2 * ovE, sy: 0.25, sz: 0.4, c: 0x1e1a18 });
    return rise;
  }
  // a curved Chinese hip roof over w x d (ridge along local x); the eaves sweep up at the corners
  function cnRoofGeo(w, d, o) {
    var ov = o.ov == null ? 1.3 : o.ov, rise = o.rise || d * 0.42, lift = o.lift == null ? 0.9 : o.lift, n = o.n || 12;
    var W = w / 2 + ov, Dd = d / 2 + ov, ridge = Math.max(0, W - Dd), nu = n * 2, pos = [], uv = [], idx = [];
    function hf(u, v) {
      var tz = 1 - Math.abs(v) / Dd, tx = ridge > 0 ? Math.min(1, (W - Math.abs(u)) / Dd) : 1 - Math.abs(u) / W, t = clamp(Math.min(tz, tx), 0, 1);
      return rise * Math.pow(t, 1.55) + lift * Math.pow(Math.abs(u) / W, 3) * Math.pow(Math.abs(v) / Dd, 3) * Math.pow(1 - t, 2) - ov * 0.35;
    }
    for (var j = 0; j <= n; j++) for (var i = 0; i <= nu; i++) {
      var u = -W + (2 * W * i) / nu, v = -Dd + (2 * Dd * j) / n;
      var tz = 1 - Math.abs(v) / Dd, tx = ridge > 0 ? Math.min(1, (W - Math.abs(u)) / Dd) : 1 - Math.abs(u) / W, t = Math.min(tz, tx);
      var h = hf(u, v);
      pos.push(u, h, v); uv.push(u, (tz < tx ? Math.abs(v) : Math.abs(u)) + h);
    }
    for (j = 0; j < n; j++) for (i = 0; i < nu; i++) { var a = j * (nu + 1) + i, b2 = a + 1, c = a + nu + 1, e2 = c + 1; idx.push(a, c, b2, b2, c, e2); }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return { g: g.toNonIndexed(), rise: rise - ov * 0.35, ridge: ridge, W: W, D: Dd, hf: hf };
  }
  var CN = {};
  function cnRoof(Dd, x, y, z, w, d, ry, o) {
    o = o || {}; var key = [w, d, o.ov, o.rise, o.lift].join("_"), r = CN[key] || (CN[key] = cnRoofGeo(w, d, o));
    put(Dd.b(o.k || "tile"), r.g, { x: x, y: y, z: z, ry: ry, uv: "keep", c: o.c || 0xffffff });
    var top = y + r.rise, rl = r.ridge, rc = o.rc || 0x161616;
    if (rl > 0.1) {
      var p0 = rot(ry, -rl, 0), p1 = rot(ry, rl, 0);
      strut(Dd.b("tile"), x + p0[0], top - 0.1, z + p0[1], x + p1[0], top - 0.1, z + p1[1], 0.55, rc);
      [-1, 1].forEach(function (sd) { var pe = rot(ry, sd * (rl + 0.1), 0); put(Dd.b("tile"), gBoxC(), { x: x + pe[0], y: top + 0.55, z: z + pe[1], ry: ry, rz: sd * 0.5, sx: 0.5, sy: 1.1, sz: 0.4, c: rc }); });
    } else put(Dd.b("tile"), gCone(8, 0), { x: x, y: top - 0.2, z: z, sx: 0.35, sy: 1.6, sz: 0.35, c: rc });
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) {   // hip ridges down to the corners, on the curve
      var prev = null;
      for (var k = 0; k <= 4; k++) {
        var f = k / 4, lu = s[0] * lerp(rl, r.W - 0.15, f), lv = s[1] * lerp(0, r.D - 0.15, f), q = rot(ry, lu, lv), cur = [x + q[0], y + r.hf(lu, lv) + 0.12, z + q[1]];
        if (prev) strut(Dd.b("tile"), prev[0], prev[1], prev[2], cur[0], cur[1], cur[2], 0.3, rc);
        prev = cur;
      }
    });
    return top;
  }
  // a block of walls with a roof. o: wall (facade | plaster | brick | lime), roof (gable | slate | cn | flat | none), pitch, c
  function house(Dd, x, y, z, w, d, h, ry, o) {
    o = o || {}; var wall = o.wall || "facade", sd = (R() * 4) | 0;
    put(Dd.b(wall), gBox(), { x: x, y: y, z: z, ry: ry, sx: w, sy: h, sz: d, c: o.c || 0xffffff, u0: w / 2 + 4 * sd, v0: o.v0 || 0 });
    var top = y + h, roof = o.roof || "gable";
    if (roof === "gable" || roof === "slate") top += gable(Dd, roof === "gable" ? "tile" : "slate", x, y + h, z, w, d, ry, o.pitch || 0.55, { gk: wall === "plaster" ? "lime" : "brick" });
    else if (roof === "cn") top = cnRoof(Dd, x, y + h, z, w, d, ry, { lift: o.lift, rise: o.rise, ov: o.ov });
    else if (roof === "flat") { put(Dd.b("stone"), gBox(), { x: x, y: y + h, z: z, ry: ry, sx: w + 0.5, sy: 0.7, sz: d + 0.5, c: 0x8a8278 }); top += 0.7; }
    if (o.chim) for (var i = 0; i < o.chim; i++) {
      var p = rot(ry, rr(-w / 2.6, w / 2.6), rr(-d / 4, d / 4)), ch = rr(2.5, 4.5);
      put(Dd.b("brick"), gBox(), { x: x + p[0], y: y + h, z: z + p[1], ry: ry, sx: 1.1, sy: ch + (top - y - h), sz: 1.1, c: 0xb09080 });
    }
    return top;
  }
  function chimney(Dd, x, z, h, r, sm) {
    put(Dd.b("brick"), gCone(14, 0.62), { x: x, y: 2, z: z, sx: r, sy: h, sz: r, c: 0xa88a78 });
    put(Dd.b("iron"), gCyl(14, true), { x: x, y: 2 + h - 1.2, z: z, sx: r * 0.68, sy: 0.6, sz: r * 0.68, c: 0x1c1816 });
    put(Dd.b("brick"), gCyl(14), { x: x, y: 2, z: z, sx: r * 1.15, sy: 3, sz: r * 1.15, c: 0x8a7464 });
    if (sm !== false) smoke(x, 2 + h, z, r * 1.6, 0.045 + R() * 0.02, 16);
  }


  /* ================= kit: things that move in the wind ================= */
  // a pivot that swings: whatever is built into its buckets hangs from (x, y, z) and sways about it
  var SWAY = [], RS = rnd(7171);
  function hang(Dd, x, y, z, amp, sp, ry) {
    var g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0; Dd.g.add(g);
    SWAY.push({ g: g, a: amp || 0.06, sp: sp || 1, ph: RS() * TAU, ry: ry || 0 });
    return { g: g, lamp: Bk(mat.lamp, g), paint: Bk(mat.paint, g), iron: Bk(mat.iron, g), wood: Bk(mat.wood, g) };
  }
  // a red silk lantern on a cord: gold caps, a glowing body with ribs, a tassel
  function redLantern(Dd, x, y, z, s, cord) {
    s = s || 1; cord = cord == null ? 0.8 : cord; var h = hang(Dd, x, y, z, 0.07, 0.9 + RS() * 0.4);
    if (cord > 0) put(h.iron, gBoxC(), { y: -cord / 2, sx: 0.04, sy: cord, sz: 0.04, c: 0x1a1410 });
    var cy = -cord - 0.45 * s;
    put(h.lamp, gSph(1), { y: cy, sx: 0.5 * s, sy: 0.42 * s, sz: 0.5 * s, c: HDR(3.0, 0.55, 0.16) });
    for (var k = 0; k < 4; k++) put(h.paint, gBoxC(), { y: cy, ry: k * PI / 4, sx: 1.02 * s, sy: 0.82 * s, sz: 0.03, c: 0x5a1006 });
    put(h.paint, gCyl(10), { y: cy + 0.36 * s, sx: 0.26 * s, sy: 0.12 * s, sz: 0.26 * s, c: 0xc8962c });
    put(h.paint, gCyl(10), { y: cy - 0.48 * s, sx: 0.26 * s, sy: 0.12 * s, sz: 0.26 * s, c: 0xc8962c });
    put(h.paint, gCone(6, 0.3), { y: cy - 1.05 * s, sx: 0.1 * s, sy: 0.6 * s, sz: 0.1 * s, c: 0xa01a0c });
    gp(x, y + cy, z, [1.5, 0.32, 0.1], 2.6 * s, 0.25);
    return h;
  }
  // a cloth banner with brushed characters, hung from a crossbar on a pole; the cloth swings on the bar
  var bannerGeo = null, BAN = {};
  function bannerMat(text, o) {
    var key = text + "|" + (o.bg || "") + (o.fg || "");
    if (BAN[key]) return BAN[key];
    var n = text.length, cw = 120, cv = mkCanvas(cw + 56, cw * n + 120), g = cv.getContext("2d"), W = cv.width, H = cv.height;
    g.fillStyle = o.bg || "#d8c8a4"; g.fillRect(0, 0, W, H);
    var r = rnd(text.charCodeAt(0)); for (var i = 0; i < 90; i++) { g.fillStyle = "rgba(60,30,10," + (0.02 + r() * 0.05) + ")"; g.fillRect(r() * W, r() * H, 2 + r() * 30, 1 + r() * 6); }
    g.fillStyle = o.edge || "#7a1a10"; g.fillRect(0, 0, W, 16); g.fillRect(0, H - 22, W, 22); g.fillRect(0, 0, 8, H); g.fillRect(W - 8, 0, 8, H);
    g.fillStyle = o.fg || "#1a1210"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 " + (cw * 0.84 | 0) + "px 'Noto Serif CJK SC','Noto Serif CJK TC','Source Han Serif SC','Songti SC','STSong','SimSun',serif";
    for (i = 0; i < n; i++) g.fillText(text[i], W / 2, 52 + cw * (i + 0.5));
    if (o.seal) { g.fillStyle = "#b02a14"; g.fillRect(W / 2 - 18, H - 70, 36, 36); g.fillStyle = "#f0d8b0"; g.font = "700 26px serif"; g.fillText(o.seal, W / 2, H - 51); }
    var t = texOf(cv, true, false);
    return (BAN[key] = keep(new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(0.32, 0.26, 0.2), vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })));
  }
  function banner(Dd, text, x, z, ry, o) {
    o = o || {}; var H = o.h || 7, ph = o.pole || H + 3.2, w = o.w || 1.2, len = w * (text.length * 120 + 120) / 176;
    if (!bannerGeo) { bannerGeo = keep(new THREE.PlaneGeometry(1, 1, 1, 6).translate(0.5, -0.5, 0)); var cn = bannerGeo.attributes.position.count; bannerGeo.setAttribute("color", new THREE.Float32BufferAttribute(new Array(cn * 3).fill(1), 3)); }
    var y0 = o.y || 2;
    pole(Dd.b("wood", true), x, y0, z, x, y0 + ph, z, 0.13, 0x2e241c);
    var arm = rot(ry, w + 0.4, 0);
    strut(Dd.b("wood", true), x, y0 + ph - 0.3, z, x + arm[0], y0 + ph - 0.3, z + arm[1], 0.09, 0x2e241c);
    put(Dd.b("paint"), gSph(0), { x: x, y: y0 + ph + 0.1, z: z, sx: 0.2, sy: 0.2, sz: 0.2, c: 0xc8962c });
    var h = hang(Dd, x, y0 + ph - 0.35, z, 0.1, 0.7 + RS() * 0.3, ry), m = new THREE.Mesh(bannerGeo, bannerMat(text, o));
    m.position.set(0.25, 0, 0); m.scale.set(w, len, 1); h.g.add(m);
    h.g.rotation.order = "YXZ";
    return h;
  }

  /* ================= kit: boats ================= */
  function hullGeo(L, H, B, o) {
    var g = new THREE.BoxGeometry(1, 1, 1, 18, 3, 4), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i) + 0.5, z = p.getZ(i), t = x + 0.5;   // t: 0 stern, 1 bow; y: 0 keel, 1 deck
      var f = o.f(t), sh = o.sheer(t), keel = o.rocker ? o.rocker(t) : 0;
      var yy = lerp(keel, 1 + sh, y), zz = z * f * lerp(o.tumble == null ? 0.5 : o.tumble, 1, Math.pow(y, 0.55));
      p.setXYZ(i, x * L, yy * H - H * (o.draft == null ? 0.42 : o.draft), zz * B);
    }
    return g;
  }
  var HULL = {
    junk: function () { return tp("hjunk", function () { return hullGeo(1, 1, 1, { f: function (t) { return 0.62 + 0.38 * Math.sin(PI * t); }, sheer: function (t) { return 0.9 * Math.pow(1 - t, 2.5) + 0.35 * Math.pow(t, 3); }, rocker: function (t) { return 0.35 * Math.pow(Math.abs(t - 0.5) * 2, 3); } }); }); },
    steamOpen: function () { return tp("hsteamo", function () { var g = hullGeo(1, 1, 1, { f: function (t) { return Math.pow(Math.sin(PI * clamp(t * 0.98 + 0.01, 0, 1)), t > 0.5 ? 0.55 : 0.28); }, sheer: function (t) { return 0.12 * Math.pow(t, 2) + 0.05 * Math.pow(1 - t, 2); }, tumble: 0.6 }); var gr = g.groups[2], ix = Array.from(g.index.array); ix.splice(gr.start, gr.count); g.setIndex(ix); g.clearGroups(); return g; }); },
    steam: function () { return tp("hsteam", function () { return hullGeo(1, 1, 1, { f: function (t) { return Math.pow(Math.sin(PI * clamp(t * 0.98 + 0.01, 0, 1)), t > 0.5 ? 0.55 : 0.28); }, sheer: function (t) { return 0.12 * Math.pow(t, 2) + 0.05 * Math.pow(1 - t, 2); }, tumble: 0.6 }); }); },
    small: function () { return tp("hsmall", function () { return hullGeo(1, 1, 1, { f: function (t) { return Math.pow(Math.sin(PI * clamp(t, 0.02, 0.98)), 0.5); }, sheer: function (t) { return 0.5 * Math.pow(Math.abs(t - 0.5) * 2, 2); }, rocker: function (t) { return 0.25 * Math.pow(Math.abs(t - 0.5) * 2, 2); } }); }); },
  };
  function sailGeo() {
    return tp("sail", function () {
      var g = new THREE.PlaneGeometry(1, 1, 4, 5).translate(0, 0.5, 0), p = g.attributes.position;
      for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), u = x + 0.5; p.setXYZ(i, x * (0.85 + 0.3 * y) + 0.12 * y, y + 0.18 * u * y, Math.sin(PI * u) * 0.07); }
      g.computeVertexNormals(); return g;
    });
  }
  var BOATS = [];
  function boatGroup(Dd, x, z, ry, y) { var g = new THREE.Group(); g.position.set(x, y || 0, z); g.rotation.y = ry; Dd.g.add(g); var b = { wood: Bk(mat.wood, g), paint: Bk(mat.paint, g), sail: Bk(mat.sail, g), canvas: Bk(mat.canvas, g), iron: Bk(mat.iron, g), lamp: Bk(mat.lamp, g), plate: Bk(mat.plate, g), cabin: Bk(mat.cabin, g) }; BOATS.push({ g: g, y: y || 0, ph: R() * TAU, amp: 1 }); return b; }
  // a junk of length L, bow along local +x
  function junk(Dd, x, z, ry, L, o) {
    o = o || {}; var b = boatGroup(Dd, x, z, ry, o.y), H = L * 0.2, B = L * 0.3;
    put(b.wood, HULL.junk(), { sx: L, sy: H, sz: B, c: 0x6a5240 });
    put(b.paint, gBoxC(), { x: -L * 0.36, y: H * 0.95, z: 0, sx: L * 0.06, sy: H * 0.9, sz: B * 0.78, c: 0x5a1a10 });   // the high square stern
    put(b.wood, gBox(), { x: -L * 0.3, y: H * 0.6, z: 0, sx: L * 0.18, sy: H * 0.55, sz: B * 0.62, c: 0x5a4434 });   // stern house
    put(b.paint, gBoxC(), { x: L * 0.47, y: H * 0.55, z: 0, sx: 0.2, sy: H * 0.6, sz: B * 0.5, c: 0x7a2412 });
    var masts = o.masts || [[0.12, 1.0], [-0.12, 0.78], [0.36, 0.55]];
    masts.forEach(function (m, i) {
      var mx = m[0] * L, mh = L * 0.95 * m[1], sw = L * 0.42 * m[1], tilt = i === 2 ? 0.25 : 0.03;
      pole(b.wood, mx, H * 0.4, 0, mx + Math.sin(tilt) * mh, H * 0.4 + Math.cos(tilt) * mh, 0, L * 0.012 * (1 + m[1]), 0x3a2a1e);
      if (o.furled) put(b.sail, gBoxC(), { x: mx - sw * 0.2, y: H * 1.2 + 1, z: 0, sx: sw * 0.9, sy: 0.9, sz: 0.9, c: 0x9a5a40 });
      else put(b.sail, sailGeo(), { x: mx - sw * 0.35 + Math.sin(tilt) * mh * 0.3, y: H * 1.05, z: 0.15, rz: -tilt, ry: o.trim || 0.1, sx: sw, sy: mh * 0.88, sz: 1, uv: "keep", c: o.sailc || 0xffffff });
    });
    if (o.lamp !== false) { put(b.lamp, gSph(1), { x: -L * 0.42, y: H * 1.6, z: B * 0.3, sx: 0.28, sy: 0.36, sz: 0.28, c: HDR(3.5, 0.9, 0.3) }); }
    return b;
  }
  function steamer(Dd, x, z, ry, L, o) {
    o = o || {}; var b = boatGroup(Dd, x, z, ry, o.y), H = L * 0.13, B = L * 0.16, DR = 0.42;
    var hf = function (t) { return Math.pow(Math.sin(PI * clamp(t * 0.98 + 0.01, 0, 1)), t > 0.5 ? 0.55 : 0.28); };
    var deckY = function (t) { return H * (1 + 0.12 * t * t + 0.05 * (1 - t) * (1 - t)) - H * DR; };
    // half beam at hull height fraction yn (0 keel, 1 deck) and length fraction t (0 stern, 1 bow)
    var half = function (t, yn) { return 0.5 * B * hf(t) * lerp(0.6, 1, Math.pow(clamp(yn, 0, 1), 0.55)); };
    // hull: riveted plates above, red boot top below, a planked deck sunk inside a bulwark
    put(b.plate, HULL.steamOpen(), { sx: L, sy: H, sz: B, c: o.hull || 0x4a4c52 });
    put(b.plate, HULL.steam(), { x: L * 0.001, y: -0.01, sx: L * 0.997, sy: H * 0.32, sz: B * 1.01, c: 0x8a2a18 });
    put(b.paint, HULL.steam(), { x: L * 0.0015, y: H * 0.02, sx: L * 0.996, sy: H * 0.345, sz: B * 1.012, c: 0xd8d2c4 });   // the white line over the boot top
    put(b.wood, HULL.steam(), { x: L * 0.004, y: -H * 0.045, sx: L * 0.975, sy: H * 0.98, sz: B * 0.93, c: 0xb08a62 });
    // portholes along both sides, brass rims
    for (var t = 0.16; t < 0.86; t += 0.045) for (var sd = -1; sd <= 1; sd += 2) {
      var yn = 0.66, zz = half(t, yn) + 0.02, px = (t - 0.5) * L, py = yn * H - H * DR;
      put(b.iron, gCyl(10), { x: px, y: py, z: sd * zz, rx: sd * PI / 2, sx: L * 0.0055, sy: 0.06, sz: L * 0.0055, c: 0x8a6a30 });
      put(b.iron, gCyl(10), { x: px, y: py, z: sd * (zz + 0.03), rx: sd * PI / 2, sx: L * 0.0042, sy: 0.04, sz: L * 0.0042, c: 0x0e1418 });
    }
    // anchors at the bow
    [-1, 1].forEach(function (sd) { var t2 = 0.93, zz2 = half(t2, 0.8) + 0.05; put(b.iron, gBoxC(), { x: (t2 - 0.5) * L, y: 0.8 * H - H * DR, z: sd * zz2, sx: L * 0.012, sy: H * 0.16, sz: 0.1, c: 0x1a1a1a }); });
    // rails round the open decks
    var rh = Math.max(0.5, L * 0.016);
    for (t = 0.04; t < 0.97; t += 0.025) for (sd = -1; sd <= 1; sd += 2) { var dy = deckY(t), zr = half(t, 1) * 0.96; put(b.iron, gBox(), { x: (t - 0.5) * L, y: dy, z: sd * zr, sx: 0.06, sy: rh, sz: 0.06, c: 0x2a2a2a }); }
    for (sd = -1; sd <= 1; sd += 2) for (t = 0.04; t < 0.95; t += 0.025) {
      var t2b = t + 0.025, ax = (t - 0.5) * L, bx2 = (t2b - 0.5) * L, az = sd * half(t, 1) * 0.96, bz = sd * half(t2b, 1) * 0.96;
      [rh, rh * 0.5].forEach(function (hh) { pole(b.iron, ax, deckY(t) + hh, az, bx2, deckY(t2b) + hh, bz, 0.045, 0x2a2a2a, 4); });
    }
    // superstructure: two decks of white cabins with windows, a roof over each, the bridge with its wings
    var cx = -L * 0.04, c0 = deckY(0.46), cw = B * 0.62, cl = L * 0.3, ch = H * 0.36;
    put(b.cabin, gBox(), { x: cx, y: c0, z: 0, sx: cl, sy: ch, sz: cw, c: 0xffffff });
    put(b.paint, gBox(), { x: cx, y: c0 + ch, z: 0, sx: cl * 1.04, sy: H * 0.03, sz: cw * 1.12, c: 0x9a8a72 });
    var c1 = c0 + ch + H * 0.03, cl2 = cl * 0.55;
    put(b.cabin, gBox(), { x: cx + cl * 0.18, y: c1, z: 0, sx: cl2, sy: ch * 0.9, sz: cw * 0.8, c: 0xffffff });
    put(b.paint, gBox(), { x: cx + cl * 0.18, y: c1 + ch * 0.9, z: 0, sx: cl2 * 1.05, sy: H * 0.03, sz: cw * 0.92, c: 0x9a8a72 });
    var bxp = cx + cl * 0.18 + cl2 * 0.5 - L * 0.025, by = c1 + ch * 0.9 + H * 0.03;
    put(b.cabin, gBox(), { x: bxp, y: by, z: 0, sx: L * 0.05, sy: ch * 0.85, sz: cw * 0.6, c: 0xffffff });   // wheelhouse
    put(b.paint, gBox(), { x: bxp, y: by + ch * 0.85, z: 0, sx: L * 0.06, sy: H * 0.03, sz: cw * 0.7, c: 0x9a8a72 });
    put(b.paint, gBox(), { x: bxp + L * 0.01, y: by, z: 0, sx: L * 0.02, sy: H * 0.025, sz: B * 0.98, c: 0xd8d2c4 });   // the bridge wings
    // the funnel: black top, red band, a steam pipe and whistle, stays down to the deck
    var fx = -L * 0.08, fh = L * 0.2, fr = L * 0.032, f0 = c1 + ch * 0.9;
    put(b.paint, gCyl(16), { x: fx, y: f0, z: 0, sx: fr, sy: fh, sz: fr * 0.85, c: o.funnel || 0xc2924e });
    put(b.paint, gCyl(16), { x: fx, y: f0 + fh * 0.78, z: 0, sx: fr * 1.01, sy: fh * 0.22, sz: fr * 0.86, c: 0x141414 });
    put(b.paint, gCyl(16), { x: fx, y: f0 + fh * 0.6, z: 0, sx: fr * 1.015, sy: fh * 0.09, sz: fr * 0.865, c: 0x9a2a14 });
    put(b.iron, gCyl(8), { x: fx + fr * 1.15, y: f0, z: 0, sx: fr * 0.12, sy: fh * 1.05, sz: fr * 0.12, c: 0x6a5a40 });
    // ventilators: cowls turned to the wind
    [[fx + fr * 2.4, 0.7], [fx + fr * 2.4, -0.7], [fx - fr * 2.2, 0.7], [fx - fr * 2.2, -0.7]].forEach(function (v) {
      var vz = v[1] * cw * 0.55, vh = H * 0.5, vr = L * 0.008;
      put(b.paint, gCyl(10), { x: v[0], y: c1, z: vz, sx: vr, sy: vh, sz: vr, c: 0xe6e0d4 });
      put(b.paint, gCyl(10), { x: v[0] + vr * 0.6, y: c1 + vh + vr * 0.6, z: vz, rz: -PI / 2, sx: vr * 1.6, sy: vr * 2.2, sz: vr * 1.6, c: 0xe6e0d4 });
      put(b.paint, gCyl(10), { x: v[0] + vr * 2.85, y: c1 + vh + vr * 0.6, z: vz, rz: -PI / 2, sx: vr * 1.3, sy: 0.04, sz: vr * 1.3, c: 0x8a2a18 });
    });
    // lifeboats on davits, two a side on the upper deck
    [-0.12, 0.08].forEach(function (lx) { [-1, 1].forEach(function (sd) {
      var bl = L * 0.085, bz2 = sd * cw * 0.5, bx3 = cx + lx * L, ly = c1 + ch * 0.55;
      put(b.paint, HULL.small(), { x: bx3, y: ly, z: bz2, sx: bl, sy: bl * 0.2, sz: bl * 0.3, c: 0xf2eee6 });
      put(b.canvas, gBox(), { x: bx3, y: ly + bl * 0.06, z: bz2, sx: bl * 0.86, sy: bl * 0.04, sz: bl * 0.22, c: 0x8a8068 });
      [-0.42, 0.42].forEach(function (dx) { pole(b.iron, bx3 + dx * bl, c1, bz2 * 0.7, bx3 + dx * bl, ly + bl * 0.35, bz2 * 1.02, L * 0.0025, 0x2a2a2a, 5); });
    }); });
    // masts with a cross-tree, a crow's nest forward, rigging down to the rails
    [[0.32, 1], [-0.34, 0.85]].forEach(function (m) {
      var mx = m[0] * L, mt = deckY(m[0] / 1 + 0.5), mtop = mt + L * 0.36 * m[1];
      pole(b.wood, mx, mt, 0, mx - 0.4, mtop, 0, L * 0.006, 0x3a2a1e, 8);
      put(b.wood, gBoxC(), { x: mx - 0.3, y: mtop - L * 0.08, z: 0, sx: L * 0.004, sy: L * 0.004, sz: B * 0.55, c: 0x3a2a1e });
      if (m[0] > 0) put(b.paint, gCyl(10), { x: mx - 0.25, y: mtop - L * 0.12, z: 0, sx: L * 0.009, sy: L * 0.012, sz: L * 0.009, c: 0x2a2420 });
    });
    // stays and shrouds: thin lines in the boat's own frame so they ride with it
    var mx0 = 0.32 * L, mx1 = -0.34 * L, top0 = deckY(0.82) + L * 0.36, top1 = deckY(0.16) + L * 0.306, rr0 = Math.max(0.025, L * 0.0007);
    pole(b.iron, mx0 - 0.4, top0, 0, (0.985 - 0.5) * L, deckY(0.985), 0, rr0, 0x1a1612, 3);
    pole(b.iron, mx0 - 0.4, top0, 0, mx1 - 0.4, top1, 0, rr0, 0x1a1612, 3);
    pole(b.iron, mx1 - 0.4, top1, 0, (0.02 - 0.5) * L, deckY(0.02), 0, rr0, 0x1a1612, 3);
    [[mx0, top0, 0.82], [mx1, top1, 0.16]].forEach(function (m) { [-1, 1].forEach(function (sd) { [-0.03, 0.03].forEach(function (dt) { var tt = m[2] + dt; pole(b.iron, m[0] - 0.4, m[1] - L * 0.05, 0, (tt - 0.5) * L, deckY(tt), sd * half(tt, 1) * 0.97, rr0, 0x1a1612, 3); }); }); });
    [-1, 1].forEach(function (sd) { pole(b.iron, fx, f0 + fh * 0.7, sd * fr * 0.8, fx - fr * 2, c1, sd * cw * 0.45, rr0, 0x1a1612, 3); pole(b.iron, fx, f0 + fh * 0.7, sd * fr * 0.8, fx + fr * 2, c1, sd * cw * 0.45, rr0, 0x1a1612, 3); });
    if (o.smoke !== false) SMKB.push([b, fx, f0 + fh, 0, L * 0.05]);
    if (o.lamp !== false) put(b.lamp, gBoxC(), { x: mx0, y: deckY(0.82) + L * 0.3, z: 0, sx: 0.3, sy: 0.4, sz: 0.3, c: HDR(3, 2.4, 1.6) });
    return b;
  }
  var SMKB = [];
  function sampan(Dd, x, z, ry, L, o) {
    o = o || {}; var b = boatGroup(Dd, x, z, ry, o.y), H = L * 0.16, B = L * 0.28;
    put(b.wood, HULL.small(), { sx: L, sy: H, sz: B, c: 0x6a5644 });
    // arched mat canopy
    put(b.canvas, tp("canopy", function () { return new THREE.CylinderGeometry(1, 1, 1, 10, 1, true, -PI / 2, PI).rotateZ(PI / 2); }), { x: -L * 0.05, y: H * 0.55, z: 0, sx: L * 0.36, sy: B * 0.46, sz: B * 0.48, uv: "keep", c: 0x5a4a38 });
    pole(b.wood, -L * 0.48, H * 0.6, 0, -L * 0.75, H * 0.2 - 0.8, 0, 0.06, 0x3a2a1e);   // the sculling oar
    if (o.lamp) { put(b.lamp, gSph(1), { x: L * 0.3, y: H * 1.5, z: 0, sx: 0.18, sy: 0.24, sz: 0.18, c: HDR(3.5, 1.2, 0.4) }); gp(x, 1.4, z, [1.2, 0.4, 0.12], 1.6); }
    return b;
  }
  function cutter(Dd, x, z, ry, L, o) {
    o = o || {}; var b = boatGroup(Dd, x, z, ry, o.y), H = L * 0.14, B = L * 0.26;
    put(b.paint, HULL.steam(), { sx: L, sy: H, sz: B, c: 0x26302c });
    put(b.wood, gBox(), { x: -L * 0.12, y: H * 0.58, z: 0, sx: L * 0.22, sy: H * 0.4, sz: B * 0.5, c: 0x9a8268 });
    var mh = L * 1.15;
    pole(b.wood, L * 0.12, H * 0.5, 0, L * 0.1, H * 0.5 + mh, 0, L * 0.012, 0x2a201a);
    put(b.canvas, sailGeo(), { x: -L * 0.36, y: H * 1.3, z: 0, sx: L * 0.46, sy: mh * 0.78, ry: 0.15, uv: "keep", c: 0xd8c8a8 });
    put(b.canvas, tp("jib", function () { var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); g.computeVertexNormals(); return g; }), { x: L * 0.13, y: H * 1.2, z: 0, sx: L * 0.42, sy: mh * 0.8, uv: "keep", c: 0xd0c0a0 });
    return b;
  }

  /* ================= kit: cranes ================= */
  var CRANES = [];
  // a portal crane: four legs over the rails, a slewing house with a lattice jib reaching toward local -x
  function crane(Dd, x, z, ry, o) {
    o = o || {}; var b = Dd.b("iron"), c = o.c || 0x3b302a, ph = o.portal || 9, wx = 4.2, wz = 3.4;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) { var p = rot(ry, s[0] * wx, s[1] * wz), pt = rot(ry, s[0] * 1.4, s[1] * 1.2); strut(b, x + p[0], 2, z + p[1], x + pt[0], 2 + ph, z + pt[1], 0.45, c); });
    [[1, 1, 1, -1], [-1, 1, -1, -1], [1, 1, -1, 1], [1, -1, -1, -1]].forEach(function (s) { var p = rot(ry, s[0] * wx * 0.72, s[1] * wz * 0.72), q = rot(ry, s[2] * wx * 0.72, s[3] * wz * 0.72); strut(b, x + p[0], 2 + ph * 0.3, z + p[1], x + q[0], 2 + ph * 0.3, z + q[1], 0.25, c); });
    put(b, gCyl(16), { x: x, y: 2 + ph, z: z, sx: 2.2, sy: 0.7, sz: 2.2, c: c });
    var top = new THREE.Group(); top.position.set(x, 2 + ph + 0.7, z); top.rotation.y = ry + (o.a || 0); Dd.g.add(top);
    var tb = Bk(mat.iron, top), tw = Bk(mat.wood, top), tl = Bk(mat.lamp, top), jl = o.jib || 22, jh = o.jibh || 15;
    lattice(tb, V3(0, 0, 0), V3(0, 7, 0), 2.2, 5, 0.12, c);
    put(tw, gBox(), { x: 0.6, y: 3.2, z: 0, sx: 4.2, sy: 3.2, sz: 3.0, c: 0x6a5a4a });
    put(tb, gBoxC(), { x: 0.6, y: 6.5, z: 0, sx: 4.6, sy: 0.25, sz: 3.4, c: 0x2a2420 });
    put(tl, gBoxC(), { x: -1.53, y: 4.6, z: 0.6, sx: 0.05, sy: 0.8, sz: 0.9, c: HDR(2.6, 1.6, 0.8) });
    lattice(tb, V3(-1, 4, 0), V3(-jl, jh, 0), 1.3, 9, 0.09, c);
    lattice(tb, V3(1.5, 5, 0), V3(6.5, 6, 0), 1.2, 3, 0.09, c);
    put(tb, gBoxC(), { x: 6.2, y: 5, z: 0, sx: 2.2, sy: 2.2, sz: 2.4, c: 0x2a2420 });   // counterweight
    var ropes2 = [[V3(0, 7.2, 0), V3(-jl, jh + 0.4, 0), 0], [V3(0, 7.2, 0), V3(6.5, 6.4, 0), 0], [V3(-jl, jh - 0.5, 0), V3(-jl, jh - 8 - (o.drop || 0), 0), 0]];
    K.ropes(ropes2, 0.05, top);
    var hook = o.load !== false;
    if (hook) put(tw, gBoxC(), { x: -jl, y: jh - 9.2 - (o.drop || 0), z: 0, sx: 2.2, sy: 1.6, sz: 1.6, c: 0x9a8060 });
    CRANES.push({ g: top, base: ry + (o.a || 0), amp: o.amp == null ? 0.5 : o.amp, sp: o.sp || 0.11, ph: o.ph || R() * TAU });
    gp(x, 2 + ph + 8.2, z, [1.2, 0.3, 0.1], 1.4, 0.5);
    return top;
  }

  /* ================= land and quays ================= */
  var LB = [[-90, -45], [-90, -165], [-140, -205], [-140, -335], [-165, -360], [-165, -397], [-262, -397], [-262, -423], [-165, -423], [-165, -480], [-205, -510], [-205, -600], [-330, -672], [-700, -732], [-1600, -770]];
  var RB = [[90, -45], [90, -150], [128, -195], [128, -430], [150, -452], [150, -522], [172, -544], [172, -662], [320, -712], [700, -764], [1600, -800]];
  var dLand = D("land");
  function land(pts, back) {
    var s = new THREE.Shape(), all = pts.concat(back);
    all.forEach(function (p, i) { if (i) s.lineTo(p[0], -p[1]); else s.moveTo(p[0], -p[1]); });
    var g = new THREE.ExtrudeGeometry(s, { depth: 10, bevelEnabled: false, curveSegments: 1 });
    g.rotateX(-PI / 2); g.translate(0, -8, 0);
    // caps (group 0) to the ground, sides (group 1) to stone
    var nonI = g.index ? g.toNonIndexed() : g, gr = g.groups;
    [0, 1].forEach(function (gi) {
      var grp = gr[gi]; if (!grp) return; var sub = new THREE.BufferGeometry();
      ["position", "normal", "uv"].forEach(function (a) { var at = nonI.attributes[a], sz = at.itemSize; sub.setAttribute(a, new THREE.Float32BufferAttribute(at.array.slice(grp.start * sz, (grp.start + grp.count) * sz), sz)); });
      put(dLand.b(gi ? "stone" : "ground"), sub, { uv: "keep", c: gi ? 0x8a7a6c : 0xffffff });
    });
  }
  land(LB, [[-1600, 700], [-38, 700], [-38, -45]]);
  land(RB.slice().reverse(), [[38, -45], [38, 700], [1600, 700]]);
  // coping stones and bollards along the working quays
  function coping(pts, i0, i1, inl) {
    for (var i = i0; i < i1; i++) {
      var a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
      put(dLand.b("stone"), gBox(), { x: (a[0] + b[0]) / 2, y: 2, z: (a[1] + b[1]) / 2, ry: ry, sx: L + 0.8, sy: 0.35, sz: 1.2, c: 0xb0a090 });
    }
  }
  coping(LB, 0, 13, -1); coping(RB, 0, 9, 1);

  /* ================= the town along both banks ================= */
  var dTown = D("town"), FOOT = [];
  function free(x, z, r) { for (var i = 0; i < FOOT.length; i++) { var f = FOOT[i]; if (Math.hypot(x - f[0], z - f[1]) < r + f[2]) return false; } return true; }
  function claim(x, z, r) { FOOT.push([x, z, r]); }
  // stations keep their ground
  [[-116, -140, 26], [-118, -275, 18], [140, -335, 30], [164, -331, 26], [-214, -410, 40], [-186, -446, 10], [168, -488, 22], [184, -470, 10], [-238, -540, 34], [-232, -590, 12], [-238, -492, 12], [196, -600, 40], [210, -660, 12], [226, -640, 10], [-285, -625, 40], [-318, -596, 10], [-70, -60, 14], [66, -62, 15]].forEach(function (f) { claim(f[0], f[1], f[2]); });
  function rowAlong(pts, i0, i1, side, set, depthR, hR, kinds) {
    for (var i = i0; i < i1; i++) {
      var a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 8) continue;
      var tx = dx / L, tz = dz / L, nx = -tz * side, nz = tx * side, ry = Math.atan2(-nx, -nz), s = 4;
      while (s < L - 6) {
        var w = 4 * Math.round(rr(3, 6.5)), d = 4 * Math.round(rr(depthR[0], depthR[1]) / 4), h = rr(hR[0], hR[1]), off = set + d / 2;
        var cx = a[0] + tx * (s + w / 2) + nx * off, cz = a[1] + tz * (s + w / 2) + nz * off, rad = Math.max(w, d) * 0.5;
        if (free(cx, cz, rad * 0.9)) {
          claim(cx, cz, rad * 0.8);
          var k = kinds[(R() * kinds.length) | 0];
          if (k === "ware") house(dTown, cx, 2, cz, w, d, h, ry, { wall: "facade", roof: "slate", pitch: 0.5, chim: R() < 0.3 ? 1 : 0 });
          else if (k === "plas") house(dTown, cx, 2, cz, w, d, h * 0.8, ry, { wall: "plaster", roof: "cn", lift: 0.6, rise: d * 0.34 });
          else if (k === "cn") house(dTown, cx, 2, cz, w, d, h * 0.6, ry, { wall: "lime", roof: "cn", lift: 1.1, rise: d * 0.42, c: 0xcfc6b6 });
          else if (k === "mill") { house(dTown, cx, 2, cz, w, d, h * 1.3, ry, { wall: "facade", roof: "slate", pitch: 0.42 }); if (R() < 0.6) { var cp = rot(ry, w * 0.3, -d * 0.5 - 2); chimney(dTown, cx + cp[0], cz + cp[1], rr(18, 30), rr(1.1, 1.6)); } }
          if (R() < 0.35) lamp(dTown, a[0] + tx * (s + w / 2) + nx * 2, a[1] + tz * (s + w / 2) + nz * 2);
        }
        s += w + rr(1.5, 5);
      }
    }
  }
  rowAlong(LB, 0, 12, -1, 7, [10, 16], [7, 14], ["ware", "ware", "plas", "cn"]);
  rowAlong(LB, 0, 12, -1, 28, [12, 20], [9, 17], ["mill", "ware", "cn", "plas"]);
  rowAlong(RB, 0, 8, 1, 7, [10, 16], [7, 14], ["ware", "plas", "ware", "cn"]);
  rowAlong(RB, 0, 8, 1, 28, [12, 20], [9, 17], ["mill", "cn", "ware"]);
  // beside the gate, on the port side of the wall
  house(dTown, -70, 2, -60, 24, 14, 11, 0, { wall: "facade", roof: "slate" }); house(dTown, 66, 2, -62, 28, 14, 12, 0, { wall: "plaster", roof: "cn", lift: 0.6 });

  /* ================= 01 live: the harbour office and its clock ================= */
  var d1 = D("live"), OX = -117, OZ = -140, ORY = PI / 2;   // front faces +x, toward the water
  // a treaty-port custom house: granite plinth, a two-storey arcade across the front, cornices at every floor,
  // a staged clock tower with quoins and an open belfry, a Chinese roof over it all
  house(d1, OX, 2, OZ, 36, 16, 12, ORY, { wall: "plaster", roof: "cn", lift: 0.7, rise: 6 });
  var FX = OX + 8, AX = FX + 4.2, st1 = d1.b("stone"), li1 = d1.b("lime");
  put(st1, gBox(), { x: OX + 0.6, y: 1.6, z: OZ, sx: 17.4, sy: 1.1, sz: 37.4, c: 0x8a8076 });                       // plinth
  for (var si1 = 0; si1 < 4; si1++) put(st1, gBox(), { x: AX + 1.6 - si1 * 0.45, y: 1.6 + si1 * 0.28, z: OZ, sx: 1.2, sy: 0.3, sz: 9 - si1 * 0.6, c: 0x9a9084 });   // steps
  put(st1, gBox(), { x: FX + 2.1, y: 2.4, z: OZ, sx: 4.6, sy: 0.3, sz: 37.4, c: 0x948a7e });                           // arcade floor
  [[2.7, 4.8, 7.0], [7.4, 9.5, 11.7]].forEach(function (lv, li) {
    var y0 = lv[0], ys = lv[1], yt = lv[2];
    for (var pz = -18; pz <= 18.01; pz += 4) {
      put(li1, gBox(), { x: AX, y: y0, z: OZ + pz, sx: 0.9, sy: ys - y0, sz: 0.9, c: 0xe2d8c4 });                     // pier
      put(st1, gBox(), { x: AX, y: y0, z: OZ + pz, sx: 1.15, sy: 0.35, sz: 1.15, c: 0xb0a490 });                        // base
      put(st1, gBox(), { x: AX, y: ys - 0.3, z: OZ + pz, sx: 1.15, sy: 0.32, sz: 1.15, c: 0xb0a490 });                  // impost
      if (pz < 18) {
        put(li1, tp("arch", function () { return new THREE.TorusGeometry(1.55, 0.32, 6, 14, PI); }), { x: AX, y: ys, z: OZ + pz + 2, ry: PI / 2, sx: 1, sy: 1, sz: 1.4, c: 0xe2d8c4 });
        put(st1, gBoxC(), { x: AX + 0.05, y: ys + 1.62, z: OZ + pz + 2, sx: 0.7, sy: 0.5, sz: 0.38, c: 0xb8ac98 });     // keystone
      }
    }
    put(li1, gBox(), { x: AX, y: ys + 1.55, z: OZ, sx: 0.9, sy: yt - ys - 1.55, sz: 37, c: 0xdcd2be });                  // spandrel band
    put(st1, gBox(), { x: AX + 0.15, y: yt - 0.1, z: OZ, sx: 1.4, sy: 0.55, sz: 37.6, c: 0xb4a894 });                   // cornice
    put(st1, gBox(), { x: AX + 0.3, y: yt + 0.38, z: OZ, sx: 1.6, sy: 0.22, sz: 37.9, c: 0xa89c88 });
    put(st1, gBox(), { x: FX + 2.1, y: yt - 0.1, z: OZ, sx: 4.4, sy: 0.4, sz: 37, c: 0x7a7066 });                       // floor above
    if (li === 1 || true) {                                                                                                 // balustrade on the gallery and the roof
      var by = li === 0 ? 7.45 : 12.1;
      put(st1, gBox(), { x: AX + 0.2, y: by + 1.0, z: OZ, sx: 0.6, sy: 0.18, sz: 37, c: 0xb4a894 });
      for (var bz = -18; bz <= 18; bz += 0.5) if (Math.abs(((bz + 18) % 4)) > 0.5) put(li1, gCyl(6), { x: AX + 0.2, y: by, z: OZ + bz, sx: 0.12, sy: 1.0, sz: 0.12, c: 0xd8cebc });
    }
  });
  // a pediment over the middle bays, with a lacquer board under it
  put(li1, gPrism(), { x: AX + 0.1, y: 12.7, z: OZ, ry: PI / 2, sx: 12.4, sy: 2.6, sz: 1.0, c: 0xe2d8c4 });
  put(st1, gPrism(), { x: AX + 0.25, y: 12.55, z: OZ, ry: PI / 2, sx: 13.2, sy: 2.85, sz: 0.7, c: 0xa89c88 });
  // the tower: a rusticated granite base, a lime shaft with quoins, a clock stage, an open belfry, a roof and a finial
  var TX = OX + 6, TZ = OZ;
  for (var rb = 0; rb < 12; rb++) put(st1, gBox(), { x: TX, y: 13 + rb * 0.75, z: TZ, sx: 7.3 + (rb % 2) * 0.18, sy: 0.72, sz: 7.3 + (rb % 2) * 0.18, c: rb % 2 ? 0x968a7c : 0x8a7e70 });
  put(li1, gBox(), { x: TX, y: 2, z: TZ, sx: 7, sy: 26, sz: 7, c: 0xd8d0c0 });
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c4) {
    for (var qy = 22; qy < 30.5; qy += 0.9) put(st1, gBox(), { x: TX + c4[0] * 3.4, y: qy, z: TZ + c4[1] * 3.4, sx: (qy * 10 | 0) % 2 ? 1.0 : 0.8, sy: 0.82, sz: (qy * 10 | 0) % 2 ? 0.8 : 1.0, c: 0xb4a894 });
  });
  put(st1, gBox(), { x: TX, y: 22, z: TZ, sx: 7.8, sy: 0.55, sz: 7.8, c: 0xa89c88 });
  put(st1, gBox(), { x: TX, y: 27.5, z: TZ, sx: 8.2, sy: 0.6, sz: 8.2, c: 0xa09080 });
  put(st1, gBox(), { x: TX, y: 28.0, z: TZ, sx: 8.6, sy: 0.3, sz: 8.6, c: 0x94887a });
  put(li1, gBox(), { x: TX, y: 28.3, z: TZ, sx: 5.6, sy: 0.5, sz: 5.6, c: 0xd8d0c0 });
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c4) { put(li1, gBox(), { x: TX + c4[0] * 2.45, y: 28.8, z: TZ + c4[1] * 2.45, sx: 0.7, sy: 3.4, sz: 0.7, c: 0xd8d0c0 }); });
  [0, PI / 2, PI, -PI / 2].forEach(function (fa) {
    var fx = Math.sin(fa) * 2.75, fz = Math.cos(fa) * 2.75;
    put(li1, tp("barch", function () { return new THREE.TorusGeometry(1.75, 0.3, 6, 14, PI); }), { x: TX + fx, y: 30.6, z: TZ + fz, ry: fa, c: 0xd8d0c0 });
    put(d1.b("iron", true), gBox(), { x: TX + fx * 0.98, y: 28.8, z: TZ + fz * 0.98, ry: fa, sx: 4.1, sy: 0.9, sz: 0.1, c: 0x2a2420 });   // belfry rail
  });
  put(st1, gBox(), { x: TX, y: 32.2, z: TZ, sx: 6.2, sy: 0.5, sz: 6.2, c: 0xa09080 });
  var btop = cnRoof(d1, TX, 32.7, TZ, 5.6, 5.6, 0, { lift: 0.8, rise: 3.6, ov: 1.1 });
  put(d1.b("paint"), gSph(1), { x: TX, y: btop + 0.9, z: TZ, sx: 0.45, sy: 0.45, sz: 0.45, c: 0xc8962c });
  put(d1.b("paint"), gCone(6, 0), { x: TX, y: btop + 1.2, z: TZ, sx: 0.12, sy: 2.2, sz: 0.12, c: 0xc8962c });
  put(d1.b("lamp"), gBoxC(), { x: TX, y: 30.3, z: TZ, sx: 4.6, sy: 2.6, sz: 1.0, c: HDR(2.2, 1.4, 0.7) });   // the belfry glows
  put(d1.b("lamp"), gBoxC(), { x: TX, y: 30.3, z: TZ, sx: 1.0, sy: 2.6, sz: 4.6, c: HDR(2.2, 1.4, 0.7) });
  put(d1.b("iron", true), gCone(10, 0.55), { x: TX, y: 29.0, z: TZ, sx: 1.0, sy: 1.6, sz: 1.0, c: 0x6a4a28 });   // the bell
  var clockMat = keep(new THREE.MeshBasicMaterial({ map: clockT, color: new THREE.Color(1.5, 1.35, 1.15) }));
  [[3.56, 0, PI / 2], [0, -3.56, PI], [0, 3.56, 0]].forEach(function (f) {
    var cm = new THREE.Mesh(tp("clock", function () { return new THREE.CircleGeometry(2.2, 40); }), clockMat); cm.position.set(TX + f[0], 24.8, TZ + f[1]); cm.rotation.y = f[2]; d1.g.add(cm);
    put(st1, tp("ring", function () { return new THREE.TorusGeometry(2.35, 0.3, 6, 40); }), { x: TX + f[0] * 1.01, y: 24.8, z: TZ + f[1] * 1.01, ry: f[2], c: 0x6a5030 });
  });
  // calligraphy: a lacquer board under the pediment, and a couplet on the two middle piers
  plaque(d1, "港務局", AX + 0.62, 9.95, OZ, PI / 2, 7.2, 1.7, { h: true, bg: "#16100c", fg: "#e0b052", rim: "#7a5418" });
  plaque(d1, "四海通商", AX + 0.5, 3.0, OZ - 2, PI / 2, 0.75, 3.4, { bg: "#7a1a10", fg: "#f0d79a", rim: "#3a0c06" });
  plaque(d1, "萬帆歸港", AX + 0.5, 3.0, OZ + 2, PI / 2, 0.75, 3.4, { bg: "#7a1a10", fg: "#f0d79a", rim: "#3a0c06" });
  for (var lz1 = -16; lz1 <= 16; lz1 += 4) { redLantern(d1, AX + 0.1, 6.3, OZ + lz1, 0.85, 0.5); if ((lz1 / 4) % 2 === 0) redLantern(d1, AX + 0.1, 11.0, OZ + lz1, 0.7, 0.4); }
  gp(TX + 4.2, 24.8, TZ, [0.9, 0.7, 0.45], 9);
  // flag, lamps, bollards and the chain along the quay
  pole(d1.b("wood"), OX + 20, 2, OZ - 12, OX + 20, 18, OZ - 12, 0.14, 0x3a3028);
  put(d1.b("paint"), tp("flag", function () { var g = new THREE.PlaneGeometry(1, 1, 6, 1); var p = g.attributes.position; for (var i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.5) * 5) * 0.08); g.computeVertexNormals(); return g.translate(0.5, 0, 0); }), { x: OX + 20, y: 16.6, z: OZ - 12, ry: -0.6, sx: 4.2, sy: 2.6, c: 0x8a1a0c });
  for (var qz = -108; qz >= -168; qz -= 10) { lamp(d1, -92.5, qz); }
  var chainPts = [];
  for (qz = -104; qz >= -170; qz -= 6) { bollard(d1, -90.8, qz); chainPts.push(qz); }
  for (var ci = 0; ci < chainPts.length - 1; ci++) rope(-90.8, 2.62, chainPts[ci], -90.8, 2.62, chainPts[ci + 1], 0.55);
  clutter(d1, -100, -170, 10, 5); clutter(d1, -102, -112, 6, 3);
  sampan(d1, -84, -128, PI / 2 + 0.1, 7, { lamp: true }); sampan(d1, -83.5, -152, PI / 2 - 0.05, 6.5);

  /* ================= 02 traps: rocks, wrecks and the buoys around them ================= */
  var d2 = D("traps");
  function rockGeo(seed) {
    return tp("rock" + seed, function () {
      var g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, r2 = rnd(seed), ph = [r2() * 9, r2() * 9, r2() * 9];
      for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.22 * Math.sin(x * 3.1 + ph[0]) * Math.sin(y * 2.7 + ph[1]) + 0.14 * Math.sin(z * 5.3 + ph[2]) + 0.08 * Math.sin((x + z) * 9); p.setXYZ(i, x * n, y * n * 0.8, z * n); }
      g.computeVertexNormals(); return g;
    });
  }
  function rock(Dd, x, z, s, tall) { put(Dd.b("stone"), rockGeo((R() * 5) | 0), { x: x, y: -s * 0.2, z: z, ry: R() * TAU, sx: s * rr(0.8, 1.3), sy: s * rr(0.6, 1) * (tall || 1), sz: s * rr(0.8, 1.3), c: 0x8a8076 }); foam(x, z, s * 3.4); }
  [[72, -184, 4.5, 1.7], [78, -192, 3], [101, -224, 5.5, 1.3], [64, -214, 3.2, 2.2], [110, -196, 3.8], [92, -238, 2.6], [118, -214, 4.2, 1.5], [56, -198, 2], [83, -228, 2.4, 2.6], [61, -186, 1.6]].forEach(function (r) { rock(d2, r[0], r[1], r[2], r[3]); });
  // the wreck: a junk on her side, ribs showing where the planks have gone
  (function () {
    var g = new THREE.Group(); g.position.set(88, -1.2, -207); g.rotation.set(-0.12, 0.7, 0.42); d2.g.add(g);
    var bw = Bk(mat.wood, g), L = 22, H = 4.2, B = 6.6;
    put(bw, HULL.junk(), { sx: L * 0.55, sy: H, sz: B, x: -L * 0.22, c: 0x4a3a2e });
    for (var i = 0; i < 9; i++) {
      var t = i / 8, xx = lerp(L * 0.06, L * 0.46, t), hb = (B / 2) * (0.62 + 0.38 * Math.sin(PI * (0.55 + t * 0.4)));
      for (var s = -1; s <= 1; s += 2) { var pts = [[xx, -H * 0.4, 0], [xx, -H * 0.2, s * hb * 0.7], [xx, H * 0.3, s * hb], [xx, H * 0.8 + (i % 3) * 0.3, s * hb * 0.95]]; for (var k = 0; k < 3; k++) strut(bw, pts[k][0], pts[k][1], pts[k][2], pts[k + 1][0], pts[k + 1][1], pts[k + 1][2], 0.32, 0x3a2c22); }
    }
    strut(bw, -L * 0.3, 0, 0, L * 0.5, -0.4, 0, 0.5, 0x3a2c22);
    pole(bw, 0, 0, 0, -2, 14, 1, 0.22, 0x2a2018);   // the broken mast
    put(Bk(mat.sail, g), sailGeo(), { x: -3, y: 6, z: 1, sx: 5, sy: 6, rz: 0.5, uv: "keep", c: 0x9a6a5a });
  })();
  pole(d2.b("wood"), 58, -3, -232, 63, 9, -236, 0.2, 0x2a2018);   // a sunken mast
  strut(d2.b("wood"), 59.5, 5.5, -231, 64, 4.4, -238, 0.14, 0x2a2018);
  // the beacon on the big rock: a cage on a pole, with a light
  pole(d2.b("iron"), 101, 3, -224, 101, 13, -224, 0.16, 0x2a1a14);
  put(d2.b("paint"), gCone(4, 0), { x: 101, y: 13, z: -224, sx: 1.4, sy: 2.2, sz: 1.4, c: 0x7a1a0c });
  put(d2.b("lamp"), gSph(1), { x: 101, y: 15.6, z: -224, sx: 0.4, sy: 0.4, sz: 0.4, c: HDR(4, 0.8, 0.25) }); gp(101, 15.6, -224, [2.4, 0.5, 0.12], 4, 0.45);
  // warning buoys in an arc on the channel side
  var BUOYS = [];
  [[58, -160], [36, -194], [40, -221], [52, -246], [80, -256], [108, -254]].forEach(function (p, i) {
    var g = new THREE.Group(); g.position.set(p[0], 0, p[1]); d2.g.add(g);
    var bp = Bk(mat.paint, g), bl = Bk(mat.lamp, g), col = i % 2 ? 0x8a1608 : 0x10141a;
    put(bp, gCyl(12), { y: -0.6, sx: 1.0, sy: 2.4, sz: 1.0, c: col });
    put(bp, gCyl(12), { y: 0.7, sx: 1.02, sy: 0.5, sz: 1.02, c: 0xd8d0c0 });
    put(bp, gCone(12, 0), { y: 1.8, sx: 0.9, sy: 1.4, sz: 0.9, c: col });
    pole(bp, 0, 3, 0, 0, 4.2, 0, 0.06, 0x1a1410);
    put(bl, gSph(1), { y: 4.4, sx: 0.28, sy: 0.28, sz: 0.28, c: i % 2 ? HDR(4, 0.6, 0.2) : HDR(3.4, 3, 2.4) });
    BUOYS.push({ g: g, ph: R() * TAU });
    gp(p[0], 4.4, p[1], i % 2 ? [2.2, 0.35, 0.1] : [0.9, 0.8, 0.6], 2.6, 0.3 + i * 0.05);
  });

  /* ================= 03 ways in: four piers, four boats ================= */
  var d3 = D("ways"), PIERS = [-238, -262, -286, -310];
  PIERS.forEach(function (pz, i) {
    var x0 = -140, x1 = -102;
    put(d3.b("wood"), gBox(), { x: (x0 + x1) / 2, y: 2.1, z: pz, sx: x1 - x0, sy: 0.35, sz: 4.6, c: 0x8a7462 });
    for (var px = x0 + 3; px <= x1; px += 4) [-1, 1].forEach(function (s) { put(d3.b("wood"), gCyl(6), { x: px, y: -3, z: pz + s * 2.1, sx: 0.32, sy: 5.6, sz: 0.32, c: 0x5a4636 }); });
    for (px = x0 + 6; px <= x1; px += 8) [-1, 1].forEach(function (s) { bollard(d3, px, pz + s * 1.9, 2.45); });
    var lc = [HDR(4, 0.7, 0.2), HDR(3.6, 2.6, 0.9), HDR(1.0, 3.2, 1.6), HDR(3.2, 3.2, 3.0)][i];
    pole(d3.b("iron"), x1 - 0.8, 2.45, pz + 1.9, x1 - 0.8, 9, pz + 1.9, 0.12, 0x231c18);
    put(d3.b("lamp"), gSph(1), { x: x1 - 0.8, y: 9.5, z: pz + 1.9, sx: 0.45, sy: 0.55, sz: 0.45, c: lc });
    gp(x1 - 0.8, 9.5, pz + 1.9, [lc[0] * 0.45, lc[1] * 0.45, lc[2] * 0.45], 4.2);
    pool(x1 - 4, 2.45, pz, 7, [lc[0] * 0.1, lc[1] * 0.1, lc[2] * 0.1]);
    clutter(d3, x0 + 8, pz, 3, 1.4);
  });
  junk(d3, -118, -238 + 6.2, 0.04, 17, { trim: 0.5 });
  steamer(d3, -116, -262 - 5.6, -0.03, 15, { funnel: 0x2a1c14 });
  sampan(d3, -110, -286 + 4.2, 0.1, 7.5, { lamp: true }); sampan(d3, -124, -286 - 4.4, -0.08, 6.8);
  cutter(d3, -114, -310 - 5, 0.02, 14);

  /* ================= 04 flow: five cranes along the quay, a steamer alongside ================= */
  var d4 = D("flow");
  [-284, -307, -330, -353, -376].forEach(function (cz, i) { crane(d4, 134, cz, 0, { jib: 17, a: 0.25 - i * 0.06, ph: i * 1.1, amp: 0.32, drop: i * 1.2 }); });
  [131, 137].forEach(function (rx) { put(d4.b("iron", true), gBox(), { x: rx, y: 2, z: -330, sx: 0.3, sy: 0.22, sz: 120, c: 0x3a3430 }); });
  for (var rz = -388; rz <= -272; rz += 1.4) put(d4.b("wood", true), gBox(), { x: 145, y: 2, z: rz, sx: 2.6, sy: 0.12, sz: 0.4, c: 0x4a3a2e });
  [144.2, 145.8].forEach(function (rx) { put(d4.b("iron", true), gBox(), { x: rx, y: 2.1, z: -330, sx: 0.14, sy: 0.2, sz: 118, c: 0x4a4440 }); });
  for (var wi = 0; wi < 6; wi++) { var wz = -300 - wi * 9; put(d4.b("wood"), gBox(), { x: 145, y: 2.7, z: wz, sx: 2.8, sy: 1.8, sz: 7.2, c: 0x6a5444 }); put(d4.b("iron", true), gBox(), { x: 145, y: 4.5, z: wz, sx: 2.6, sy: 0.6, sz: 6.8, c: wi % 2 ? 0x141210 : 0x8a7058 }); }
  steamer(d4, 121, -330, PI / 2, 70, { hull: 0x5a5c63 });
  clutter(d4, 151, -290, 8, 4); clutter(d4, 152, -372, 8, 4);
  for (var lz = -280; lz >= -390; lz -= 22) lamp(d4, 129.5, lz);
  [[163, -296, 28, 18, 14], [165, -330, 32, 18, 16], [162, -366, 28, 16, 13]].forEach(function (w) { house(d4, w[0], 2, w[1], w[2], w[3], w[4], PI / 2, { wall: "facade", roof: "slate", pitch: 0.48 }); });

  // the statue's daytime scroll: aged paper, brushed columns, a red seal
  var STATUE = { n: null, d: null };
  var scrollMat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, map: texOf((function () {
    var c = mkCanvas(256, 448), g = c.getContext("2d"), r = rnd(83); g.fillStyle = "#e6d6b0"; g.fillRect(0, 0, 256, 448);
    for (var i = 0; i < 160; i++) { var x = r() * 256, y = r() * 448, rad = 6 + r() * 30; g.fillStyle = "rgba(" + (r() < 0.5 ? "150,110,60," : "255,248,230,") + (0.04 + r() * 0.06) + ")"; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill(); }
    g.strokeStyle = "rgba(122,26,16,.75)"; g.lineWidth = 3; g.strokeRect(14, 14, 228, 420);
    g.fillStyle = "#1c140e"; g.font = "bold 44px serif"; g.textAlign = "center"; g.textBaseline = "top";
    var cols = [["醫", "方"], ["錯", "誤", "有", "名"], ["對", "症", "下", "藥"]];
    cols.forEach(function (col, ci) { col.forEach(function (ch, k) { g.fillText(ch, 200 - ci * 66, 34 + k * 56); }); });
    g.fillStyle = "#9a1a0c"; g.fillRect(150, 350, 58, 58); g.fillStyle = "#e6d6b0"; g.font = "bold 22px serif"; g.fillText("船塢", 179, 366);
    return c;
  })(), true, false) }));
  /* ================= 05 doctor: the dry dock and the gunboat in it ================= */
  var d5 = D("doctor"), DK = { x0: -262, x1: -166, z0: -423, z1: -397, y: -8 };
  put(d5.b("stone"), gBox(), { x: (DK.x0 + DK.x1) / 2, y: DK.y - 1, z: (DK.z0 + DK.z1) / 2, sx: DK.x1 - DK.x0, sy: 1, sz: DK.z1 - DK.z0, c: 0x6a625a });
  for (var st = 0; st < 3; st++) [-1, 1].forEach(function (s) {   // the stepped altars
    var zz = s > 0 ? DK.z1 - 0.9 - st * 1.6 : DK.z0 + 0.9 + st * 1.6;
    put(d5.b("stone"), gBox(), { x: (DK.x0 + DK.x1) / 2 - 1, y: DK.y, z: zz, sx: DK.x1 - DK.x0 - 2, sy: 7.2 - st * 2.4, sz: 1.8, c: 0x9a9084 });
  });
  put(d5.b("iron"), gBox(), { x: DK.x1 + 0.2, y: DK.y, z: (DK.z0 + DK.z1) / 2, sx: 2.2, sy: 10.4, sz: DK.z1 - DK.z0 + 2, c: 0x2a2624 });   // the caisson
  for (var kb = DK.x0 + 10; kb < DK.x1 - 8; kb += 3.2) put(d5.b("wood"), gBox(), { x: kb, y: DK.y, z: -410, sx: 1.4, sy: 1.6, sz: 2.4, c: 0x5a4a3a });
  (function () {
    var g = new THREE.Group(); g.position.set(-214, DK.y + 1.6 + 6.2 * 0.42, -410); g.rotation.y = PI; d5.g.add(g);
    var L = 62, H = 6.2, B = 11, bp = Bk(mat.paint, g), bw = Bk(mat.wood, g), bl = Bk(mat.lamp, g);
    put(bp, HULL.steam(), { sx: L, sy: H, sz: B, c: 0x1e1c1c }); put(bp, HULL.steam(), { y: -0.02, sx: L * 1.003, sy: H * 0.42, sz: B * 1.01, c: 0x6a2414 });
    put(bw, gBox(), { x: -4, y: H * 0.58, sx: 16, sy: 2.6, sz: 6.4, c: 0xcfc2a8 }); put(bp, gBox(), { x: 0, y: H * 0.58 + 2.6, sx: 5, sy: 2.2, sz: 5, c: 0xbfb298 });
    put(bp, gCyl(12), { x: -6, y: H * 0.6, sx: 1.5, sy: 11, sz: 1.5, c: 0x1a1614 }); put(bp, gCyl(12), { x: -6, y: H * 0.6 + 8, sx: 1.56, sy: 1.4, sz: 1.56, c: 0x8a2a14 });
    pole(bw, 14, H * 0.5, 0, 13.5, H * 0.5 + 20, 0, 0.3, 0x2a201a); pole(bw, -18, H * 0.5, 0, -18.4, H * 0.5 + 17, 0, 0.26, 0x2a201a);
    put(bp, gCyl(10), { x: 22, y: H * 0.62, sx: 1.4, sy: 1.2, sz: 1.4, c: 0x2a2826 }); strut(bp, 22, H * 0.62 + 0.8, 0, 27, H * 0.62 + 1.1, 0, 0.36, 0x1a1816);
    put(bl, gBoxC(), { x: 0, y: H * 0.58 + 3.6, z: 2.55, sx: 3.6, sy: 0.6, sz: 0.05, c: HDR(2.6, 1.7, 0.9) });
  })();
  for (var sh = 0; sh < 8; sh++) [-1, 1].forEach(function (s) {   // shores from the altars to the hull
    var sx = -240 + sh * 6.2, zz = -410 + s * 4.6, zw = s > 0 ? DK.z1 - 3.2 - (sh % 2) * 1.6 : DK.z0 + 3.2 + (sh % 2) * 1.6;
    strut(d5.b("wood"), sx, DK.y + 7.2 - 2.4 * (1 + (sh % 2)), zw, sx, DK.y + 4.6, zz, 0.3, 0x6a5848);
  });
  crane(d5, -200, -390, -PI / 2, { jib: 16, jibh: 13, portal: 6, a: 0.3, amp: 0.25, load: false });
  crane(d5, -238, -431, PI / 2, { jib: 16, jibh: 13, portal: 6, a: -0.2, amp: 0.25 });
  house(d5, -186, 2, -446, 16, 12, 9, 0, { wall: "facade", roof: "slate", chim: 0 }); chimney(d5, -178, -452, 20, 1.2);
  for (var wl = 0; wl < 5; wl++) { var wx = -248 + wl * 18; gp(wx, -1, -410 + (wl % 2 ? 6 : -6), [2.2, 1.6, 1.0], 3.5); pool(wx, DK.y, -410, 14, [0.4, 0.28, 0.16]); }
  [-250, -228, -206, -184].forEach(function (lx) { lamp(d5, lx, -393.5); lamp(d5, lx + 8, -426.5); });
  // the yard's physician: a bronze plague doctor on the quay in profile to the port, the beak dark against the lantern it holds out over the patient
  (function () {
    var X = -179, Y = 2, Z = -391.5, fx = 0.45, fz = -0.89, th = Math.atan2(fx, fz), cs = Math.cos(th), sn = Math.sin(th);
    function L(x, y, z) { return [X + x * cs + z * sn, Y + y, Z - x * sn + z * cs]; }
    function V(x, y, z) { return new THREE.Vector3(x * cs + z * sn, y, -x * sn + z * cs).normalize(); }
    var st = d5.b("stone"), br = d5.b("iron"), pt = d5.b("paint"), lit = d5.b("lamp");
    var BR = 0x3c3428, BRD = 0x1e1a15, GOLD = 0xb48a48, LAC = 0x5a160a;
    function at(b, g, x, y, z, t) { var w = L(x, y, z); t.x = w[0]; t.y = w[1]; t.z = w[2]; t.ry = (t.ry || 0) + th; put(b, g, t); }
    function aim(b, g, x, y, z, d, t) { var w = L(x, y, z); t.x = w[0]; t.y = w[1]; t.z = w[2]; t.q = new THREE.Quaternion().setFromUnitVectors(_up, V(d[0], d[1], d[2])); put(b, g, t); }
    function limb(b, a, c, r, col) { var A = L(a[0], a[1], a[2]), C = L(c[0], c[1], c[2]); pole(b, A[0], A[1], A[2], C[0], C[1], C[2], r, col, 10); }
    // the plinth: a stepped stone base with a lacquer plaque toward the water
    at(st, gBox(), 0, 0, 0, { sx: 6.6, sy: 0.6, sz: 6.6, c: 0x8a8076 });
    at(st, gBox(), 0, 0.6, 0, { sx: 5.2, sy: 2.6, sz: 5.2, c: 0x9a9084 });
    at(st, gBox(), 0, 3.2, 0, { sx: 5.8, sy: 0.45, sz: 5.8, c: 0x8a8076 });
    at(pt, gBox(), 0, 1.15, 2.62, { sx: 2.8, sy: 1.4, sz: 0.06, c: LAC });
    at(pt, gBox(), 0, 1.3, 2.66, { sx: 2.3, sy: 1.1, sz: 0.04, c: GOLD });
    var y0 = 3.65;
    // the long waxed coat, its hem flaring over the plinth, a capelet on the shoulders
    at(br, gCone(20, 0.78), 0, y0, 0, { sx: 2.15, sy: 1.1, sz: 1.75, c: BRD });
    at(br, gCone(20, 0.42), 0, y0 + 0.6, 0, { sx: 1.8, sy: 6.6, sz: 1.45, c: BR });
    at(br, gBox(), 0, y0 + 0.4, 1.0, { sx: 0.12, sy: 5.6, sz: 0.5, rx: -0.12, c: BRD });                      // the coat's front opening
    at(br, gCyl(14), 0, y0 + 6.5, 0, { sx: 0.84, sy: 1.2, sz: 0.72, c: BR });
    at(pt, gCone(20, 0.36), 0, y0 + 5.45, -0.02, { sx: 1.5, sy: 2.6, sz: 1.24, c: LAC });
    at(br, gCyl(18), 0, y0 + 3.4, 0, { sx: 1.13, sy: 0.32, sz: 0.92, c: BRD });                                 // the belt
    at(br, gBox(), 0, y0 + 3.4, 0.9, { sx: 0.4, sy: 0.34, sz: 0.1, c: GOLD });
    // the hood, the mask, two lenses, and the long beak curving down toward the dock
    at(br, gSph(2), 0, y0 + 8.2, -0.08, { sx: 0.86, sy: 0.94, sz: 0.84, c: BRD });
    at(br, gSph(2), 0, y0 + 8.15, 0.3, { sx: 0.64, sy: 0.7, sz: 0.6, c: BR });
    // the beak is rubbed bright: every apprentice who passes touches it for luck
    aim(br, gCone(14, 0.62), 0, y0 + 7.95, 0.62, [0, -0.22, 1], { sx: 0.42, sy: 1.65, sz: 0.38, c: 0xa07a44 });
    aim(br, gCone(12, 0.08), 0, y0 + 7.6, 2.22, [0, -0.62, 1], { sx: 0.27, sy: 1.6, sz: 0.25, c: 0xb08848 });
    at(br, gCyl(12), 0, y0 + 7.96, 0.95, { sx: 0.42, sy: 0.1, sz: 0.4, rx: PI / 2 - 0.2, c: GOLD });            // the band where the beak meets the mask
    [-0.27, 0.27].forEach(function (ex) {
      at(br, gCyl(14), ex, y0 + 8.34, 0.74, { sx: 0.21, sy: 0.16, sz: 0.21, rx: PI / 2, c: GOLD });
      at(lit, gCyl(14), ex, y0 + 8.34, 0.82, { sx: 0.15, sy: 0.12, sz: 0.15, rx: PI / 2, c: HDR(3.2, 0.7, 0.22) });
    });
    // the hat: a broad drooping brim, a low round crown, a red band
    at(br, gCone(28, 0.44), 0, y0 + 8.78, 0, { sx: 2.35, sy: 0.32, sz: 2.35, c: BRD });
    at(br, gCone(22, 0.84), 0, y0 + 9.05, 0, { sx: 0.88, sy: 0.72, sz: 0.88, c: BRD });
    at(br, gSph(2), 0, y0 + 9.74, 0, { sx: 0.74, sy: 0.24, sz: 0.74, c: BRD });
    at(pt, gCyl(22), 0, y0 + 9.08, 0, { sx: 0.9, sy: 0.22, sz: 0.9, c: 0x8a2412 });
    // the cane in the near hand; the far arm raised forward, the lantern hanging just past the beak
    limb(br, [-0.92, y0 + 6.9, 0], [-1.4, y0 + 5.55, 0.3], 0.3, BR); limb(br, [-1.4, y0 + 5.55, 0.3], [-1.35, y0 + 4.75, 0.95], 0.26, BR);
    at(br, gSph(1), -1.35, y0 + 4.65, 1.0, { sx: 0.3, sy: 0.3, sz: 0.3, c: BRD });
    limb(br, [-1.38, y0 + 5.7, 1.05], [-1.62, 0.1, 1.75], 0.1, BRD); at(br, gSph(1), -1.38, y0 + 5.78, 1.05, { sx: 0.18, sy: 0.18, sz: 0.18, c: GOLD });
    limb(br, [0.92, y0 + 6.9, 0.1], [1.3, y0 + 5.85, 1.45], 0.3, BR); limb(br, [1.3, y0 + 5.85, 1.45], [1.15, y0 + 5.6, 3.0], 0.26, BR);
    at(br, gSph(1), 1.15, y0 + 5.6, 3.08, { sx: 0.3, sy: 0.3, sz: 0.3, c: BRD });
    // by night the far hand holds the lantern out; by day it holds an open scroll, the prescription, hung for the dock to read
    var nightG = new THREE.Group(), dayG = new THREE.Group(); d5.g.add(nightG); d5.g.add(dayG); STATUE.n = nightG; STATUE.d = dayG; dayG.visible = false;
    var brN = Bk(mat.iron, nightG), litN = Bk(mat.lamp, nightG), brD = Bk(mat.iron, dayG), scD = Bk(scrollMat, dayG);
    var lx = 1.15, lz = 3.08, ly = y0 + 4.6;
    limb(brN, [lx, y0 + 5.5, lz], [lx, ly + 0.62, lz], 0.05, BRD);
    at(brN, gCone(6, 0.3), lx, ly + 0.42, lz, { sx: 0.5, sy: 0.32, sz: 0.5, c: BRD });
    at(litN, gCyl(6), lx, ly - 0.5, lz, { sx: 0.4, sy: 0.92, sz: 0.4, c: HDR(4.2, 2.5, 1.1) });
    at(brN, gCyl(6), lx, ly - 0.62, lz, { sx: 0.5, sy: 0.14, sz: 0.5, c: BRD });
    var sy0 = y0 + 5.42, sh = 3.3, sw = 2.0;
    at(scD, tp("scrollP", function () { var g = new THREE.PlaneGeometry(1, 1, 1, 12).translate(0, -0.5, 0), q = g.attributes.position; for (var i = 0; i < q.count; i++) q.setZ(i, 0.06 * Math.sin(-q.getY(i) * PI * 2.2)); g.computeVertexNormals(); return g; }), lx + 0.02, sy0, lz, { ry: PI / 2, sx: sw, sy: sh, sz: 1, uv: "keep", c: 0xffffff });
    [sy0 + 0.03, sy0 - sh - 0.03].forEach(function (yy) {
      at(brD, tp("rodZ", function () { return new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(PI / 2); }), lx, yy, lz, { sx: 0.09, sy: 0.09, sz: sw + 0.3, c: 0x5a3a1e });
      [-1, 1].forEach(function (e) { at(brD, gSph(1), lx, yy, lz + e * (sw / 2 + 0.17), { sx: 0.12, sy: 0.12, sz: 0.12, c: GOLD }); });
    });
    var G = L(lx, ly - 0.05, lz); gp(G[0], G[1], G[2], [2.2, 1.3, 0.55], 3.4, -1); gp(G[0], G[1], G[2], [0.7, 0.4, 0.16], 8, -1);   // night only
    [-0.27, 0.27].forEach(function (ex) { var E = L(ex, y0 + 8.34, 0.86); gp(E[0], E[1], E[2], [1.1, 0.22, 0.07], 0.9); });
    var P0 = L(lx, 0, lz + 2.4); pool(P0[0], Y, P0[2], 16, [0.55, 0.34, 0.16]);
  })();

  /* ================= 06 telegram: the signal station and its line ================= */
  var d6 = D("telegram"), MX = 158, MZ = -482;
  house(d6, 170, 2, -494, 12, 10, 6.5, 0, { wall: "lime", roof: "cn", lift: 0.9, rise: 4, c: 0xcfc6b6 });
  pole(d6.b("wood"), MX, 2, MZ, MX, 30, MZ, 0.36, 0x3a3028); pole(d6.b("wood"), MX, 29, MZ, MX, 38, MZ, 0.18, 0x3a3028);
  [[22, 14], [29, 9]].forEach(function (y) { strut(d6.b("wood"), MX, y[0], MZ - y[1] / 2, MX, y[0], MZ + y[1] / 2, 0.22, 0x3a3028); });
  strut(d6.b("wood"), MX, 24, MZ, MX + 9, 28, MZ, 0.16, 0x3a3028);   // the gaff
  var FL = [0x9a1a0c, 0xd8b030, 0x1a3a7a, 0xe8e0d0, 0x1a1a1a, 0x2a6a3a];
  [[MZ - 7, -1], [MZ + 7, 1]].forEach(function (yd, hi) {
    var x0 = MX, y0 = 22, z0 = yd[0], x1 = MX + 16 * (hi ? 0.4 : -0.4), y1 = 2, z1 = yd[0] + yd[1] * 10;
    rope(x0, y0, z0, x1, y1, z1, 0.6);
    for (var f = 1; f < 9; f++) { var t = f / 9; put(d6.b("paint"), gBoxC(), { x: lerp(x0, x1, t), y: lerp(y0, y1, t) - 0.8, z: lerp(z0, z1, t), ry: 0.3, sx: 1.3, sy: 1.1, sz: 0.05, c: FL[(f + hi * 2) % FL.length] }); }
  });
  [MZ - 5, MZ + 4].forEach(function (z, i) { put(d6.b("paint"), i ? gSph(1) : gCone(8, 0), { x: MX, y: 18 + i, z: z, sx: 0.9, sy: 1.3, sz: 0.9, c: 0x111111 }); rope(MX, 22, z, MX, 19.6 + i, z, 0); });
  put(d6.b("paint"), tp("flag", null), { x: MX, y: 36.6, z: MZ, ry: -0.5, sx: 3.8, sy: 2.2, c: 0x9a1a0c });
  gp(MX, 38.4, MZ, [2.2, 0.4, 0.1], 3, 0.8);
  // the telegraph line, along the bank and into the distance
  var TP2 = [];
  // it ends just short of the ropewalk on a dead-end pole held by a guy, so the Open page's view up the walk stays clear
  for (var tz = -380; tz >= -532; tz -= 19) { var tx = tz > -452 ? 136 : 158; TP2.push([tx, tz]); }
  TP2.forEach(function (p, i) {
    pole(d6.b("wood"), p[0], 2, p[1], p[0], 13, p[1], 0.18, 0x3a2e24);
    strut(d6.b("wood"), p[0] - 1.6, 12.2, p[1], p[0] + 1.6, 12.2, p[1], 0.14, 0x3a2e24); strut(d6.b("wood"), p[0] - 1.2, 11, p[1], p[0] + 1.2, 11, p[1], 0.14, 0x3a2e24);
    if (i) { var q = TP2[i - 1]; [-1.4, -0.5, 0.5, 1.4].forEach(function (o2, k) { var yy = k === 0 || k === 3 ? 12.35 : 12.35; rope(q[0] + o2, yy, q[1], p[0] + o2, yy, p[1], 0.9); }); [-1, 1].forEach(function (o2) { rope(q[0] + o2, 11.15, q[1], p[0] + o2, 11.15, p[1], 0.9); }); }
  });
  var TPE = TP2[TP2.length - 1]; rope(TPE[0], 12.2, TPE[1], TPE[0], 2, TPE[1] - 5, 0); rope(TPE[0], 11, TPE[1], TPE[0], 2, TPE[1] - 4.2, 0);
  house(d6, 184, 2, -470, 16, 12, 8, PI / 2, { wall: "facade", roof: "slate" }); lamp(d6, 152, -470); lamp(d6, 153, -505);
  clutter(d6, 176, -508, 5, 3);

  /* ================= 07 try: the lantern square ================= */
  var d7 = D("try"), PX = -236, PZ = -540;
  put(d7.b("stone"), gBox(), { x: PX, y: 2, z: PZ, sx: 46, sy: 0.25, sz: 48, c: 0x8a8076 });
  // the paifang at the water's edge
  (function (x, z) {
    [-6, -2.2, 2.2, 6].forEach(function (o2, i) { put(d7.b("paint"), gBox(), { x: x, y: 2, z: z + o2, sx: 0.8, sy: i === 1 || i === 2 ? 9 : 7, sz: 0.8, c: 0x8a1a0c }); put(d7.b("stone"), gBox(), { x: x, y: 2, z: z + o2, sx: 1.4, sy: 1, sz: 1.4, c: 0x9a9084 }); });
    put(d7.b("paint"), gBox(), { x: x, y: 8.2, z: z, sx: 0.9, sy: 0.8, sz: 14, c: 0x6a1408 }); put(d7.b("paint"), gBox(), { x: x, y: 6.4, z: z, sx: 0.7, sy: 0.5, sz: 13, c: 0x6a1408 });
    put(d7.b("lamp"), gBoxC(), { x: x + 0.46, y: 7.4, z: z, sx: 0.05, sy: 1.2, sz: 3, c: HDR(2.4, 1.6, 0.5) });
    cnRoof(d7, x, 9, z, 2.2, 6, PI / 2, { lift: 0.7, rise: 1.3, ov: 0.8 }); cnRoof(d7, x, 7.2, z - 4.1, 1.6, 3, PI / 2, { lift: 0.5, rise: 1, ov: 0.6 }); cnRoof(d7, x, 7.2, z + 4.1, 1.6, 3, PI / 2, { lift: 0.5, rise: 1, ov: 0.6 });
  })(-212, PZ);
  // the pavilion in the middle of the square
  (function (x, z) {
    put(d7.b("stone"), gBox(), { x: x, y: 2, z: z, sx: 13, sy: 1, sz: 13, c: 0x9a9084 });
    for (var i = 0; i < 8; i++) { var a = (i / 8) * TAU + PI / 8; put(d7.b("paint"), gCyl(8), { x: x + Math.cos(a) * 5, y: 3, z: z + Math.sin(a) * 5, sx: 0.3, sy: 6, sz: 0.3, c: 0x8a1a0c }); }
    put(d7.b("paint"), gCyl(8), { x: x, y: 8.8, z: z, sx: 5.5, sy: 0.5, sz: 5.5, c: 0x2a3a2a });
    cnRoof(d7, x, 9.3, z, 10, 10, 0, { lift: 1.2, rise: 4, ov: 1.6 }); cnRoof(d7, x, 13, z, 5, 5, 0, { lift: 0.8, rise: 2.6, ov: 1.0 });
    put(d7.b("lamp"), gSph(1), { x: x, y: 7, z: z, sx: 0.7, sy: 0.9, sz: 0.7, c: HDR(4, 1.0, 0.3) }); gp(x, 7, z, [2.4, 0.7, 0.2], 7);
  })(PX - 2, PZ);
  // the hall behind
  house(d7, PX - 30, 2.2, PZ, 26, 14, 8, PI / 2, { wall: "lime", roof: "cn", lift: 1.4, rise: 6, c: 0xd2c8b6 });
  for (var hc = -3; hc <= 3; hc++) put(d7.b("paint"), gCyl(8), { x: PX - 22.4, y: 2.2, z: PZ + hc * 3.8, sx: 0.34, sy: 8, sz: 0.34, c: 0x8a1a0c });
  put(d7.b("lamp"), gBoxC(), { x: PX - 22.9, y: 5, z: PZ, sx: 0.05, sy: 4, sz: 18, c: HDR(1.4, 0.7, 0.25) });
  // lantern strings on poles round the square
  var LP = [[-214, -518], [-214, -562], [-258, -518], [-258, -562], [-236, -516], [-236, -564]];
  LP.forEach(function (p) { pole(d7.b("wood"), p[0], 2, p[1], p[0], 11, p[1], 0.16, 0x3a2a1e); });
  function lanternString(a, b, n, sag) {
    rope(a[0], 10.8, a[1], b[0], 10.8, b[1], sag);
    for (var i = 1; i < n; i++) { var t = i / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), y = 10.8 - Math.sin(PI * t) * sag - 0.7; put(d7.b("lamp"), gSph(1), { x: x, y: y, z: z, sx: 0.42, sy: 0.55, sz: 0.42, c: HDR(3.6, 0.75, 0.25) }); gp(x, y, z, [1.4, 0.32, 0.1], 2.6); }
  }
  lanternString(LP[0], LP[3], 12, 2.6); lanternString(LP[1], LP[2], 12, 2.6); lanternString(LP[4], LP[5], 9, 2.2); lanternString(LP[0], LP[2], 8, 1.8); lanternString(LP[1], LP[3], 8, 1.8);
  pool(PX, 2.25, PZ, 40, [0.3, 0.09, 0.03]);
  clutter(d7, -214, -500, 6, 4); lamp(d7, -207, -508); lamp(d7, -207, -572);
  house(d7, -232, 2, -590, 20, 12, 7, 0, { wall: "lime", roof: "cn", lift: 1, c: 0xcfc6b6 }); house(d7, -238, 2, -492, 22, 12, 8, 0, { wall: "plaster", roof: "cn", lift: 0.8 });

  /* ================= 08 open: the ropewalk, its lines running toward the sun ================= */
  var d8 = D("open");
  house(d8, 198, 2, -602, 112, 9, 5.5, PI / 2, { wall: "facade", roof: "slate", pitch: 0.5, v0: 0 });
  put(d8.b("lamp"), gBoxC(), { x: 198, y: 4, z: -545.95, sx: 2.4, sy: 3.4, sz: 0.05, c: HDR(2.6, 1.4, 0.55) }); gp(198, 4, -545, [1.3, 0.6, 0.2], 6); pool(198, 2, -542, 12, [0.4, 0.18, 0.06]);
  for (var pz2 = -548; pz2 >= -656; pz2 -= 9) {
    put(d8.b("wood"), gBox(), { x: 184, y: 2, z: pz2, sx: 0.3, sy: 2.2, sz: 0.3, c: 0xa88a68 });
    put(d8.b("wood"), gBox(), { x: 184, y: 4.1, z: pz2, sx: 7.2, sy: 0.22, sz: 0.3, c: 0xa88a68 });
  }
  for (var ln = 0; ln < 7; ln++) { var lx2 = 181 + ln; rope(lx2, 4.3, -546, lx2, 4.3, -658, 0.25); rope(lx2, 4.3, -546, lx2 + (ln - 3) * 0.08, 3.2, -540, 0); }
  // the traveller, half way down
  put(d8.b("wood"), gBox(), { x: 184, y: 2.2, z: -600, sx: 6, sy: 2.4, sz: 2.4, c: 0xb09070 });
  put(d8.b("wood"), tp("wheel", function () { return new THREE.CylinderGeometry(1, 1, 0.25, 16).rotateZ(PI / 2); }), { x: 184, y: 5.8, z: -600, sx: 0.6, sy: 2.4, sz: 2.4, c: 0x8a6a4c });
  for (var hk2 = 0; hk2 < 7; hk2++) put(d8.b("iron"), gBoxC(), { x: 181 + hk2, y: 4.3, z: -598.6, sx: 0.12, sy: 0.12, sz: 0.6, c: 0x222 });
  put(d8.b("wood"), gBox(), { x: 184, y: 2, z: -542, sx: 8, sy: 3.4, sz: 2.4, c: 0xa88a68 });   // the head end with its whirls
  for (hk2 = 0; hk2 < 7; hk2++) put(d8.b("iron"), tp("wheel", null), { x: 181 + hk2, y: 4.3, z: -541, sx: 0.4, sy: 0.5, sz: 0.5, c: 0x2a2420 });
  // the foundry behind, two stacks and its doors aglow
  house(d8, 228, 2, -582, 28, 20, 13, PI / 2, { wall: "facade", roof: "slate", pitch: 0.4 });
  [-590, -574].forEach(function (z) { put(d8.b("lamp"), gBoxC(), { x: 217.95, y: 5, z: z, sx: 0.05, sy: 6, sz: 4, c: HDR(4.5, 1.6, 0.4) }); gp(216.5, 4.5, z, [2.4, 0.8, 0.2], 9); pool(214, 2, z, 18, [0.5, 0.16, 0.04]); });
  chimney(d8, 236, -566, 34, 1.8); chimney(d8, 238, -600, 28, 1.5);
  [[210, -660, 20, 14, 9], [226, -640, 16, 12, 11]].forEach(function (w) { house(d8, w[0], 2, w[1], w[2], w[3], w[4], 0, { wall: "facade", roof: "slate" }); });
  lamp(d8, 175, -560); lamp(d8, 175, -598); lamp(d8, 175, -636);

  /* ================= 09 lay your keel: a ship in frame on the slip ================= */
  // A hull halfway built, the way a yard really leaves one: every frame up on the keel, the lower strakes planked
  // and ending raggedly where the planking gang stopped, ribbands holding the frames fair above them, the after
  // deck beamed and partly laid, shores under the bilges, cribbed keel blocks, a scaffold with walkways and ladders.
  var d9 = D("keel"), KZ = -630, KX0 = -322, KX1 = -262, KY = 3.6, KL = KX1 - KX0, BM = 7.4;
  var kR = rnd(919), wd = d9.b("wood"), wd2 = d9.b("wood", true);
  function oak(lift) { var k = 0.86 + kR() * 0.24 + (lift || 0); _c.setRGB(0.95 * k, 0.74 * k, 0.52 * k); return _c.getHex(); }
  function hullB(t) { var u = (t - 0.47) / 0.53; return BM * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), t > 0.47 ? 2.1 : 2.9)), 0.5); }
  function hullH(t) { return 8.6 + 3.2 * Math.pow(Math.abs(t - 0.45) / 0.55, 2.2); }
  // a point on the hull: t along the keel (0 stern, 1 bow), s from the keel (0) to the sheer (1), side -1/1
  function HP(t, sv, side, out) {
    var w = hullB(t) * Math.pow(Math.sin(Math.min(1, sv * 1.28) * PI / 2), 0.62) * (1 - 0.07 * Math.max(0, sv - 0.78) / 0.22);
    return (out || new THREE.Vector3()).set(KX0 + t * KL, KY + 0.75 + hullH(t) * sv, KZ + side * Math.max(0.28, w));
  }
  var _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _pc = new THREE.Vector3(), _px = new THREE.Vector3(), _py = new THREE.Vector3(), _pz = new THREE.Vector3(), _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion();
  // a board from a to b, its width along up, lying on the surface whose outward side is toward out
  function board(b, A, B, up, wdt, th, c, outSide) {
    _px.subVectors(B, A); var L = _px.length(); if (L < 1e-3) return; _px.multiplyScalar(1 / L);
    _py.copy(up).addScaledVector(_px, -up.dot(_px)).normalize(); _pz.crossVectors(_px, _py);
    if (outSide && _pz.z * outSide < 0) { _py.negate(); _pz.negate(); }
    _pm.makeBasis(_px, _py, _pz); _pq.setFromRotationMatrix(_pm);
    put(b, gBoxC(), { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z: (A.z + B.z) / 2, q: _pq, sx: L * 1.015, sy: wdt, sz: th, c: c });
  }
  // the keel, the keelson on it, the stem curving up and forward, the raked sternpost
  strut(wd, KX0 - 1, KY + 0.35, KZ, KX1 + 1, KY + 0.35, KZ, 0.8, 0x4e3a2a, 1.0);
  strut(wd, KX0 + 2, KY + 1.05, KZ, KX1 - 3, KY + 1.05, KZ, 0.55, 0x5e4632, 0.5);
  var stemTop = null;
  for (var si = 0; si < 9; si++) {
    var a0 = (si / 9) * PI * 0.46, a1 = ((si + 1) / 9) * PI * 0.46;
    var sx0 = KX1 - 0.5 + 5 * (1 - Math.cos(a0)), sy0 = KY + 0.4 + 13.6 * Math.sin(a0), sx1 = KX1 - 0.5 + 5 * (1 - Math.cos(a1)), sy1 = KY + 0.4 + 13.6 * Math.sin(a1);
    strut(wd, sx0, sy0, KZ, sx1, sy1, KZ, 0.62, 0x5a4230, 0.8); stemTop = [sx1, sy1];
  }
  strut(wd, KX0, KY + 0.4, KZ, KX0 - 3.2, KY + 15.5, KZ, 0.7, 0x5a4230, 0.85);
  // the frames: sided timbers bent to the hull's sections, a floor across the keel, heads standing proud of the sheer
  var NF = 36, FR = [];
  for (var fi = 0; fi < NF; fi++) {
    var t = 0.035 + (fi / (NF - 1)) * 0.93, top = 1.02 + kR() * 0.06, col = oak(), segs = 12;
    FR.push(t);
    [-1, 1].forEach(function (sd) {
      for (var k = 0; k < segs; k++) {
        var s0 = (k / segs) * top, s1 = ((k + 1) / segs) * top; HP(t, s0, sd, _pa); HP(t, s1, sd, _pb);
        strut(wd, _pa.x, _pa.y, _pa.z, _pb.x, _pb.y, _pb.z, 0.36, col, 0.44);
      }
    });
    HP(t, 0.02, -1, _pa); HP(t, 0.02, 1, _pb); strut(wd, _pa.x, _pa.y + 0.15, _pa.z, _pb.x, _pb.y + 0.15, _pb.z, 0.4, oak(-0.08), 0.42);
  }
  // planking: strakes from the garboard up, tarred low down, each ending where the gang stopped
  var NS = 9, SH = 0.046;
  for (var k = 0; k < NS; k++) {
    var sv = 0.012 + k * SH, ta = 0.06 + kR() * 0.05 + k * 0.012, tb = 0.9 - k * 0.055 - kR() * 0.08;
    [-1, 1].forEach(function (sd) {
      var tb2 = tb - (sd > 0 ? kR() * 0.06 : 0), n = Math.max(2, Math.round((tb2 - ta) * 40));
      for (var j = 0; j < n; j++) {
        var t0 = ta + (tb2 - ta) * j / n, t1 = ta + (tb2 - ta) * (j + 1) / n;
        HP(t0, sv + SH / 2, sd, _pa); HP(t1, sv + SH / 2, sd, _pb); HP((t0 + t1) / 2, sv + SH, sd, _pc); _pc.sub(HP((t0 + t1) / 2, sv, sd, _pz));
        var c = k < 2 ? 0x5a4432 : k < 3 ? 0x8a6a4e : oak(0.25 + (j % 3) * 0.05);
        var off = _pz.set(0, 0, sd * 0.24); _pa.add(off); _pb.add(off);
        board(wd, _pa, _pb, _pc, _pc.length() * 1.06, 0.13, c, sd);
      }
    });
  }
  // ribbands: long battens holding the frames fair until the planks reach them
  [0.6, 0.8, 0.97].forEach(function (sv) { [-1, 1].forEach(function (sd) {
    for (var j = 0; j < FR.length - 1; j++) { if (sv > 0.9 && FR[j] > 0.86) break; HP(FR[j], sv, sd, _pa); HP(FR[j + 1], sv, sd, _pb); _pa.z += sd * 0.3; _pb.z += sd * 0.3; strut(wd, _pa.x, _pa.y, _pa.z, _pb.x, _pb.y, _pb.z, 0.16, 0x8a6a48, 0.2); }
  }); });
  // the after deck: beams on every second frame, the first boards laid on some of them
  FR.forEach(function (t, j) {
    if (j % 2 || t < 0.12 || t > 0.62) return;
    HP(t, 0.94, -1, _pa); HP(t, 0.94, 1, _pb); var cam = 0.25;
    strut(wd, _pa.x, _pa.y, _pa.z, _pb.x, _pb.y + 0.0001, _pb.z, 0.34, oak(-0.05), 0.4);
    put(wd, gBoxC(), { x: _pa.x, y: _pa.y + cam, z: KZ, sx: 0.34, sy: 0.2, sz: 0.6, c: oak() });
  });
  for (var dk = -9; dk <= 9; dk++) {
    var dz = dk * 0.62, t0 = 0.14 + Math.abs(dk) * 0.004, t1 = 0.36 - (dk % 3 === 0 ? 0.05 : 0) + (dk > 4 ? -0.08 : 0);
    if (Math.abs(dz) > hullB(0.24) * 0.92) continue;
    put(wd, gBox(), { x: KX0 + (t0 + t1) / 2 * KL, y: KY + 0.75 + hullH(0.25) * 0.94 + 0.2, z: KZ + dz, sx: (t1 - t0) * KL, sy: 0.1, sz: 0.56, c: oak(0.22) });
  }
  // keel blocks: cribbed timber with wedges, the standing ways under the bilges
  for (var kb = KX0 + 1; kb <= KX1 - 1; kb += 3.2) {
    for (var lv = 0; lv < 3; lv++) put(wd2, gBoxC(), { x: kb, y: 2.25 + lv * 0.48, z: KZ, ry: lv % 2 ? PI / 2 : 0, sx: lv % 2 ? 2.6 : 1.0, sy: 0.46, sz: lv % 2 ? 1.0 : 2.6, c: lv % 2 ? 0x4a3a2c : 0x5a4836 });
    put(wd2, gBoxC(), { x: kb, y: 3.62, z: KZ, rz: 0.08, sx: 1.1, sy: 0.22, sz: 0.9, c: 0x7a6248 });
  }
  [-3.4, 3.4].forEach(function (oz) { put(wd2, gBoxC(), { x: (KX0 + KX1) / 2, y: 2.25, z: KZ + oz, sx: KL + 4, sy: 0.5, sz: 0.9, c: 0x3a2e24 }); });
  // shores: raking props from the ground to the bilge and the topside, each standing on a sole block
  FR.forEach(function (t, j) {
    if (j % 3 !== 1 || t > 0.9) return;
    [-1, 1].forEach(function (sd) {
      [[0.24, 4.2], [0.56, 6.6]].forEach(function (sh, q) {
        HP(t, sh[0], sd, _pa); var gz = KZ + sd * (Math.abs(_pa.z - KZ) + sh[1]), gx = _pa.x + (q ? 0.6 : -0.4);
        strut(wd2, gx, 2.1, gz, _pa.x, _pa.y, _pa.z + sd * 0.15, 0.26, oak(-0.18), 0.26);
        put(wd2, gBoxC(), { x: gx, y: 2.12, z: gz, sx: 1.2, sy: 0.2, sz: 0.7, c: 0x4a3a2c });
      });
    });
  });
  // the scaffold: standards, ledgers, plank walkways at three heights, braces, ladders
  var SZ = BM + 3.4;
  for (var sx2 = KX0 + 1; sx2 <= KX1 - 1; sx2 += 5) [-SZ, SZ].forEach(function (oz) { pole(wd2, sx2, 2, KZ + oz, sx2, 15.8, KZ + oz, 0.12, 0x4a3a2e); pole(wd2, sx2, 2, KZ + oz - Math.sign(oz) * 1.4, sx2, 15.8, KZ + oz - Math.sign(oz) * 1.4, 0.12, 0x4a3a2e); });
  [5.6, 9.4, 13.2].forEach(function (y, yi) { [-SZ, SZ].forEach(function (oz) {
    var sg = Math.sign(oz);
    [0, 1.4].forEach(function (o2) { strut(wd2, KX0 + 1, y, KZ + oz - sg * o2, KX1 - 1, y, KZ + oz - sg * o2, 0.14, 0x4a3a2e); });
    for (var pk = 0; pk < 3; pk++) put(wd2, gBox(), { x: (KX0 + KX1) / 2 + (yi === 2 ? -6 : 0), y: y + 0.08, z: KZ + oz - sg * (0.25 + pk * 0.46), sx: KL - 3 - (yi === 2 ? 12 : 0), sy: 0.09, sz: 0.42, c: oak(0.1 - pk * 0.04) });
  }); });
  for (var bx = KX0 + 1; bx < KX1 - 5; bx += 10) [-SZ, SZ].forEach(function (oz) { strut(wd2, bx, 2.2, KZ + oz, bx + 5, 13.2, KZ + oz, 0.1, 0x3e3026); });
  function ladder(x, z, y0, y1) { [-0.3, 0.3].forEach(function (o3) { strut(wd2, x + o3, y0, z, x + o3 + 0.5, y1, z, 0.08, 0x6a5440); }); for (var r = y0 + 0.4; r < y1; r += 0.42) { var f = (r - y0) / (y1 - y0); strut(wd2, x - 0.3 + 0.5 * f, r, z, x + 0.3 + 0.5 * f, r, z, 0.06, 0x7a6248); } }
  ladder(-296, KZ + SZ + 0.5, 2, 5.6); ladder(-282, KZ + SZ + 0.5, 5.6, 9.4); ladder(-308, KZ - SZ - 0.5, 2, 5.6);
  // sheerlegs over the stern, a tackle hanging from them
  strut(wd2, -326, 2, KZ + 12, -318, 22, KZ + 3, 0.42, 0x3a2e24); strut(wd2, -310, 2, KZ + 12, -318, 22, KZ + 3, 0.42, 0x3a2e24);
  rope(-318, 22, KZ + 3, -318, 13, KZ + 1, 0); rope(-318, 22, KZ + 3, -330, 2, KZ + 26, 0.3);
  put(d9.b("iron", true), gBoxC(), { x: -318, y: 12.6, z: KZ + 1, sx: 0.4, sy: 0.8, sz: 0.3, c: 0x2a2420 });
  // a red cloth tied to the stem head for luck, and lanterns hung along the scaffold
  if (stemTop) { put(d9.b("paint"), gBoxC(), { x: stemTop[0], y: stemTop[1] - 0.8, z: KZ, sx: 0.9, sy: 1.6, sz: 0.06, rx: 0.2, c: 0xa02010 }); put(d9.b("paint"), gBoxC(), { x: stemTop[0] + 0.25, y: stemTop[1] - 2.1, z: KZ + 0.2, sx: 0.5, sy: 1.4, sz: 0.04, rz: 0.3, c: 0x8a1a0c }); }
  [[-314, SZ - 0.7, 9.0], [-296, SZ - 0.7, 12.8], [-278, SZ - 0.7, 9.0], [-302, -SZ + 0.7, 12.8], [-284, -SZ + 0.7, 9.0]].forEach(function (L2) {
    var lz = KZ + L2[1]; rope(L2[0], L2[2] + 1.3, lz, L2[0], L2[2] + 0.45, lz, 0);
    put(d9.b("lamp"), gCyl(8), { x: L2[0], y: L2[2] - 0.2, z: lz, sx: 0.26, sy: 0.6, sz: 0.26, c: HDR(3.4, 1.9, 0.8) });
    put(d9.b("iron", true), gCone(8, 0.2), { x: L2[0], y: L2[2] + 0.4, z: lz, sx: 0.32, sy: 0.18, sz: 0.32, c: 0x1e1a16 });
    gp(L2[0], L2[2], lz, [1.6, 0.9, 0.36], 2.2); pool(L2[0], L2[2] - 3.5 > 3 ? L2[2] - 3.8 : 2, lz, 5, [0.3, 0.18, 0.08]);
  });
  // sawhorses with a plank on them, offcuts, an adze left on a block
  [[-276, KZ + 17], [-290, KZ + 19]].forEach(function (S) {
    [-1.4, 1.4].forEach(function (o4) { [-0.35, 0.35].forEach(function (o5) { strut(wd2, S[0] + o4 - 0.2, 2, S[1] + o5 * 1.8, S[0] + o4, 3.1, S[1], 0.09, 0x5a4636); }); strut(wd2, S[0] + o4, 3.1, S[1] - 0.2, S[0] + o4, 3.1, S[1] + 0.2, 0.14, 0x5a4636); });
    put(wd2, gBox(), { x: S[0], y: 3.16, z: S[1], sx: 7, sy: 0.1, sz: 0.4, c: oak(0.25) });
  });
  for (var oc = 0; oc < 14; oc++) put(wd2, gBoxC(), { x: -300 + kR() * 30, y: 2.08, z: KZ + 12 + kR() * 10, ry: kR() * PI, sx: 0.4 + kR() * 1.2, sy: 0.1, sz: 0.2, c: oak(0.15) });
  // timber stacks, a steam box with its smoke, and two lamps
  for (var ts = 0; ts < 5; ts++) put(d9.b("wood", true), gBox(), { x: -330 + ts * 0.2, y: 2 + ts * 0.6, z: KZ + 24, sx: 18, sy: 0.6, sz: 4 - ts * 0.3, c: 0x8a7058 });
  house(d9, -318, 2, KZ + 34, 12, 8, 6, 0, { wall: "brick", roof: "slate" }); chimney(d9, -312, KZ + 38, 12, 0.8);
  lamp(d9, -268, KZ + 14); lamp(d9, -306, KZ + 14);

  /* ================= the gate seen from the port ================= */
  var dG = D("gate");
  for (var cx2 = -88; cx2 <= 88; cx2 += 4) put(dG.b("stone"), gBox(), { x: cx2, y: 80, z: -44.2, sx: 2.2, sy: 2.6, sz: 3.6, c: 0x8a7a6c });
  put(dG.b("stone"), tp("gring", function () { return new THREE.TorusGeometry(14.6, 1.1, 8, 96); }), { x: 0, y: 10.5, z: -45.4, c: 0x9a8a7a });
  put(dG.b("lime"), gBox(), { x: 0, y: 80, z: -45, sx: 30, sy: 9, sz: 9, c: 0xd0c6b4 });
  cnRoof(dG, 0, 89, -45, 30, 9, 0, { lift: 1.6, rise: 5, ov: 2.2 }); cnRoof(dG, 0, 94.2, -45, 18, 6, 0, { lift: 1.1, rise: 3.4, ov: 1.4 });
  [-60, -30, 30, 60].forEach(function (x) { put(dG.b("lamp"), gSph(1), { x: x, y: 70, z: -46, sx: 0.8, sy: 1.0, sz: 0.8, c: HDR(4, 1, 0.3) }); gp(x, 70, -46.5, [1.6, 0.45, 0.12], 6); });

  /* ================= the anchorage and the bay ================= */
  var dB = D("bay");
  junk(dB, -38, -268, 0.35, 16, { trim: 0.6 }); junk(dB, 34, -396, -0.25, 18, { furled: true }); junk(dB, -24, -476, 0.15, 15, { trim: 0.9 });
  steamer(dB, 48, -560, 0.2, 40); junk(dB, -60, -640, 0.5, 17);
  junk(dB, -120, -820, 0.3, 20, { trim: 0.4, lamp: false }); junk(dB, 190, -900, -0.4, 22, { lamp: false }); junk(dB, -300, -960, 0.2, 18, { lamp: false }); steamer(dB, 30, -1010, 1.4, 50, { lamp: false });

  /* ================= islands, hills and mountains ================= */
  var dI = D("isle");
  function hillGeo(rad, h, seed, n) {
    var r2 = rnd(seed), g = new THREE.PlaneGeometry(2, 2, n || 30, n || 30).rotateX(-PI / 2), p = g.attributes.position;
    var ph = [r2() * 9, r2() * 9, r2() * 9];
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), nn = 1 + 0.25 * Math.sin(Math.atan2(z, x) * 3 + ph[0]) + 0.12 * Math.sin(Math.atan2(z, x) * 7 + ph[1]);
      var t = clamp(1 - d / nn, 0, 1), y = h * Math.pow(t, 1.1) * (1 + 0.15 * Math.sin(x * 9 + ph[2]) * Math.sin(z * 7)) - (t <= 0 ? 4 : 0);
      p.setXYZ(i, x * rad, y, z * rad);
    }
    g.computeVertexNormals(); return g.toNonIndexed();
  }
  function tree(Dd, x, y, z, s) { put(Dd.b("hill"), gSph(1), { x: x, y: y + s * 0.6, z: z, sx: s, sy: s * 0.9, sz: s, c: R() < 0.5 ? 0x1c2414 : 0x24281a }); put(Dd.b("hill"), gSph(1), { x: x + s * 0.5, y: y + s * 0.3, z: z + s * 0.2, sx: s * 0.7, sy: s * 0.6, sz: s * 0.7, c: 0x1a2012 }); }
  function island(x, z, rad, h, seed, nt) {
    var g = hillGeo(rad, h, seed); put(dI.b("hill"), g, { x: x, y: 0, z: z, c: 0x3a3a2c });
    var r2 = rnd(seed + 7);
    for (var i = 0; i < nt; i++) { var a = r2() * TAU, d = Math.sqrt(r2()) * 0.8, tx = Math.cos(a) * d, tz = Math.sin(a) * d; var y = h * Math.pow(clamp(1 - d, 0, 1), 1.1); if (y > 2) tree(dI, x + tx * rad, y - 1, z + tz * rad, rr(2.2, 4.5)); }
  }
  island(110, -830, 62, 24, 3, 60); island(-200, -890, 34, 14, 5, 18); island(330, -980, 70, 30, 9, 40); island(-420, -1020, 90, 22, 11, 40);
  // the pagoda on the island: seven octagonal storeys with lanterns at every eave
  (function (x, y, z) {
    var h = 0;
    for (var i = 0; i < 7; i++) {
      var r0 = 4.2 * (1 - i * 0.085), th = 4.4 * (1 - i * 0.05);
      put(dI.b("lime"), gCyl(8), { x: x, y: y + h, z: z, sx: r0, sy: th, sz: r0, c: 0xc8bca8 });
      put(dI.b("paint"), gCyl(8), { x: x, y: y + h + th * 0.25, z: z, sx: r0 * 1.01, sy: th * 0.4, sz: r0 * 1.01, c: 0x2a1e1a });
      put(dI.b("tile"), gCone(8, 0.62, true), { x: x, y: y + h + th - 0.2, z: z, ry: PI / 8, sx: r0 * 1.65, sy: 1.1, sz: r0 * 1.65, c: 0x6a6a6a });
      for (var k = 0; k < 8; k++) { var a = (k / 8) * TAU + PI / 8; gp(x + Math.cos(a) * r0 * 1.62, y + h + th - 0.4, z + Math.sin(a) * r0 * 1.62, [1.8, 0.6, 0.18], 1.6); }
      h += th + 0.6;
    }
    put(dI.b("iron"), gCone(8, 0), { x: x, y: y + h, z: z, sx: 0.8, sy: 7, sz: 0.8, c: 0x2a2420 });
    put(dI.b("lamp"), gSph(1), { x: x, y: y + h + 1.6, z: z, sx: 0.6, sy: 0.6, sz: 0.6, c: HDR(4, 1.4, 0.4) }); gp(x, y + h + 1.6, z, [2, 0.7, 0.2], 7);
    house(dI, x + 14, y - 5, z + 12, 14, 8, 5, 0.4, { wall: "lime", roof: "cn", lift: 1, c: 0xcfc6b6 });
  })(110, 23, -830);

  // the hills behind the town and the ranges beyond, rings around the harbour, low toward the sun
  var MTN = [];
  var mtnMat = keep(new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUND }, uHK: { value: 0 }, uTime: { value: 0 }, uDay: UDAY },
    vertexShader: "attribute float aT; attribute float aL; varying vec3 vW; varying vec3 vN; varying float vT; varying float vL;\n" +
      "void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vT = aT; vL = aL; gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: NOISE + "\nuniform vec3 uSun; uniform float uHK; varying vec3 vW; varying vec3 vN; varying float vT; varying float vL;\n" + K.SKYFN +
      "void main(){ vec3 v = vW - cameraPosition; float dl = length(v); vec3 d = v/dl; d.y = abs(d.y);\n" +
      " vec3 sky = skyBase(normalize(vec3(d.x, max(d.y, 0.004), d.z)));\n" +
      " vec3 N = normalize(vN); float lam = max(dot(N, uSun), 0.);\n" +
      " float f = fbm3(vW.xz*0.012), strata = fbm3(vec2(vW.x*0.011 + vW.z*0.007, vW.y*0.05)), gr = fbm3(vW.xz*0.05), gully = smoothstep(0.8, 0.4, N.y);\n" +
      " vec3 rockN = vec3(0.034,0.036,0.045)*(0.5+0.8*f)*(0.6 + 0.4*N.y) + vec3(0.35,0.42,0.6)*lam*0.3;\n" +
      " vec3 alb = mix(vec3(0.085,0.082,0.08), vec3(0.17,0.155,0.135), f) * (0.82 + 0.3*strata) * (0.85 + 0.3*gr) * (1. - 0.3*gully);\n" +
      " alb = mix(alb, vec3(0.07,0.09,0.05), smoothstep(0.4, 0.15, vT) * smoothstep(0.6, 0.85, N.y) * 0.7);\n" +
      " vec3 rockD = alb * (vec3(0.5,0.58,0.72)*(0.42 + 0.3*N.y) + vec3(1.0,0.94,0.82)*lam*1.25);\n" +
      " vec3 rock = mix(rockN, rockD, uDay);\n" +
      // snow on the high slopes that face up, ragged at its edge
      " float sn = smoothstep(150., 205., vW.y + (fbm3(vW.xz*0.012) - 0.5)*110. + (strata - 0.5)*30.) * smoothstep(0.42, 0.78, N.y + 0.15) * step(0.3, vL);\n" +
      " rock = mix(rock, mix(vec3(0.3,0.36,0.52)*(0.5 + 0.6*lam), vec3(0.62,0.7,0.84)*(0.55 + 0.25*N.y) + vec3(0.42,0.38,0.3)*lam*1.1, uDay), sn);\n" +
      " float hz = clamp(vL*mix(0.8, 0.32, uDay) + (1. - exp(-dl*0.0004))*mix(0.45, 0.3, uDay), 0., 0.94); hz = max(hz, smoothstep(0.5, 0.0, vT)*mix(0.85, 0.3, uDay));\n" +
      " vec3 col = mix(rock, sky*0.94, hz);\n" +
      " vec3 hero = mix(vec3(0.012,0.016,0.03) + sky*0.08, mix(rock, sky, 0.55), uDay);\n" +
      " gl_FragColor = vec4(mix(hero, col, uHK), 1.);" + OUT + "}",
  }));
  function band(R0, R1, nA, nR, hfn, layer, cx, cz) {
    var pos = [], aT = [], aL = [], idx = [];
    for (var j = 0; j <= nR; j++) for (var i = 0; i <= nA; i++) {
      var a = (i / nA) * TAU, s = j / nR, rr2 = R0 + (R1 - R0) * s, hm = hfn(a), prof = Math.pow(Math.sin(PI * Math.pow(s, 0.8)), 0.9), h = hm * prof;
      // ridged detail in metres along the range, so the slopes break into spurs, gullies and sharp crests
      if (hm > 1) { var ux = (a / TAU) * nA / 20, uz = s * nR / 6; h *= 0.5 + 0.75 * ridged(ux, uz, layer * 31 + 3); h += hm * 0.06 * (vnoise(ux * 9, uz * 9, 7) - 0.5) * prof; }
      pos.push(cx + Math.sin(a) * rr2, h - 3, cz - Math.cos(a) * rr2); aT.push(hm > 1 ? clamp(h / hm, 0, 1) : 0); aL.push(layer);
    }
    for (j = 0; j < nR; j++) for (i = 0; i < nA; i++) { var A = j * (nA + 1) + i, B2 = A + 1, C2 = A + nA + 1, E2 = C2 + 1; idx.push(A, B2, C2, B2, E2, C2); }
    var g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aT", new THREE.Float32BufferAttribute(aT, 1)); g.setAttribute("aL", new THREE.Float32BufferAttribute(aL, 1)); g.setIndex(idx); g.computeVertexNormals();
    var m = new THREE.Mesh(g, mtnMat); m.frustumCulled = false; port.add(m); MTN.push(m); return m;
  }
  function vhash(x, y, sd) { var h = Math.sin(x * 127.1 + y * 311.7 + sd * 74.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, y, sd) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = vhash(ix, iy, sd), b = vhash(ix + 1, iy, sd), c = vhash(ix, iy + 1, sd), d = vhash(ix + 1, iy + 1, sd); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
  function ridged(x, y, sd) { var s = 0, am = 0.5, t = 0, w = 1; for (var o = 0; o < 3; o++) { var n = 1 - Math.abs(2 * vnoise(x, y, sd + o) - 1); n *= n * w; w = clamp(n * 1.6, 0, 1); s += n * am; t += am; x *= 2.03; y *= 2.03; am *= 0.5; } return s / t; }
  function wave(a, ks, seed) { var r2 = rnd(seed), s = 0, t = 0; ks.forEach(function (k) { var am = 1 / Math.sqrt(k); s += am * (0.5 + 0.5 * Math.sin(k * a + r2() * TAU)); t += am; }); return s / t; }
  function sunCut(a, w, m) { var aa = Math.atan2(Math.sin(a), Math.cos(a)); return 1 - (1 - m) * Math.exp(-(aa * aa) / (2 * w * w)); }
  band(470, 760, 480, 14, function (a) { var aa = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return aa < 0.62 ? -6 : (18 + 62 * wave(a, [3, 7, 13, 29], 21)) * clamp((aa - 0.62) / 0.4, 0, 1); }, 0.05, 0, -350);
  band(860, 1080, 720, 34, function (a) { return (45 + 120 * wave(a, [4, 9, 17, 37], 23)) * sunCut(a, 0.3, 0.14); }, 0.32, 0, -380);
  band(1250, 1520, 720, 34, function (a) { return (90 + 190 * wave(a, [5, 11, 19, 41], 25)) * sunCut(a, 0.26, 0.16); }, 0.55, 0, -380);
  band(1700, 2050, 640, 30, function (a) { return (160 + 300 * wave(a, [3, 8, 15, 31], 27)) * sunCut(a, 0.22, 0.12); }, 0.72, 0, -380);
  /* ================= finish: ropes, glows, smoke ================= */
  if (ROPE.length) K.ropes(ROPE, 0.06, port);
  SMKB.forEach(function (s) { var v = new THREE.Vector3(s[1], s[2], s[3]); s[0].paint.parent.updateMatrixWorld(true); v.applyMatrix4(s[0].paint.parent.matrixWorld); smoke(v.x, v.y, v.z, s[4] * 1.3, 0.06, 12); });

  /* ================= banners: a brushed word at every station, swinging on its bar ================= */
  var dBn = D("banners");
  banner(dBn, "船塢", -111.8, -253.1, 0.46, { h: 7 });
  banner(dBn, "藥", -190, -388, 1.16, { h: 6, bg: "#e6d6b0", fg: "#7a1a10", edge: "#1a1210", seal: "醫" });
  banner(dBn, "電報", 140.1, -454.1, -0.62, { h: 7, bg: "#7a1a10", fg: "#f0d79a", edge: "#1a1210" });
  banner(dBn, "試航", -204.8, -518.3, 1.11, { h: 7 });
  banner(dBn, "開港", 195.1, -576.9, -0.1, { h: 7, bg: "#7a1a10", fg: "#f0d79a", edge: "#1a1210" });
  banner(dBn, "龍骨", -249, -619, 1.03, { h: 6.5, seal: "船" });

  buckets.forEach(function (b) {
    if (!b.P.length) return;
    var g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(b.P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(b.N, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(b.U, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(b.C, 3));
    g.computeBoundingSphere(); var m = new THREE.Mesh(g, b.m); if (b.l2) m.layers.set(2); b.parent.add(m);
  });
  buckets = [];
  // glow points
  var gGeo = keep(new THREE.BufferGeometry());
  gGeo.setAttribute("position", new THREE.Float32BufferAttribute(GP.P, 3)); gGeo.setAttribute("color", new THREE.Float32BufferAttribute(GP.C, 3));
  gGeo.setAttribute("size", new THREE.Float32BufferAttribute(GP.S, 1)); gGeo.setAttribute("bl", new THREE.Float32BufferAttribute(GP.B, 2));
  var glowMat = keep(new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 400 }, uTime: { value: 0 }, uDim: { value: 1 }, uNight: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec3 color; attribute float size; attribute vec2 bl; uniform float uScale; uniform float uTime; uniform float uDim; uniform float uNight; varying vec3 vC;\n" +
      "void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; float d = -mv.z;\n" +
      " float k = bl.x > 0. ? 0.08 + 0.92*step(0.55, fract(uTime*bl.x + bl.y)) : 0.86 + 0.14*sin(uTime*(2.5 + bl.y*4.) + bl.y*40.);\n" +
      " vC = color * k * uDim * (bl.x < 0. ? uNight : 1.) * exp(-d*0.0011) * smoothstep(3., 22., d); gl_PointSize = clamp(size * uScale / max(d, 1.), 1.5, 220.); }",
    fragmentShader: "varying vec3 vC; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q)*2.; float a = exp(-r*r*6.) + 0.25*exp(-r*3.)*(1.-r); gl_FragColor = vec4(vC*max(a,0.), 1.);" + OUT + "}",
  }));
  var glows = new THREE.Points(gGeo, glowMat); glows.frustumCulled = false; port.add(glows);
  // smoke: camera-facing puffs that rise, spread and drift east with the wind
  var NS = SMK.length / 7, sGeo = keep(new THREE.InstancedBufferGeometry()), base = new THREE.PlaneGeometry(1, 1);
  sGeo.index = base.index; sGeo.setAttribute("position", base.attributes.position); sGeo.setAttribute("uv", base.attributes.uv);
  var aE = new Float32Array(NS * 3), aP = new Float32Array(NS * 4);
  for (var si = 0; si < NS; si++) { aE[si * 3] = SMK[si * 7]; aE[si * 3 + 1] = SMK[si * 7 + 1]; aE[si * 3 + 2] = SMK[si * 7 + 2]; aP[si * 4] = SMK[si * 7 + 3]; aP[si * 4 + 1] = SMK[si * 7 + 4]; aP[si * 4 + 2] = SMK[si * 7 + 5]; aP[si * 4 + 3] = SMK[si * 7 + 6]; }
  sGeo.setAttribute("aE", new THREE.InstancedBufferAttribute(aE, 3)); sGeo.setAttribute("aP", new THREE.InstancedBufferAttribute(aP, 4)); sGeo.instanceCount = NS;
  var smokeMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uTex: { value: smokeTex }, uSun: { value: SUND }, uHzA: HZ.A, uHzB: HZ.B, uDay: UDAY },
    transparent: true, depthWrite: false,
    vertexShader: "attribute vec3 aE; attribute vec4 aP; uniform float uTime; uniform vec3 uSun; varying vec2 vUv; varying float vA; varying float vS; varying float vD;\n" +
      "void main(){ float age = fract(uTime*aP.x + aP.y); float sd = fract(aP.y*7.13);\n" +
      " vec3 c = aE + vec3(age*aP.z*0.55 + sin(sd*40. + age*3.)*age*2., age*aP.z, cos(sd*23. + age*2.)*age*2. - age*aP.z*0.2);\n" +
      " float s = aP.w*(0.6 + age*2.6); vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*s; gl_Position = projectionMatrix*mv; vUv = uv;\n" +
      " vA = smoothstep(0.,0.06,age)*(1.-age)*(1.-age); vec3 vd = normalize(c - cameraPosition); vS = pow(max(dot(vd, uSun),0.),5.); vD = length(c - cameraPosition); }",
    fragmentShader: "uniform sampler2D uTex; uniform vec3 uHzA; uniform vec3 uHzB; uniform float uDay; varying vec2 vUv; varying float vA; varying float vS; varying float vD;\n" +
      "void main(){ float a = texture2D(uTex, vUv).a*vA*0.75; vec3 col = mix(mix(vec3(0.04,0.045,0.06), vec3(0.4,0.48,0.7), vS), mix(vec3(0.55,0.56,0.58), vec3(0.95,0.93,0.9), vS), uDay) + mix(uHzA, uHzB, vS)*0.25; float f = 1. - exp(-vD*0.002); col = mix(col, mix(uHzA, uHzB, vS), f*0.6);\n" +
      " gl_FragColor = vec4(col, a);" + OUT + "}",
  }));
  var smokeMesh = new THREE.Mesh(sGeo, smokeMat); smokeMesh.frustumCulled = false; smokeMesh.layers.set(2); smokeMesh.renderOrder = 2; port.add(smokeMesh);

  /* ================= the camera stations, in page order ================= */
  // p: camera, l: look-at, f: vertical fov, s: lens shift (+ puts the subject right of centre, - left), v: (+ above centre), d: drift over the hold, m: a tall screen's own f (fov), v (lift), k (pull-back) and y (rise)
  var ST = {
    s2: { p: [-6, 22, -74], l: [16, 6, -330], f: 52, s: 0.14, d: [0, 0, -4], m: { v: -0.16, f: 64 } },
    live: { p: [-52, 9, -190], l: [-113, 16, -140], f: 44, s: -0.64, d: [-2, 0.5, 4], m: { c: 0.25 } },
    traps: { p: [38, 16, -126], l: [88, 2, -212], f: 46, s: 0.38, v: 0.38, d: [3, 0.3, -3] },   // high enough that the rocks, wreck and beacon sit above the card grid
    ways: { p: [-90, 6.5, -230], l: [-124, 3.5, -298], f: 44, s: -0.34, d: [-2, 0, -5] },
    flow: { p: [96, 17, -262], l: [126, 14, -346], f: 48, s: 0.36, d: [2, 0, -6], m: { c: 0.6 } },
    doctor: { p: [-156, 24, -384], l: [-222, -5, -413], f: 46, s: -0.34, d: [-4, -1, 1], m: { c: 0, k: 1.12 } },
    telegram: { p: [114, 7, -434], l: [160, 21, -498], f: 48, s: 0.36, d: [2, 0, -4], m: { c: 0.3 } },
    "try": { p: [-180, 6.5, -514], l: [-234, 8, -541], f: 46, s: -0.34, d: [-3, 0, -2] },
    open: { p: [178.5, 7.6, -537], l: [189, 3.2, -640], f: 46, s: 0.3, d: [0.5, 0, -6] },
    keel: { p: [-236, 12.5, -597], l: [-291, 7, -630], f: 42, s: 0, d: [-1.5, 0.4, -2] },
    foot: { p: [-60, 46, -560], l: [40, 8, -900], f: 50, s: 0, d: [0, 4, 0] },
  };


  var LIGHTS = [[0xffb070, 2200, 110, -214, 22, -410], [0xff6a28, 700, 60, -236, 9, -540], [0xff7a30, 900, 46, 214, 5, -582], [0xffa868, 1700, 70, -270, 8.5, -598]].map(function (l) { var p = new THREE.PointLight(l[0], l[1], l[2], 2); p.position.set(l[3], l[4], l[5]); port.add(p); return p; });
  var LBASE = LIGHTS.map(function (l) { return l.intensity; });
  var GLOWT = 0;
  return {
    stations: ST,
    dock: DK,
    mats: mat,
    mtn: mtnMat,
    resize: function (h) { glowMat.uniforms.uScale.value = h * 0.9; },
    /** day (1) or night (0): lit windows, lamps and lantern glows fade by day */
    setDay: function (k) {
      if (STATUE.n) { STATUE.n.visible = k < 0.5; STATUE.d.visible = k >= 0.5; }
      poolMat.opacity = 1 - 0.9 * k; mat.lamp.color.setScalar(1 - 0.55 * k);
      mat.facade.emissiveIntensity = 1.7 * (1 - 0.85 * k); mat.plaster.emissiveIntensity = 1.6 * (1 - 0.85 * k);
      glowMat.uniforms.uDim.value = 1 - 0.7 * k; glowMat.uniforms.uNight.value = 1 - k;
      LIGHTS.forEach(function (l, i) { l.intensity = LBASE[i] * (1 - 0.8 * k); });
    },
    update: function (T, cam, hk) {
      glowMat.uniforms.uTime.value = T; smokeMat.uniforms.uTime.value = T; mtnMat.uniforms.uHK.value = hk;
      for (var i = 0; i < BOATS.length; i++) { var b = BOATS[i]; b.g.position.y = b.y + Math.sin(T * 0.7 + b.ph) * 0.14; b.g.rotation.z = Math.sin(T * 0.53 + b.ph) * 0.018; b.g.rotation.x = Math.sin(T * 0.41 + b.ph * 1.3) * 0.012; }
      for (i = 0; i < SWAY.length; i++) { var w = SWAY[i]; w.g.rotation.set(Math.sin(T * w.sp + w.ph) * w.a * 0.6, w.ry + Math.sin(T * w.sp * 0.7 + w.ph) * w.a * 0.8, Math.sin(T * w.sp * 1.3 + w.ph * 2) * w.a, "YXZ"); }
      for (i = 0; i < CRANES.length; i++) { var c = CRANES[i]; c.g.rotation.y = c.base + Math.sin(T * c.sp + c.ph) * c.amp; }
      for (i = 0; i < BUOYS.length; i++) { var u = BUOYS[i]; u.g.position.y = Math.sin(T * 1.1 + u.ph) * 0.3; u.g.rotation.x = Math.sin(T * 0.9 + u.ph) * 0.08; u.g.rotation.z = Math.cos(T * 0.8 + u.ph) * 0.08; }
      if (T - GLOWT > 0.25) { GLOWT = T; drawClock(); }
    },
  };
}
