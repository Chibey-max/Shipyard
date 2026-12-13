// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
/* The festival dragon, in 2D: the same lantern dragon that flew over the bay (red and vermilion segments, a gold belly,
   gold fins and rings, two pairs of clawed legs, horns, whiskers and the glowing pearl it chases), drawn on a canvas so
   it can fly along a line on the page or circle the seal while a room loads.
   makeDragon(canvas, { path, len, r }) -> { draw(headS, T) } where path(s) gives { x, y, tx, ty } (point and unit tangent)
   in CSS pixels, headS is how far along the path the head is, len is the body's length and r the body's radius. */
export function makeDragon(canvas, o) {
  var g = canvas.getContext("2d"), N = 34, PI = Math.PI;
  var RED = "#b01a0c", RED2 = "#d0301a", GOLD = "#e0a83e", GOLD2 = "#f6cf6a";
  function fit() {
    var d = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    g.setTransform(d, 0, 0, d, 0, 0); return { w: w, h: h };
  }
  // the spine: points from the head back, each lifted off the path by a wave that runs from the head to the tail
  function spine(headS, T) {
    var pts = [], amp = o.amp == null ? o.r * 1.3 : o.amp;
    for (var k = 0; k <= N; k++) {
      var u = k / N, s = headS - u * o.len, p = o.path(s), nx = -p.ty, ny = p.tx;
      var off = Math.sin(u * 7.5 - T * 5.2) * amp * (0.25 + 0.75 * u) + Math.sin(u * 15 - T * 9) * amp * 0.12;
      pts.push({ x: p.x + nx * off, y: p.y + ny * off, u: u });
    }
    for (var i = 0; i <= N; i++) { var a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)], dx = a.x - b.x, dy = a.y - b.y, l = Math.hypot(dx, dy) || 1; pts[i].tx = dx / l; pts[i].ty = dy / l; }
    return pts;
  }
  function rad(u) { return o.r * (1 - Math.pow(u, 1.5) * 0.72); }
  function tri(x, y, ax, ay, w, h, col) { g.fillStyle = col; g.beginPath(); g.moveTo(x - ay * w, y + ax * w); g.lineTo(x + ay * w, y - ax * w); g.lineTo(x - ax * h * 0.4 + (-ay) * h, y - ay * h * 0.4 + ax * h); g.closePath(); g.fill(); }
  function draw(headS, T, alpha) {
    var sz = fit(); g.clearRect(0, 0, sz.w, sz.h); if (alpha === 0) return;
    g.save(); g.globalAlpha = alpha == null ? 1 : alpha;
    var P = spine(headS, T), R = o.r;
    // the pearl it chases, just ahead of the head
    var hp = o.path(headS + R * 3.2), pr = R * 0.75 + Math.sin(T * 4.4) * R * 0.06, py = hp.y - hp.tx * Math.sin(T * 2.2) * R * 0.4, px = hp.x + hp.ty * Math.sin(T * 2.2) * R * 0.4;
    var pg = g.createRadialGradient(px, py, 0, px, py, pr * 4); pg.addColorStop(0, "rgba(255,240,200,1)"); pg.addColorStop(0.22, "rgba(255,196,110,.9)"); pg.addColorStop(0.5, "rgba(255,140,60,.25)"); pg.addColorStop(1, "rgba(255,120,40,0)");
    g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr * 4, 0, 2 * PI); g.fill();
    // a glow under the whole body, like the lamps inside the lantern
    g.shadowColor = "rgba(255,110,40,.55)"; g.shadowBlur = R * 1.6;
    // the tail fins
    var t = P[N], tl = P[N - 1];
    [-1, 0, 1].forEach(function (f) { var a = Math.atan2(-t.ty, -t.tx) + f * 0.55, L = R * (f ? 2.2 : 2.8); g.fillStyle = f ? RED2 : GOLD; g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(t.x + Math.cos(a - 0.18) * L, t.y + Math.sin(a - 0.18) * L); g.lineTo(t.x + Math.cos(a + 0.18) * L, t.y + Math.sin(a + 0.18) * L); g.closePath(); g.fill(); });
    // the body, tail first: segments, a gold belly, a gold fin on the back, a ring on every fourth
    for (var k = N; k >= 1; k--) {
      var p = P[k], r = rad(p.u), nx = -p.ty, ny = p.tx;
      if (k === 9 || k === 22) [-1, 1].forEach(function (sd) { // the legs and their claws
        var lx = p.x + nx * r * 0.6 + p.tx * sd * r * 0.4, ly = p.y + ny * r * 0.6 + p.ty * sd * r * 0.4, ex = lx + nx * r * 1.4 - p.tx * r * 0.5, ey = ly + ny * r * 1.4 - p.ty * r * 0.5;
        g.strokeStyle = RED2; g.lineWidth = r * 0.42; g.lineCap = "round"; g.beginPath(); g.moveTo(lx, ly); g.lineTo(ex, ey); g.stroke();
        g.strokeStyle = GOLD2; g.lineWidth = Math.max(0.8, r * 0.14); for (var c = -1; c <= 1; c++) { g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + nx * r * 0.45 + p.tx * c * r * 0.35, ey + ny * r * 0.45 + p.ty * c * r * 0.35); g.stroke(); }
      });
      tri(p.x - nx * r * 0.85, p.y - ny * r * 0.85, p.tx, p.ty, r * 0.28, -r * 0.95, GOLD);
      g.fillStyle = k % 2 ? RED : RED2; g.beginPath(); g.arc(p.x, p.y, r, 0, 2 * PI); g.fill();
      g.save(); g.shadowBlur = 0; g.fillStyle = GOLD; g.beginPath(); g.ellipse(p.x + nx * r * 0.55, p.y + ny * r * 0.55, r * 0.62, r * 0.36, Math.atan2(p.ty, p.tx), 0, 2 * PI); g.fill();
      if (k % 4 === 0) { g.strokeStyle = GOLD2; g.lineWidth = Math.max(0.8, r * 0.16); g.beginPath(); g.ellipse(p.x, p.y, r * 0.35, r * 1.02, Math.atan2(p.ty, p.tx), 0, 2 * PI); g.stroke(); }
      g.restore();
    }
    // the head: a long red snout with a gold jaw, horns swept back, a gold mane, a glowing eye and whiskers
    var h = P[0], ax = h.tx, ay = h.ty, nx0 = -ay, ny0 = ax, Hl = R * 2.6, Hw = R * 1.15;
    function at(f, s) { return [h.x + ax * f * Hl + nx0 * s * Hw, h.y + ay * f * Hl + ny0 * s * Hw]; }
    function poly(pts, col) { g.fillStyle = col; g.beginPath(); pts.forEach(function (q, i) { var a = at(q[0], q[1]); if (i) g.lineTo(a[0], a[1]); else g.moveTo(a[0], a[1]); }); g.closePath(); g.fill(); }
    g.strokeStyle = GOLD; g.lineWidth = Math.max(1, R * 0.22); g.lineCap = "round";
    [-1, 1].forEach(function (sd) { var a = at(0.15, -0.55 + sd * 0.25), b = at(-0.55, -1.2 + sd * 0.35), c = at(-0.9, -1.1 + sd * 0.2); g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(b[0], b[1], c[0], c[1]); g.stroke(); });
    for (var m = 0; m < 4; m++) poly([[-0.1 - m * 0.18, -0.5], [-0.35 - m * 0.18, -1.15 + m * 0.08], [-0.25 - m * 0.18, -0.4]], m % 2 ? RED2 : GOLD);
    poly([[-0.25, -0.75], [0.35, -0.85], [0.95, -0.45], [1.08, -0.05], [0.95, 0.1], [0.2, 0.2], [-0.25, 0.6]], RED);
    poly([[0.05, 0.25], [0.95, 0.12], [1.0, 0.42], [0.3, 0.75], [-0.15, 0.7]], GOLD);
    poly([[0.92, -0.1], [1.1, -0.02], [1.02, 0.14]], GOLD2);
    g.save(); g.shadowColor = "rgba(255,220,120,.95)"; g.shadowBlur = R * 1.2; var e = at(0.42, -0.38); g.fillStyle = "#fff1b8"; g.beginPath(); g.arc(e[0], e[1], R * 0.24, 0, 2 * PI); g.fill(); g.restore();
    g.shadowBlur = 0; g.strokeStyle = GOLD2; g.lineWidth = Math.max(0.7, R * 0.08);
    [-1, 1].forEach(function (sd) { var a = at(0.85, 0.05 * sd), b = at(0.4, 0.9 + 0.5 * sd + Math.sin(T * 3 + sd) * 0.3), c = at(-0.4, 1.3 + 0.4 * sd + Math.sin(T * 3.4 + sd) * 0.4); g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(b[0], b[1], c[0], c[1]); g.stroke(); });
    g.restore();
  }
  return { draw: draw };
}

/* the flight along "How ME ID reaches Solidity": the dragon enters at station 1 and flies just above the stations,
   reaching each one as it lights (650 ms apart), then slows and coils around station 5, and keeps circling it */
export function flyFlow() {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  [].forEach.call(document.querySelectorAll(".yd-flow"), function (ol) {
    var cv = ol.querySelector(".yd-flow-dragon"); if (!cv) return;
    var RHO = 34, path = null, Lend = 0, raf = 0, t0 = 0, dr = null;
    function build() {
      var cb = cv.getBoundingClientRect(), pts = [].map.call(ol.querySelectorAll(".yd-mark"), function (m) { var r = m.getBoundingClientRect(); return [r.left + r.width / 2 - cb.left, r.top + r.height / 2 - cb.top]; });
      if (pts.length < 2) return false;
      var d0x = pts[1][0] - pts[0][0], d0y = pts[1][1] - pts[0][1], l0 = Math.hypot(d0x, d0y) || 1, dx = d0x / l0, dy = d0y / l0;
      var nx = dy, ny = -dx; if (Math.abs(dy) > Math.abs(dx)) { nx = -1; ny = 0; } // above a row of stations, left of a column
      var P = pts.map(function (p) { return [p[0] + nx * RHO, p[1] + ny * RHO]; }), cum = [0];
      for (var i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      Lend = cum[cum.length - 1];
      var c = pts[pts.length - 1], ex = P[P.length - 1][0] - P[P.length - 2][0], ey = P[P.length - 1][1] - P[P.length - 2][1], el = Math.hypot(ex, ey) || 1; ex /= el; ey /= el;
      path = function (s) {
        if (s <= 0) return { x: P[0][0] + dx * s, y: P[0][1] + dy * s, tx: dx, ty: dy };
        if (s >= Lend) { var th = (s - Lend) / RHO; return { x: c[0] + RHO * (nx * Math.cos(th) + ex * Math.sin(th)), y: c[1] + RHO * (ny * Math.cos(th) + ey * Math.sin(th)), tx: -nx * Math.sin(th) + ex * Math.cos(th), ty: -ny * Math.sin(th) + ey * Math.cos(th) }; }
        for (var k = 1; k < cum.length && cum[k] < s; k++);
        var a = P[k - 1], b = P[k], f = (s - cum[k - 1]) / (cum[k] - cum[k - 1]), tx = (b[0] - a[0]) / (cum[k] - cum[k - 1]), ty = (b[1] - a[1]) / (cum[k] - cum[k - 1]);
        return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, tx: tx, ty: ty };
      };
      dr = makeDragon(cv, { path: function (s) { return path(s); }, len: 190, r: 8, amp: 7 });
      return true;
    }
    function frame(now) {
      if (!document.body.contains(cv) || !ol.hasAttribute("data-in")) { raf = 0; if (dr) dr.draw(0, 0, 0); return; }
      var t = (now - t0) / 1000, F = 2.6, s;
      if (t < F) s = Lend * t / F; else { var tau = t - F, v0 = Lend / F, v1 = 55, k = 1.6; s = Lend + v1 * tau + (v0 - v1) / k * (1 - Math.exp(-k * tau)); }
      dr.draw(s, t, Math.min(1, t / 0.35));
      raf = requestAnimationFrame(frame);
    }
    function start() { if (raf || !build()) return; t0 = performance.now(); raf = requestAnimationFrame(frame); }
    new MutationObserver(function () { if (ol.hasAttribute("data-in")) setTimeout(start, 40); }).observe(ol, { attributes: true, attributeFilter: ["data-in"] });
    window.addEventListener("resize", function () { if (raf) build(); });
    if (ol.hasAttribute("data-in")) start();
  });
}

/* the loading curtain: the dragon circles the Shipyard seal until the room behind it is ready */
export function veilDragon() {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return function () {};
  var stop = false, rafs = [];
  [].forEach.call(document.querySelectorAll(".sy-veil-dragon"), function (cv, n) {
    var RHO = 74, cx = 120, cy = 120;
    var dr = makeDragon(cv, { len: RHO * 2 * Math.PI * 0.62, r: 6, amp: 5, path: function (s) { var th = s / RHO - Math.PI / 2; return { x: cx + RHO * Math.cos(th), y: cy + RHO * Math.sin(th), tx: -Math.sin(th), ty: Math.cos(th) }; } });
    var t0 = performance.now();
    (function f(now) {
      var h = document.documentElement, veil = cv.closest(".sy-veil");
      if (stop || !document.body.contains(cv) || ((h.classList.contains("deck-ready") || h.classList.contains("is-ready")) && (!veil || getComputedStyle(veil).visibility === "hidden"))) return;
      var t = ((now || t0) - t0) / 1000;
      dr.draw(t * 150, t, Math.min(1, Math.max(0, (t - 0.25) / 0.6)));
      rafs[n] = requestAnimationFrame(f);
    })();
  });
  return function () { stop = true; rafs.forEach(cancelAnimationFrame); };
}
