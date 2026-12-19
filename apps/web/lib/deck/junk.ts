// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
import { buildPort } from "./port";
import { buildYard } from "./yard";
import { syQuality } from "./quality";

/* Shipyard hero mock v3: a carved, weathered junk under fan-battened sails filling a moon-gate boathouse. three.js r158 (UMD build). */
export function mountJunk(THREE, canvas, opts) {
  var o = Object.assign({ sails: "rust", glow: 1, motion: true }, opts || {});
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: "high-performance" });
  // how much this device draws: the tier picks the pixel ratio, and the frames can lower it (quality.js)
  var Q = syQuality(renderer), PR = Q.pr();
  renderer.setPixelRatio(PR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x0b0807, 1);

  var V3 = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var scene = new THREE.Scene();
  var FOG = new THREE.Color(0x140d0a);
  scene.fog = new THREE.FogExp2(FOG, 0.0095);
  var camera = new THREE.PerspectiveCamera(38, 1, 0.5, 2600); camera.layers.enable(2);
  var world = new THREE.Group();
  scene.add(world);
  var bin = [];
  function keep(x) { bin.push(x); return x; }
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function mkCanvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function texOf(c, srgb, repeat) {
    var t = keep(new THREE.CanvasTexture(c));
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function tex(w, h, draw, repeat) { var c = mkCanvas(w, h); draw(c.getContext("2d"), w, h); return texOf(c, true, repeat); }
  function normalFrom(hc, k) {
    var w = hc.width, h = hc.height, src = hc.getContext("2d").getImageData(0, 0, w, h).data;
    var out = mkCanvas(w, h), g = out.getContext("2d"), im = g.createImageData(w, h), D = new Uint32Array(im.data.buffer), H = new Float32Array(w * h), kk = k / 255;
    for (var i = 0, j = 0; j < H.length; i += 4, j++) H[j] = src[i] * kk;
    for (var y = 0; y < h; y++) {
      var r0 = y * w, ru = ((y + h - 1) % h) * w, rd = ((y + 1) % h) * w;
      for (var x = 0; x < w; x++) {
        var dx = H[r0 + (x < w - 1 ? x + 1 : 0)] - H[r0 + (x ? x - 1 : w - 1)], dy = H[rd + x] - H[ru + x], nz = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        D[r0 + x] = 0xff000000 | (((nz * 255) | 0) << 16) | (((dy * nz * 127.5 + 127.5) | 0) << 8) | ((-dx * nz * 127.5 + 127.5) | 0);
      }
    }
    g.putImageData(im, 0, 0);
    return texOf(out, false, false);
  }

  var NOISE = [
    "float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
    "float vn(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),u.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),u.x),u.y);}",
    "float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}",
    "float fbm3(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}",
  ].join("\n");
  var OUT = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";

  /* ================= textures ================= */
  var stoneTex = tex(512, 512, function (g, w, h) {
    var r = rnd(7);
    g.fillStyle = "#2c2520"; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 1100; i++) { g.fillStyle = (r() < 0.55 ? "rgba(0,0,0," : "rgba(140,118,100,") + (0.02 + r() * 0.06) + ")"; g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 46, 0, 6.283); g.fill(); }
    g.strokeStyle = "rgba(0,0,0,0.42)"; g.lineWidth = 2;
    for (var y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (var x = ((y / 64) % 2) * 64; x < w; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); } }
  }, true);
  stoneTex.repeat.set(1 / 8, 1 / 8);

  var glowTex = tex(128, 128, function (g, w, h) {
    var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.22, "rgba(255,255,255,0.42)"); gr.addColorStop(0.55, "rgba(255,255,255,0.08)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });

  /* ================= sun, moon, sky and haze ================= */
  // Day and night. DN.k is 0 at night (the dark theme, the default) and 1 by day (the light theme); html[data-theme] picks
  // the target and the scene fades to it. At night a moon hangs up and to the left of the gate in a starry blue sky; by day
  // the sun is high and to the right, out of the picture, so only its light comes in. SUND always points at whichever is
  // up, so everything that followed the old sun (haze, smoke, sails, the water's highlight, the mountains) follows it.
  var MOOND = V3(-0.3, 0.2, -1).normalize(), DAYD = V3(0.42, 0.82, -0.38).normalize();
  // seen from inside the yard (before the gate) both stand in the moon gate: the sun a little above its middle, so its
  // light beams in through it; the moon higher and to the left, at an angle
  var HERO_SUN = V3(-0.09, 0.168, -1).normalize(), HERO_MOON = V3(0.07, 0.17, -1).normalize(), CEL = { k: -1, hk: -1, mw: -1, w: 0 }, _c1 = V3(0, 0, 0), _c2 = V3(0, 0, 0), _c3 = V3(0, 0, 0);
  // the Four ways view looks almost straight at the moon, so near that station the moon eases right, over open water,
  // instead of standing behind the heading; it moves while the camera flies in, so it never jumps
  var MOON_AT = [[V3(-90, 6.5, -230), V3(0.103, 0.19, -0.976).normalize()], [V3(178.5, 7.6, -537), V3(-0.52, 0.19, -0.832).normalize()]];   // Four ways, Built in the open
  function moonHere(out) {
    out.copy(MOOND); var w = 0;
    for (var i = 0; i < MOON_AT.length; i++) { var k = 1 - ss(30, 80, camera.position.distanceTo(MOON_AT[i][0])); if (k > 0) { out.lerp(MOON_AT[i][1], k); w += k; } }
    CEL.w = w; return out.normalize();
  }
  function themeDay() { return document.documentElement.dataset.theme === "light" ? 1 : 0; }
  var DN = { k: themeDay(), t: themeDay(), set: -1 }, UDAY = { value: DN.k };
  var SUND = MOOND.clone().lerp(DAYD, DN.k).normalize(), SUNV = SUND.clone().multiplyScalar(100);
  var dnObs = new MutationObserver(function () { DN.t = themeDay(); });
  dnObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  // skyBase: the gradient (warm toward the sun, dusk slate away from it); skyCol adds clouds, the sun disc and its glow,
  // mapped onto a tangent plane 100 units out so the disc matches the hero's old sky plane exactly.
  var SKYFN = [
    "uniform float uDay;",
    "float skyHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
    "vec3 skyBase(vec3 d){ float sl = max(length(d.xz), 1e-3), py = 5.5 + 100.*d.y/sl, az = clamp(dot(d.xz/sl, normalize(uSun.xz))*0.5 + 0.5, 0., 1.);",
    // night: deep blue overhead, a paler band low down, the moon's side a little lighter
    " vec3 night = mix(vec3(0.045,0.07,0.16), vec3(0.004,0.008,0.03), pow(clamp(py/60.,0.,1.), 0.6)) + vec3(0.04,0.06,0.13)*pow(az, 4.)*(1. - clamp(py/45.,0.,1.));",
    // day: clear blue going pale at the horizon, warmer toward the sun
    " vec3 day = mix(vec3(0.5,0.67,0.88), vec3(0.07,0.21,0.58), pow(clamp(py/55.,0.,1.), 0.5)) + vec3(0.42,0.34,0.2)*pow(max(dot(d, uSun), 0.), 6.)*0.55;",
    " return mix(night, day, uDay); }",
    "vec3 skyCol(vec3 d, float tm){ vec3 col = skyBase(d); float cs = dot(d, uSun);",
    " if (d.y > 0.0) {",
    // stars: a fixed field that twinkles, thinner near the horizon, gone by day
    "  vec2 sp = d.xz/(d.y + 0.35)*260.; vec2 sc = floor(sp); float sh = skyHash(sc), sb = step(0.982, sh)*smoothstep(0.03, 0.25, d.y);",
    "  float sr = length(fract(sp) - 0.5 - (vec2(skyHash(sc + 3.1), skyHash(sc + 7.7)) - 0.5)*0.6);",
    "  col += vec3(0.85,0.9,1.0) * sb * smoothstep(0.16, 0.0, sr) * (0.45 + 0.55*sin(tm*(1.5 + sh*3.) + sh*60.)) * (1. - uDay) * 1.6;",
    "  vec2 cu = d.xz/(d.y + 0.1)*0.9 + vec2(tm*0.003, tm*0.001); float caz = pow(max(dot(d.xz/max(length(d.xz), 1e-4), normalize(uSun.xz)), 0.), 5.);",
    "  float cd = smoothstep(mix(0.5, 0.63, uDay), 0.8, fbm(cu*1.2)) * smoothstep(0.0, 0.1, d.y) * (1. - smoothstep(0.9, 0.975, cs));",
    "  float cf = 0.55 + 0.7*fbm3(cu*3.3);",
    "  vec3 cn = mix(vec3(0.03,0.04,0.075), vec3(0.32,0.38,0.55), caz) * cf;",           // moonlit clouds, their edges toward the moon catching it
    "  vec3 cdy = mix(vec3(0.62,0.66,0.74), vec3(1.0,0.98,0.95), clamp(cf - 0.15, 0., 1.)) * (0.85 + 0.25*caz);", // white cumulus, grey bellies
    "  col = mix(col, mix(cn, cdy, uDay), cd*mix(0.8, 0.85, uDay)); }",
    " if (cs > 0.3) { vec3 q = d/cs - uSun; vec3 rg = normalize(cross(uSun, vec3(0.,1.,0.))); vec3 up = cross(rg, uSun);",
    "  vec2 p = vec2(dot(q, rg), dot(q, up))*100.; float r = length(p);",
    // the moon: a cool disc with darker seas and a soft blue halo
    "  float Rm = 5.2, mdisc = 1. - smoothstep(Rm - 0.15, Rm + 0.15, r); float sea = fbm(p*0.22 + 3.0), crat = fbm(p*0.9);",
    "  vec3 moon = vec3(0.92,0.94,1.0) * (1.55 - 0.55*smoothstep(0.45, 0.7, sea) - 0.15*crat) * (0.82 + 0.18*sqrt(max(1. - r*r/(Rm*Rm), 0.)));",
    "  vec3 night = mix(col, moon, mdisc) + vec3(0.25,0.33,0.6)*exp(-max(r - Rm, 0.)*0.11)*(1. - mdisc)*0.55;",
    // the sun by day: off the screen from every station, so mostly its glow
    "  float Rs = 6.0, sdisc = 1. - smoothstep(Rs - 0.2, Rs + 0.2, r);",
    "  vec3 day = mix(col, vec3(1.0,0.96,0.86)*3.2, sdisc) + vec3(1.0,0.88,0.66)*(exp(-max(r - Rs, 0.)*0.08)*0.25 + exp(-max(r - Rs, 0.)*0.5)*0.45)*(1. - sdisc);",
    "  col = mix(night, day, uDay); }",
    " return col; }",
  ].join("\n") + "\n";
  // Haze replaces three's fog in every built-in material. In the boathouse it is exactly the old FogExp2; out in the port
  // it thins, measures true distance, thickens near the water, and takes the sky's colour: warm toward the sun.
  var HZ = { A: { value: FOG.clone() }, B: { value: FOG.clone() }, P: { value: new THREE.Vector4(0.0095, 0, 0, 1) }, S: { value: SUND }, C: { value: 1e9 } };
  var HZA = new THREE.Color(0.022, 0.03, 0.06), HZB = new THREE.Color(0.14, 0.19, 0.33);
  function hazeShader(sh) {
    sh.uniforms.hzA = HZ.A; sh.uniforms.hzB = HZ.B; sh.uniforms.hzP = HZ.P; sh.uniforms.hzS = HZ.S; sh.uniforms.hzC = HZ.C;
    sh.vertexShader = sh.vertexShader.replace("#include <fog_pars_vertex>", "#include <fog_pars_vertex>\n#ifdef USE_FOG\nvarying vec3 vHzW;\n#endif")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\n#ifdef USE_FOG\n vHzW = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif");
    sh.fragmentShader = sh.fragmentShader.replace("#include <fog_pars_fragment>", "#include <fog_pars_fragment>\n#ifdef USE_FOG\nuniform vec3 hzA; uniform vec3 hzB; uniform vec4 hzP; uniform vec3 hzS; uniform float hzC; varying vec3 vHzW;\n#endif")
      .replace("#include <fog_fragment>", "#ifdef USE_FOG\n if (vHzW.y > hzC) discard;\n vec3 hzV = vHzW - cameraPosition; float hzL = max(length(hzV), 1e-3); float hzD = mix(vFogDepth, hzL, hzP.y);\n" +
        " float hzK = hzP.x * (1. + hzP.z * exp(-(abs(vHzW.y) + max(cameraPosition.y, 0.)) * 0.5 / hzP.w)); float hzF = 1. - exp(-hzK * hzK * hzD * hzD);\n" +
        " gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(hzA, hzB, pow(max(dot(hzV / hzL, hzS), 0.), 8.)), hzF);\n#endif");
  }
  function hazeMat(m) {
    if (!m || m.userData.hz || !m.fog || m.isShaderMaterial || m.isSpriteMaterial || m.isPointsMaterial) return;
    m.userData.hz = 1; var prev = m.onBeforeCompile, k = prev.toString();
    m.onBeforeCompile = function (sh, r) { prev.call(this, sh, r); hazeShader(sh); };
    m.customProgramCacheKey = function () { return k + "|hz"; };
  }

  /* ================= hull shape (the textures follow it) ================= */
  var L = 17, B = 5.4, Y0 = -1.2, YR = 7.2;
  function clamp01(v) { return Math.min(1, Math.max(0, v)); }
  function sstep(a, b, x) { var q = clamp01((x - a) / (b - a)); return q * q * (3 - 2 * q); }
  function hw(t) { return (B / 2) * (0.58 + 0.42 * Math.sin(Math.PI * clamp01(t * 0.96 + 0.02))) * (1 + 0.05 * t); }
  function htop(t) { return 2.55 + 1.9 * Math.pow(1 - t, 3.4) + 3.2 * Math.pow(t, 4.5); }
  function hbot(t) { return -1.1 + 1.5 * Math.pow(1 - t, 3) + 0.6 * Math.pow(t, 5); }
  // depth of the carved band under the rail: deeper at the bow and much deeper along the stern castle
  function band(t) { return 0.95 + 0.5 * sstep(0.25, 0.03, t) + 1.0 * sstep(0.62, 0.9, t); }
  function X(t) { return -L / 2 + t * L; }

  // Hull side. u = t along the hull (0 bow, 1 stern), v = absolute height, so the waterline stays level while the
  // planks, the carved band and the wales follow the sheer. Everything that follows the sheer is drawn flat
  // (y = depth below the rail) and then sheared column by column onto the hull.
  var HW = 2048, HH = 1024, PU = HH / YR, GOLD = "#c4974e";
  function topPx(x) { return (1 - (htop(x / HW) - Y0) / YR) * HH; }
  function bandPx(x) { return band(x / HW) * PU; }
  // height layers are read back for normal maps: drawn on the CPU, since reading a GPU canvas back can stall for seconds
  function layer(fill, cpu) { var cv = mkCanvas(HW, HH), g = cv.getContext("2d", cpu ? { willReadFrequently: true } : undefined); g.fillStyle = fill; g.fillRect(0, 0, HW, HH); return cv; }
  function shear(src, fill, cpu) {
    var out = layer(fill, cpu), g = out.getContext("2d");
    for (var x = 0; x < HW; x += 2) g.drawImage(src, x, 0, 2, HH, x, topPx(x + 1), 2, HH);
    return out;
  }
  function cloud(p, cx, cy, s, f) {
    f = f || 1;
    [[-1.0, 0.18, 0.5], [0.05, -0.22, 0.68], [1.05, 0.16, 0.45]].forEach(function (lb) {
      var ox = cx + lb[0] * s * f, oy = cy + lb[1] * s, R = lb[2] * s;
      for (var a = 0, first = true; a <= Math.PI * 3.1; a += 0.16) {
        var rr = R * (1 - a / (Math.PI * 3.6)), qx = ox + Math.cos(a) * rr * f, qy = oy - Math.sin(a) * rr;
        if (first) { p.moveTo(qx, qy); first = false; } else p.lineTo(qx, qy);
      }
    });
    p.moveTo(cx - 1.45 * s * f, cy + 0.6 * s); p.quadraticCurveTo(cx, cy + 1.0 * s, cx + 1.5 * s * f, cy + 0.55 * s);
    p.bezierCurveTo(cx + 2.1 * s * f, cy + 0.5 * s, cx + 2.4 * s * f, cy - 0.15 * s, cx + 3.0 * s * f, cy + 0.15 * s);
  }
  var hullC, hullHC, hullEC, hullRC;
  (function () {
    var fC = layer("#1a110b"), fH = layer("#808080", true), fE = layer("#000"), fR = layer("rgb(0,190,0)");
    var c = fC.getContext("2d"), h = fH.getContext("2d"), e = fE.getContext("2d"), m = fR.getContext("2d"), r = rnd(3), i, k, q;
    function grey(v) { v = v | 0; return "rgb(" + v + "," + v + "," + v + ")"; }
    function strip(x0, x1, d0, d1) {
      var p = new Path2D(), x;
      for (x = x0; x < x1; x += 8) p.lineTo(x, d0(x)); p.lineTo(x1, d0(x1));
      for (x = x1; x > x0; x -= 8) p.lineTo(x, d1(x)); p.lineTo(x0, d1(x0));
      p.closePath(); return p;
    }
    function goldFill(p, hv) { c.fillStyle = GOLD; c.fill(p); h.fillStyle = grey(hv || 215); h.fill(p); m.fillStyle = "rgb(0,105,85)"; m.fill(p); }
    function goldStroke(p, w, hv) {
      [c, h, m].forEach(function (g) { g.lineCap = "round"; g.lineJoin = "round"; });
      c.strokeStyle = "rgba(30,14,5,0.9)"; c.lineWidth = w + 2.5; c.stroke(p);
      c.strokeStyle = GOLD; c.lineWidth = w; c.stroke(p);
      h.strokeStyle = grey(hv || 210); h.lineWidth = w; h.stroke(p);
      m.strokeStyle = "rgb(0,105,85)"; m.lineWidth = w; m.stroke(p);
    }

    // weathered planks, sheer-parallel
    var y = 0;
    while (y < HH) {
      var ph = 0.2 * PU + r() * 0.06 * PU, tone = 0.72 + r() * 0.4, x = -r() * 400;
      while (x < HW) {
        var len = 260 + r() * 520, t2 = tone * (0.86 + r() * 0.26), wz = r() * 0.45;
        c.fillStyle = "rgb(" + ((76 * t2 * (1 - wz) + 92 * wz) | 0) + "," + ((54 * t2 * (1 - wz) + 84 * wz) | 0) + "," + ((37 * t2 * (1 - wz) + 74 * wz) | 0) + ")";
        c.fillRect(x, y, len, ph);
        for (k = 0; k < 10; k++) { c.fillStyle = "rgba(0,0,0," + (0.05 + r() * 0.1) + ")"; c.fillRect(x + r() * len * 0.3, y + r() * ph, len * (0.4 + r() * 0.6), 1); }
        for (k = 0; k < 5; k++) { c.fillStyle = "rgba(220,200,170," + r() * 0.05 + ")"; c.fillRect(x + r() * len * 0.5, y + r() * ph, len * r() * 0.6, 1); }
        h.fillStyle = grey(160 + r() * 30); h.fillRect(x + 2, y + 1.5, len - 4, ph - 3);
        c.fillStyle = "rgba(0,0,0,0.75)"; c.fillRect(x, y, 2.5, ph); h.fillStyle = grey(70); h.fillRect(x, y, 2.5, ph);
        c.fillStyle = "rgba(12,8,5,0.95)"; c.fillRect(x + 8, y + ph * 0.3, 3, 3); c.fillRect(x + 8, y + ph * 0.66, 3, 3);
        x += len;
      }
      c.fillStyle = "rgba(0,0,0,0.8)"; c.fillRect(0, y + ph - 2, HW, 2); h.fillStyle = grey(40); h.fillRect(0, y + ph - 2, HW, 2);
      y += ph;
    }
    // scuppers with rust and water streaks
    for (var sx = 150; sx < HW - 40; sx += 120 + r() * 70) {
      var sy = bandPx(sx) + 0.5 * PU, sl = 60 + r() * 200, rust = r() < 0.4;
      var sg = c.createLinearGradient(0, sy, 0, sy + sl); sg.addColorStop(0, rust ? "rgba(70,30,12,0.45)" : "rgba(8,5,3,0.4)"); sg.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = sg; c.fillRect(sx + 2, sy, 4 + r() * 6, sl);
      c.fillStyle = "#070403"; c.fillRect(sx, sy - 4, 12, 7); h.fillStyle = grey(50); h.fillRect(sx, sy - 4, 12, 7);
    }
    // a teal stripe between the first two wales, edged in gold
    var stripe = strip(0, HW, function (x) { return bandPx(x) + 0.24 * PU; }, function (x) { return bandPx(x) + 0.4 * PU; });
    c.fillStyle = "#1d362f"; c.fill(stripe); h.fillStyle = grey(165); h.fill(stripe);
    goldFill(strip(0, HW, function (x) { return bandPx(x) + 0.24 * PU; }, function (x) { return bandPx(x) + 0.255 * PU; }), 190);
    goldFill(strip(0, HW, function (x) { return bandPx(x) + 0.385 * PU; }, function (x) { return bandPx(x) + 0.4 * PU; }), 190);
    // painted shadow under each wale (no shadow maps in the scene)
    [[0.2, 0.26], [1.045, 0.22], [1.83, 0.2]].forEach(function (wv) {
      for (k = 0; k < 6; k++) {
        var d0 = wv[0] + (wv[1] * k) / 6, d1 = d0 + wv[1] / 6;
        c.fillStyle = "rgba(0,0,0," + (0.5 * (1 - k / 6)) + ")";
        c.fill(strip(0, HW, function (x) { return bandPx(x) + d0 * PU; }, function (x) { return bandPx(x) + d1 * PU; }));
      }
    });

    // the carved band: oxblood lacquer, gold rules, framed panels
    var bandP = strip(0, HW, function () { return 0.1 * PU; }, bandPx);
    c.fillStyle = "#3a130c"; c.fill(bandP); h.fillStyle = grey(150); h.fill(bandP); m.fillStyle = "rgb(0,150,0)"; m.fill(bandP);
    c.save(); c.clip(bandP);
    for (i = 0; i < 1800; i++) { c.fillStyle = "rgba(255,190,150," + r() * 0.045 + ")"; c.fillRect(r() * HW, r() * 2.2 * PU, 1 + r() * 12, 1); }
    for (i = 0; i < 300; i++) { c.fillStyle = "rgba(10,4,2," + (0.06 + r() * 0.12) + ")"; c.fillRect(r() * HW, r() * 2.2 * PU, 2 + r() * 30, 1 + r() * 3); }
    c.restore();
    goldFill(strip(0, HW, function () { return 0.13 * PU; }, function () { return 0.165 * PU; }));
    goldFill(strip(0, HW, function (x) { return bandPx(x) - 0.085 * PU; }, function (x) { return bandPx(x) - 0.05 * PU; }));
    var pTop = 0.24 * PU;
    function pBot(x) { return bandPx(x) - 0.15 * PU; }
    function panel(x0, x1) {
      var p = new Path2D(); p.moveTo(x0, pTop); p.lineTo(x1, pTop); p.lineTo(x1, pBot(x1)); p.lineTo(x0, pBot(x0)); p.closePath();
      c.fillStyle = "#45180f"; c.fill(p); h.fillStyle = grey(128); h.fill(p);
      goldStroke(p, 3, 200);
    }
    function cloudAt(cx, cy, s, f, w) { var p = new Path2D(); cloud(p, cx, cy, s, f); goldStroke(p, w || 2.5, 215); }
    // bow panel
    panel(0.006 * HW, 0.07 * HW); cloudAt(0.03 * HW, (pTop + pBot(0.038 * HW)) / 2, 15, 1);
    // cloud panels amidships
    var nP = 6, ga = 12, x0p = 0.372 * HW, x1p = 0.748 * HW, pw = (x1p - x0p - ga * (nP - 1)) / nP;
    for (i = 0; i < nP; i++) {
      var a0 = x0p + i * (pw + ga), a1 = a0 + pw, mid = (a0 + a1) / 2;
      panel(a0, a1); cloudAt(mid - pw * 0.12, (pTop + pBot(mid)) / 2, Math.min(pw * 0.16, (pBot(a0) - pTop) * 0.22), i % 2 ? -1 : 1);
    }

    // the dragon relief near the bow, chasing forward
    var dx0 = 0.078 * HW, dx1 = 0.364 * HW; panel(dx0, dx1);
    (function () {
      var xh = dx0 + 92, xt = dx1 - 18;
      function cy(x) { return (pTop + pBot(x)) / 2; }
      function amp(x) { return (pBot(x) - pTop) * 0.16; }
      function thk(s) { return (pBot(xh) - pTop) * 0.25 * (1 - 0.72 * Math.pow(s, 1.25)); }
      function C(s) { var x = xh + s * (xt - xh); return [x, cy(x) + amp(x) * Math.sin(s * Math.PI * 3.5 + 0.5)]; }
      function Nn(s) { var a = C(Math.max(0, s - 0.004)), b = C(Math.min(1, s + 0.004)), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; }
      [0.2, 0.45, 0.68, 0.9].forEach(function (s, n) {
        var p = C(s), off = Math.sin(s * Math.PI * 3.5 + 0.5);
        cloudAt(p[0] - 10, cy(p[0]) - (off >= 0 ? 1 : -1) * amp(p[0]) * 1.3, (pBot(p[0]) - pTop) * 0.1, n % 2 ? 1 : -1, 2);
      });
      var N = 140, up = [], dn = [];
      for (q = 0; q <= N; q++) { var s = q / N, p = C(s), n = Nn(s), th = thk(s) / 2; up.push([p[0] + n[0] * th, p[1] + n[1] * th]); dn.push([p[0] - n[0] * th, p[1] - n[1] * th]); }
      var body = new Path2D(); body.moveTo(up[0][0], up[0][1]);
      for (q = 1; q <= N; q++) body.lineTo(up[q][0], up[q][1]);
      for (q = N; q >= 0; q--) body.lineTo(dn[q][0], dn[q][1]);
      body.closePath();
      var tl = C(1), tn = Nn(1), tail = new Path2D(), tw = thk(1) * 2.2;
      tail.moveTo(tl[0], tl[1]); tail.quadraticCurveTo(tl[0] + tw * 0.8, tl[1] - tw * 1.4 + tn[1] * tw, tl[0] + tw * 1.6, tl[1] - tw * 0.6);
      tail.quadraticCurveTo(tl[0] + tw * 0.9, tl[1] - tw * 0.1, tl[0] + tw * 1.5, tl[1] + tw * 0.8); tail.quadraticCurveTo(tl[0] + tw * 0.6, tl[1] + tw * 0.5, tl[0], tl[1]);
      var fins = new Path2D();
      for (q = 6; q < N - 8; q += 5) {
        var fa = up[q], fb = up[q + 3], fn = Nn((q + 1.5) / N), fh = thk(q / N) * 0.6;
        fins.moveTo(fa[0], fa[1]); fins.lineTo((fa[0] + fb[0]) / 2 + fn[0] * fh + 4, (fa[1] + fb[1]) / 2 + fn[1] * fh); fins.lineTo(fb[0], fb[1]); fins.closePath();
      }
      var legs = new Path2D(), claws = new Path2D();
      [[0.1, -1], [0.3, 1], [0.56, -1], [0.74, 1]].forEach(function (lg) {
        var s = lg[0], p = C(s), n = Nn(s), th = thk(s), sd = lg[1];
        var bx = p[0] + n[0] * th * 0.3 * sd, by = p[1] + n[1] * th * 0.3 * sd;
        var kx = bx + n[0] * th * 0.95 * sd - th * 0.55, ky = by + n[1] * th * 0.95 * sd;
        var fx = kx + th * 0.7, fy = ky + n[1] * th * 0.45 * sd;
        legs.moveTo(bx, by); legs.quadraticCurveTo(kx, ky, fx, fy);
        for (var cl = -1; cl <= 1; cl++) { claws.moveTo(fx, fy); claws.lineTo(fx + th * 0.38, fy + n[1] * sd * th * 0.18 + cl * th * 0.22); }
      });
      var h0 = C(0), t0 = thk(0), hx = h0[0], hy = h0[1];
      var head = new Path2D();
      head.moveTo(hx + 4, hy - t0 * 0.55);
      head.quadraticCurveTo(hx - t0 * 0.5, hy - t0 * 1.05, hx - t0 * 1.1, hy - t0 * 0.6);
      head.quadraticCurveTo(hx - t0 * 1.9, hy - t0 * 0.55, hx - t0 * 2.5, hy - t0 * 0.2);
      head.quadraticCurveTo(hx - t0 * 2.68, hy + t0 * 0.05, hx - t0 * 2.35, hy + t0 * 0.1);
      head.lineTo(hx - t0 * 1.3, hy + t0 * 0.14);
      head.lineTo(hx - t0 * 2.1, hy + t0 * 0.56);
      head.quadraticCurveTo(hx - t0 * 1.2, hy + t0 * 0.78, hx + 4, hy + t0 * 0.5);
      head.closePath();
      var horn = new Path2D();
      horn.moveTo(hx - t0 * 0.9, hy - t0 * 0.8); horn.quadraticCurveTo(hx - t0 * 0.2, hy - t0 * 1.7, hx + t0 * 0.9, hy - t0 * 1.55);
      horn.moveTo(hx - t0 * 0.6, hy - t0 * 0.75); horn.quadraticCurveTo(hx + t0 * 0.1, hy - t0 * 1.35, hx + t0 * 1.1, hy - t0 * 1.15);
      var whisk = new Path2D();
      whisk.moveTo(hx - t0 * 2.3, hy - t0 * 0.05); whisk.bezierCurveTo(hx - t0 * 2.0, hy - t0 * 1.3, hx - t0 * 0.6, hy - t0 * 1.9, hx + t0 * 0.4, hy - t0 * 2.0);
      whisk.moveTo(hx - t0 * 2.0, hy + t0 * 0.5); whisk.bezierCurveTo(hx - t0 * 1.6, hy + t0 * 1.4, hx - t0 * 0.4, hy + t0 * 1.3, hx + t0 * 0.6, hy + t0 * 1.55);
      var mane = new Path2D();
      for (k = 0; k < 4; k++) { var mx = hx + t0 * (0.1 + k * 0.45), my = hy - t0 * (0.45 - k * 0.05); mane.moveTo(mx, my); mane.quadraticCurveTo(mx + t0 * 0.4, my - t0 * 0.9, mx + t0 * 0.95, my - t0 * 0.75); }
      // dark relief edge first, then the gilded forms
      [c, h, m].forEach(function (g) { g.lineCap = "round"; g.lineJoin = "round"; });
      c.strokeStyle = "rgba(25,11,4,0.92)"; c.lineWidth = 5;
      [body, head, tail, fins].forEach(function (p) { c.stroke(p); });
      c.lineWidth = Math.max(3, t0 * 0.3) + 3; c.stroke(legs); c.lineWidth = 6; c.stroke(horn); c.stroke(mane); c.lineWidth = 4.5; c.stroke(whisk); c.stroke(claws);
      var gg = c.createLinearGradient(0, pTop, 0, pBot(xh)); gg.addColorStop(0, "#f0c878"); gg.addColorStop(0.55, "#d0a254"); gg.addColorStop(1, "#8a6028");
      c.fillStyle = gg; c.strokeStyle = gg;
      [fins, tail, body, head].forEach(function (p) { c.fill(p); });
      c.lineWidth = Math.max(3, t0 * 0.3); c.stroke(legs); c.lineWidth = 3.2; c.stroke(horn); c.stroke(mane); c.lineWidth = 2; c.stroke(whisk); c.stroke(claws);
      // heights: a rounded body built from nested strokes, then the rest
      h.fillStyle = grey(200); [fins, tail, head].forEach(function (p) { h.fill(p); });
      for (var lvl = 0; lvl < 4; lvl++) {
        h.strokeStyle = grey(190 + lvl * 18);
        for (q = 0; q < N; q++) { var pa = C(q / N), pb = C((q + 1) / N); h.lineWidth = thk(q / N) * (1 - lvl * 0.23); h.beginPath(); h.moveTo(pa[0], pa[1]); h.lineTo(pb[0], pb[1]); h.stroke(); }
      }
      h.strokeStyle = grey(215); h.lineWidth = Math.max(3, t0 * 0.3); h.stroke(legs); h.lineWidth = 3.2; h.stroke(horn); h.stroke(mane); h.lineWidth = 2; h.stroke(whisk); h.stroke(claws);
      m.fillStyle = "rgb(0,105,85)"; m.strokeStyle = "rgb(0,105,85)"; [fins, tail, body, head].forEach(function (p) { m.fill(p); }); m.lineWidth = 6; [legs, horn, mane, whisk].forEach(function (p) { m.stroke(p); });
      // scales, mouth and eye
      var sc = new Path2D();
      for (q = 4; q < N - 3; q += 2) {
        var s2 = q / N, p2 = C(s2), n2 = Nn(s2), th2 = thk(s2);
        for (var row = -1; row <= 1; row++) { var ox = p2[0] + n2[0] * th2 * 0.26 * row, oy = p2[1] + n2[1] * th2 * 0.26 * row, rr = th2 * 0.16; sc.moveTo(ox, oy - rr); sc.arc(ox, oy, rr, -Math.PI / 2, Math.PI / 2, false); }
      }
      c.strokeStyle = "rgba(90,52,16,0.45)"; c.lineWidth = 1.3; c.stroke(sc); h.strokeStyle = grey(175); h.lineWidth = 1.4; h.stroke(sc);
      c.strokeStyle = "rgba(25,11,4,0.95)"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(hx - t0 * 2.3, hy + t0 * 0.12); c.lineTo(hx - t0 * 1.3, hy + t0 * 0.2); c.lineTo(hx - t0 * 2.0, hy + t0 * 0.48); c.stroke();
      c.fillStyle = "#1a0c05"; c.beginPath(); c.arc(hx - t0 * 1.1, hy - t0 * 0.33, t0 * 0.17, 0, 6.283); c.fill();
      c.fillStyle = "#f3d9a0"; c.beginPath(); c.arc(hx - t0 * 1.13, hy - t0 * 0.37, t0 * 0.06, 0, 6.283); c.fill();
    })();

    // stern castle: a gallery of four lit lattice windows over a run of clouds
    var sp0 = 0.756 * HW, sp1 = 0.965 * HW; panel(sp0, sp1);
    function win(x, y0, w, hh) {
      c.fillStyle = "#e9a456"; c.fillRect(x, y0, w, hh);
      var gl = c.createRadialGradient(x + w / 2, y0 + hh * 0.6, 2, x + w / 2, y0 + hh * 0.6, hh * 0.8); gl.addColorStop(0, "rgba(255,232,175,0.65)"); gl.addColorStop(1, "rgba(150,55,18,0.35)");
      c.fillStyle = gl; c.fillRect(x, y0, w, hh);
      e.fillStyle = "#fff"; e.fillRect(x, y0, w, hh); h.fillStyle = grey(96); h.fillRect(x, y0, w, hh);
      c.fillStyle = "#2a0e08"; e.fillStyle = "#000"; h.fillStyle = grey(178);
      for (var a = 0; a <= 4; a++) { var bx = x + (w * a) / 4 - 2; c.fillRect(bx, y0, 4, hh); e.fillRect(bx, y0, 4, hh); h.fillRect(bx, y0, 4, hh); }
      for (a = 0; a <= 5; a++) { var by = y0 + (hh * a) / 5 - 2; c.fillRect(x, by, w, 4); e.fillRect(x, by, w, 4); h.fillRect(x, by, w, 4); }
      var fp = new Path2D(); fp.rect(x - 6, y0 - 6, w + 12, hh + 12); goldStroke(fp, 4, 225);
    }
    var nw = 4, wg = 26, ww2 = (sp1 - sp0 - 40 - wg * (nw - 1)) / nw;
    for (i = 0; i < nw; i++) win(sp0 + 20 + i * (ww2 + wg), 0.38 * PU, ww2, 0.72 * PU);
    for (var cxp = sp0 + 46; cxp < sp1 - 60; cxp += 92) { var room = pBot(cxp) - 1.24 * PU; if (room > 26) cloudAt(cxp, 1.24 * PU + room / 2, Math.min(18, room * 0.24), (cxp / 92) % 2 > 1 ? 1 : -1, 2); }
    panel(0.972 * HW, 0.996 * HW);

    // the oculus at the bow
    var ex = 0.034 * HW, ey = bandPx(ex) + 0.62 * PU, erx = 0.4 * PU, ery = 0.27 * PU;
    c.fillStyle = "#d8cab2"; c.beginPath(); c.ellipse(ex, ey, erx, ery, 0, 0, 6.283); c.fill();
    c.fillStyle = "#7a160e"; c.beginPath(); c.arc(ex - erx * 0.12, ey, ery * 0.66, 0, 6.283); c.fill();
    c.fillStyle = "#0b0706"; c.beginPath(); c.arc(ex - erx * 0.12, ey, ery * 0.38, 0, 6.283); c.fill();
    c.fillStyle = "rgba(255,255,255,0.75)"; c.beginPath(); c.arc(ex - erx * 0.22, ey - ery * 0.2, ery * 0.11, 0, 6.283); c.fill();
    c.strokeStyle = GOLD; c.lineWidth = 5; c.beginPath(); c.ellipse(ex, ey, erx + 3, ery + 3, 0, 0, 6.283); c.stroke();
    c.strokeStyle = "#0b0706"; c.lineWidth = 7; c.beginPath(); c.moveTo(ex - erx * 1.1, ey - ery * 1.3); c.quadraticCurveTo(ex, ey - ery * 1.95, ex + erx * 1.15, ey - ery * 1.15); c.stroke();
    h.fillStyle = grey(205); h.beginPath(); h.ellipse(ex, ey, erx + 3, ery + 3, 0, 0, 6.283); h.fill();
    m.fillStyle = "rgb(0,120,0)"; m.beginPath(); m.ellipse(ex, ey, erx + 3, ery + 3, 0, 0, 6.283); m.fill();

    hullC = shear(fC, "#120c08"); hullHC = shear(fH, "#808080", true); hullEC = shear(fE, "#000"); hullRC = shear(fR, "rgb(0,190,0)");
    // level features: wet zone and tide line near the water, grime everywhere
    var g = hullC.getContext("2d");
    function pyA(Yv) { return (1 - (Yv - Y0) / YR) * HH; }
    var wet = g.createLinearGradient(0, pyA(1.1), 0, pyA(Y0));
    wet.addColorStop(0, "rgba(6,8,6,0)"); wet.addColorStop(0.18, "rgba(6,8,6,0.45)"); wet.addColorStop(0.5, "rgba(4,6,5,0.85)"); wet.addColorStop(1, "rgba(3,4,4,0.95)");
    g.fillStyle = wet; g.fillRect(0, pyA(1.1), HW, pyA(Y0) - pyA(1.1));
    for (i = 0; i < 1400; i++) { g.fillStyle = "rgba(180,170,150," + r() * 0.08 + ")"; g.fillRect(r() * HW, pyA(0.55) + (r() - 0.5) * 0.25 * PU, 2 + r() * 14, 1 + r() * 2); }
    for (i = 0; i < 500; i++) {
      var gx = r() * HW, gy = r() * HH, gr0 = 10 + r() * 60, gg2 = g.createRadialGradient(gx, gy, 0, gx, gy, gr0);
      gg2.addColorStop(0, "rgba(10,6,3," + (0.04 + r() * 0.08) + ")"); gg2.addColorStop(1, "rgba(10,6,3,0)"); g.fillStyle = gg2; g.fillRect(gx - gr0, gy - gr0, gr0 * 2, gr0 * 2);
    }
  })();
  var hullMap = texOf(hullC, true, false), hullNormal = normalFrom(hullHC, 3.0), hullEmit = texOf(hullEC, true, false), hullRM = texOf(hullRC, false, false);

  // Balustrade panels: lacquered fretwork with cut-out lattice (alpha-tested).
  var railTex = tex(256, 128, function (g, w, h) {
    g.fillStyle = "#4a1a10"; g.fillRect(0, 0, w, h);
    var cols = 3, gap = 10, cw = (w - 24 - gap * (cols - 1)) / cols, top = 20, ch = h - 40;
    g.globalCompositeOperation = "destination-out";
    for (var i = 0; i < cols; i++) g.fillRect(12 + i * (cw + gap), top, cw, ch);
    g.globalCompositeOperation = "source-over";
    g.strokeStyle = "#4a1a10"; g.fillStyle = "#4a1a10"; g.lineWidth = 8;
    for (i = 0; i < cols; i++) {
      var x = 12 + i * (cw + gap);
      g.strokeRect(x + cw * 0.27, top + ch * 0.27, cw * 0.46, ch * 0.46);
      g.fillRect(x + cw / 2 - 4, top, 8, ch * 0.27); g.fillRect(x + cw / 2 - 4, top + ch * 0.73, 8, ch * 0.27);
      g.fillRect(x, top + ch / 2 - 4, cw * 0.27, 8); g.fillRect(x + cw * 0.73, top + ch / 2 - 4, cw * 0.27, 8);
    }
    g.fillStyle = "#b88a45"; g.fillRect(0, 7, w, 4); g.fillRect(0, h - 11, w, 4);
  }, true);

  // Sails: cloth bolts, seams, patches, stains, grime. u = chordwise (luff to leech), v = height.
  var sailC = mkCanvas(1024, 1024), sailHC = mkCanvas(1024, 1024);
  (function () {
    var g = sailC.getContext("2d"), gh = sailHC.getContext("2d", { willReadFrequently: true }), w = 1024, h = 1024, r = rnd(11), nb = 15, bw = w / nb;
    gh.fillStyle = "#808080"; gh.fillRect(0, 0, w, h);
    for (var b = 0; b < nb; b++) {
      var t = 0.84 + r() * 0.16; g.fillStyle = "rgb(" + ((255 * t) | 0) + "," + ((246 * t) | 0) + "," + ((236 * t) | 0) + ")"; g.fillRect(b * bw, 0, bw + 1, h);
      for (var k = 0; k < 40; k++) { g.fillStyle = "rgba(90,50,20," + r() * 0.05 + ")"; g.fillRect(b * bw + r() * bw, 0, 1, h); }
    }
    for (var i = 0; i < 9; i++) {
      var pw = 50 + r() * 120, phh = 40 + r() * 110, px = r() * (w - pw), py = r() * (h - phh), pt = 0.82 + r() * 0.25;
      g.fillStyle = "rgba(" + ((235 * pt) | 0) + "," + ((220 * pt) | 0) + "," + ((205 * pt) | 0) + ",0.22)"; g.fillRect(px, py, pw, phh);
      g.setLineDash([3, 4]); g.strokeStyle = "rgba(50,25,10,0.5)"; g.lineWidth = 1.5; g.strokeRect(px + 3, py + 3, pw - 6, phh - 6); g.setLineDash([]);
      gh.fillStyle = "#9a9a9a"; gh.fillRect(px, py, pw, phh);
    }
    for (i = 0; i < 380; i++) {
      var sx = r() * w, sy = r() * h, sr = 8 + r() * 70, gg = g.createRadialGradient(sx, sy, 0, sx, sy, sr);
      gg.addColorStop(0, "rgba(70,36,12," + (0.03 + r() * 0.06) + ")"); gg.addColorStop(1, "rgba(70,36,12,0)"); g.fillStyle = gg; g.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    }
    for (b = 1; b < nb; b++) {
      g.fillStyle = "rgba(55,28,10,0.2)"; g.fillRect(b * bw - 1, 0, 2, h);
      gh.fillStyle = "#686868"; gh.fillRect(b * bw - 2, 0, 4, h);
      g.fillStyle = "rgba(40,20,8,0.18)"; for (var sy2 = 0; sy2 < h; sy2 += 9) g.fillRect(b * bw + 3, sy2, 1.5, 4);
    }
    var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(255,240,220,0.08)"); gr.addColorStop(0.7, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(40,20,8,0.3)");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    var ge = g.createLinearGradient(0, 0, w, 0); ge.addColorStop(0, "rgba(20,10,4,0.55)"); ge.addColorStop(0.025, "rgba(0,0,0,0)"); ge.addColorStop(0.975, "rgba(0,0,0,0)"); ge.addColorStop(1, "rgba(20,10,4,0.6)");
    g.fillStyle = ge; g.fillRect(0, 0, w, h);
  })();
  var sailMap = texOf(sailC, true, false), sailNormal = normalFrom(sailHC, 2.0);

  var woodTex = tex(256, 1024, function (g, w, h) {
    var r = rnd(21); g.fillStyle = "#3b2618"; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 160; i++) { g.fillStyle = "rgba(" + (r() < 0.5 ? "0,0,0," : "120,80,50,") + (0.06 + r() * 0.12) + ")"; g.fillRect(r() * w, 0, 1 + r() * 3, h); }
    for (i = 0; i < 40; i++) { g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 5, 10 + r() * 20, 0, 0, 6.283); g.fill(); }
  }, true);

  var houseTex = tex(256, 128, function (g, w, h) {
    g.fillStyle = "#3a1510"; g.fillRect(0, 0, w, h);
    for (var k = 0; k < 4; k++) {
      var x0 = 18 + k * 60; g.fillStyle = "#e7a45a"; g.fillRect(x0, 34, 42, 56);
      g.strokeStyle = "#2a0f0a"; g.lineWidth = 3;
      for (var a = 0; a <= 4; a++) { g.beginPath(); g.moveTo(x0 + a * 10.5, 34); g.lineTo(x0 + a * 10.5, 90); g.stroke(); }
      for (var b = 0; b <= 5; b++) { g.beginPath(); g.moveTo(x0, 34 + b * 11.2); g.lineTo(x0 + 42, 34 + b * 11.2); g.stroke(); }
    }
    g.fillStyle = "#b8843f"; g.fillRect(0, 10, w, 3); g.fillRect(0, h - 16, w, 3);
  });
  var houseGlow = tex(256, 128, function (g, w, h) {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (var k = 0; k < 4; k++) { var x0 = 18 + k * 60; g.fillStyle = "#fff"; g.fillRect(x0, 34, 42, 56); g.fillStyle = "#000"; for (var a = 0; a <= 4; a++) g.fillRect(x0 + a * 10.5 - 1.5, 34, 3, 56); for (var b = 0; b <= 5; b++) g.fillRect(x0, 34 + b * 11.2 - 1.5, 42, 3); }
  });

  /* ================= materials & helpers ================= */
  var stoneMat = keep(new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x9a8a7c, roughness: 0.95 }));
  var bronze = keep(new THREE.MeshStandardMaterial({ color: 0x6a4426, metalness: 0.8, roughness: 0.36, side: THREE.DoubleSide }));
  var iron = keep(new THREE.MeshStandardMaterial({ color: 0x2a2421, metalness: 0.7, roughness: 0.5 }));
  var woodMat = keep(new THREE.MeshStandardMaterial({ map: woodTex, color: 0x8a6a55, roughness: 0.72 }));
  var woodDark = keep(new THREE.MeshStandardMaterial({ map: woodTex, color: 0x5a4436, roughness: 0.75 }));
  var bamboo = keep(new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.55 }));
  var ropeMat = keep(new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.9 }));

  function scaleBoxUV(geo, w, h, d) {
    var uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var k = 0; k < 4; k++) { var i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]); }
  }
  function box(w, h, d, mat, x, y, z, parent) {
    var geo = keep(new THREE.BoxGeometry(w, h, d)); scaleBoxUV(geo, w, h, d);
    var m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (parent || world).add(m); return m;
  }
  function glow(color, size, x, y, z, op, parent) {
    var m = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowTex, color: color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    m.scale.set(size, size, 1); m.position.set(x, y, z); (parent || world).add(m); return m;
  }
  // Ropes as thin prisms, with a little sag, merged into one mesh.
  function ropes(list, r, parent) {
    var pos = [], idx = [], base = 0, n = 5;
    list.forEach(function (sg) {
      var a = sg[0], b = sg[1], sag = sg[2] || 0, steps = sag ? 6 : 1, prev = a.clone();
      for (var s = 1; s <= steps; s++) {
        var t = s / steps, p = a.clone().lerp(b, t); p.y -= Math.sin(Math.PI * t) * sag;
        var d = p.clone().sub(prev), len = d.length(); if (len < 1e-4) continue; d.normalize();
        var ref = Math.abs(d.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0), e1 = V3(0, 0, 0).crossVectors(d, ref).normalize(), e2 = V3(0, 0, 0).crossVectors(d, e1).normalize();
        for (var k = 0; k < n; k++) {
          var an = (k / n) * Math.PI * 2, ox = e1.x * Math.cos(an) * r + e2.x * Math.sin(an) * r, oy = e1.y * Math.cos(an) * r + e2.y * Math.sin(an) * r, oz = e1.z * Math.cos(an) * r + e2.z * Math.sin(an) * r;
          pos.push(prev.x + ox, prev.y + oy, prev.z + oz, p.x + ox, p.y + oy, p.z + oz);
        }
        for (k = 0; k < n; k++) { var i0 = base + k * 2, i1 = base + ((k + 1) % n) * 2; idx.push(i0, i0 + 1, i1, i1, i0 + 1, i1 + 1); }
        base += n * 2; prev = p;
      }
    });
    var g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    var m = new THREE.Mesh(g, ropeMat); m.layers.set(2); parent.add(m); return m;
  }

  /* ================= the boathouse ================= */
  var GATE = { y: 10.5, r: 13, z: -42 }, SUN = V3(0, 11.5, -66);
  var wallShape = new THREE.Shape();
  wallShape.moveTo(-90, -3); wallShape.lineTo(90, -3); wallShape.lineTo(90, 80); wallShape.lineTo(-90, 80); wallShape.lineTo(-90, -3);
  var hole = new THREE.Path(); hole.absarc(0, GATE.y, GATE.r, 0, Math.PI * 2, true); wallShape.holes.push(hole);
  var wall = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(wallShape, { depth: 3, bevelEnabled: false, curveSegments: 140 })), stoneMat);
  wall.position.z = GATE.z - 3; world.add(wall);
  var ring = new THREE.Mesh(keep(new THREE.TorusGeometry(GATE.r + 0.22, 0.42, 12, 180)), bronze); ring.position.set(0, GATE.y, GATE.z + 0.1); world.add(ring);
  var ring2 = new THREE.Mesh(keep(new THREE.TorusGeometry(GATE.r + 1.5, 0.14, 8, 180)), bronze); ring2.position.set(0, GATE.y, GATE.z + 0.05); world.add(ring2);
  box(14, 2.2, 80, stoneMat, -29, 0, -10); box(14, 2.2, 80, stoneMat, 29, 0, -10);

  // the sky: a dome that travels with the camera, drawn behind everything (its depth is pinned to the far plane)
  var skyMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGlow: { value: 1 }, uSun: { value: SUND }, uFlip: { value: 1 }, uDay: UDAY },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z = gl_Position.w*0.99999; }",
    fragmentShader: NOISE + "\nuniform float uTime; uniform float uGlow; uniform vec3 uSun; uniform float uFlip; varying vec3 vW;\n" + SKYFN +
      "void main(){ vec3 d = normalize(vW - cameraPosition); d.y *= uFlip; gl_FragColor = vec4(skyCol(d, uTime)*uGlow, 1.);" + OUT + "}",
    depthWrite: false, side: THREE.BackSide,
  }));
  var sky = new THREE.Mesh(keep(new THREE.SphereGeometry(1500, 48, 24)), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; world.add(sky);
  var gateHalo = glow(0xff5a1c, 60, 0, GATE.y, GATE.z + 0.6, 0.38);
  var spill = new THREE.PointLight(0xff6a24, 900, 0, 2); spill.position.set(0, 10, -32); world.add(spill);
  var back = new THREE.DirectionalLight(0xff7a3a, 1.8); back.position.set(0, 14, -60); back.target.position.set(0, 4, 0); world.add(back); world.add(back.target);
  var hemi = new THREE.HemisphereLight(0x3a4252, 0x0a0504, 1.25); world.add(hemi);
  var cool = new THREE.DirectionalLight(0x9a8f92, 0.9); cool.position.set(6, 18, 36); world.add(cool);


  var lanternMat = keep(new THREE.MeshStandardMaterial({ color: 0x3a0c06, emissive: 0xff4a18, emissiveIntensity: 2.6, roughness: 0.6 }));
  var lanternGeo = keep(new THREE.SphereGeometry(0.26, 18, 14)); lanternGeo.scale(1, 1.28, 1);
  var capGeo = keep(new THREE.CylinderGeometry(0.12, 0.17, 0.1, 12));
  // the yard around the junk: the gate hall, the ship sheds, the decking, and the light that comes in by day (yard.js)
  var YARD = buildYard({ THREE: THREE, world: world, keep: keep, rnd: rnd, V3: V3, mkCanvas: mkCanvas, texOf: texOf, normalFrom: normalFrom, GATE: GATE, UDAY: UDAY, SUND: SUND, stoneTex: stoneTex, woodTex: woodTex, lanternGeo: lanternGeo, lanternMat: lanternMat, glow: glow });
  /* ================= the junk ================= */
  var SHIP = { x: 0.6, z: -6 };
  var ship = new THREE.Group(); ship.position.set(SHIP.x, 0, SHIP.z); ship.rotation.y = 0.36; world.add(ship);
  var hull = new THREE.Group(); ship.add(hull);
  var PROF = [[1, 1], [0.985, 0.82], [0.95, 0.64], [0.88, 0.46], [0.76, 0.29], [0.56, 0.14], [0.3, 0.04], [0, 0]];
  function zAt(yn) { for (var k = 0; k < PROF.length - 1; k++) { var a = PROF[k], b = PROF[k + 1]; if (yn <= a[1] && yn >= b[1]) { var f = (yn - b[1]) / (a[1] - b[1] || 1); return b[0] + (a[0] - b[0]) * f; } } return 0; }
  // a point on the hull side, dd units below the rail
  function sideP(t, dd, side, out) {
    var tp = htop(t), bt = hbot(t), Y = tp - dd, yn = clamp01((Y - bt) / (tp - bt));
    return V3(X(t), Y, side * (zAt(yn) * hw(t) * (0.9 + 0.1 * yn) + (out || 0)));
  }
  var sec = [], k, i, j;
  for (k = 0; k < PROF.length; k++) sec.push([-PROF[k][0], PROF[k][1]]);
  for (k = PROF.length - 2; k >= 0; k--) sec.push([PROF[k][0], PROF[k][1]]);
  var NS = 96, M = sec.length, pos = [], uvs = [], idx = [];
  for (i = 0; i <= NS; i++) {
    var t = i / NS, x = X(t), w = hw(t), tp = htop(t), bt = hbot(t);
    for (j = 0; j < M; j++) { var zn = sec[j][0], yn = sec[j][1], yy = bt + yn * (tp - bt); pos.push(x, yy, zn * w * (0.9 + 0.1 * yn)); uvs.push(t, (yy - Y0) / YR); }
  }
  for (i = 0; i < NS; i++) for (j = 0; j < M - 1; j++) { var a = i * M + j, b = (i + 1) * M + j, c = (i + 1) * M + j + 1, d = i * M + j + 1; idx.push(a, b, d, b, c, d); }
  var hg = keep(new THREE.BufferGeometry());
  hg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); hg.setIndex(idx); hg.computeVertexNormals();
  var hullMat = keep(new THREE.MeshStandardMaterial({ map: hullMap, normalMap: hullNormal, normalScale: new THREE.Vector2(1, 1), roughnessMap: hullRM, metalnessMap: hullRM, roughness: 1, metalness: 1, emissiveMap: hullEmit, emissive: 0xff8a3a, emissiveIntensity: 1.7, side: THREE.DoubleSide }));
  hull.add(new THREE.Mesh(hg, hullMat));
  function cap(t) {
    var x = X(t), w = hw(t), tp = htop(t), bt = hbot(t), p = [], u = [], cy = (tp + bt) / 2;
    for (var j = 0; j < M - 1; j++) {
      var A = sec[j], Bq = sec[j + 1], ya = bt + A[1] * (tp - bt), yb = bt + Bq[1] * (tp - bt);
      p.push(x, cy, 0, x, ya, A[0] * w * (0.9 + 0.1 * A[1]), x, yb, Bq[0] * w * (0.9 + 0.1 * Bq[1]));
      u.push(t + 0.004, (cy - Y0) / YR, t + A[0] * 0.004, (ya - Y0) / YR, t + Bq[0] * 0.004, (yb - Y0) / YR);
    }
    var g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals();
    hull.add(new THREE.Mesh(g, hullMat));
  }
  cap(0.0005); cap(0.9995);
  var dp = [], di = [];
  for (i = 0; i <= NS; i++) { var tt = i / NS, ww = hw(tt) * 0.96, yy2 = htop(tt) - 0.3; dp.push(X(tt), yy2, -ww, X(tt), yy2, ww); }
  for (i = 0; i < NS; i++) di.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  var dg = keep(new THREE.BufferGeometry()); dg.setAttribute("position", new THREE.Float32BufferAttribute(dp, 3)); dg.setIndex(di); dg.computeVertexNormals();
  hull.add(new THREE.Mesh(dg, keep(new THREE.MeshStandardMaterial({ color: 0x2b1c13, roughness: 0.85, side: THREE.DoubleSide }))));

  // heavy wales under the carved band, the cap rail, and a fretwork balustrade with turned balusters
  var railWood = keep(new THREE.MeshStandardMaterial({ map: woodTex, color: 0x6a3a2a, roughness: 0.6 }));
  var fretMat = keep(new THREE.MeshStandardMaterial({ map: railTex, alphaTest: 0.5, roughness: 0.6, side: THREE.DoubleSide }));
  function curve(fn, t0, t1, n) { var pts = []; for (var s = 0; s <= n; s++) pts.push(fn(t0 + ((t1 - t0) * s) / n)); return new THREE.CatmullRomCurve3(pts); }
  function tube(cv, r, mat, seg, parent, layer2) { var m = new THREE.Mesh(keep(new THREE.TubeGeometry(cv, seg || 160, r, 7, false)), mat); if (layer2) m.layers.set(2); (parent || hull).add(m); return m; }
  var RT0 = 0.03, RT1 = 0.97, NPOST = 26;
  var balG = keep(new THREE.CylinderGeometry(0.032, 0.032, 0.44, 6)), postG = keep(new THREE.BoxGeometry(0.11, 1.08, 0.11)), finG = keep(new THREE.SphereGeometry(0.08, 8, 6));
  var bal = new THREE.InstancedMesh(balG, railWood, 2 * (NPOST - 1) * 3), pst = new THREE.InstancedMesh(postG, railWood, 2 * NPOST), fin = new THREE.InstancedMesh(finG, bronze, 2 * NPOST);
  var mtx = new THREE.Matrix4(), nBal = 0, nPst = 0;
  [1, -1].forEach(function (side) {
    tube(curve(function (t) { return sideP(t, band(t) + 0.08, side, 0.07); }, 0.004, 0.996, 70), 0.12, woodDark);
    tube(curve(function (t) { return sideP(t, band(t) + 0.95, side, 0.05); }, 0.01, 0.99, 70), 0.095, woodDark);
    tube(curve(function (t) { return sideP(t, band(t) + 1.75, side, 0.04); }, 0.03, 0.97, 70), 0.08, woodDark);
    tube(curve(function (t) { var p = sideP(t, 0, side, -0.02); p.y += 0.06; return p; }, 0.0, 1.0, 70), 0.11, woodDark);
    tube(curve(function (t) { var p = sideP(t, 0, side, -0.06); p.y += 0.5; return p; }, RT0, RT1, 70), 0.04, railWood, 160, hull, true);
    tube(curve(function (t) { var p = sideP(t, 0, side, -0.06); p.y += 0.96; return p; }, RT0, RT1, 70), 0.06, railWood);
    // sample the rail by arc length so the fret panels and posts line up
    var S = [], acc = 0, prev = null;
    for (var s = 0; s <= 300; s++) { var t = RT0 + ((RT1 - RT0) * s) / 300, p = sideP(t, 0, side, -0.06); if (prev) acc += p.distanceTo(prev); S.push({ p: p, a: acc }); prev = p; }
    var seg = acc / (NPOST - 1);
    function at(a) { for (var q = 1; q < S.length; q++) if (S[q].a >= a) { var f = (a - S[q - 1].a) / (S[q].a - S[q - 1].a || 1); return S[q - 1].p.clone().lerp(S[q].p, f); } return S[S.length - 1].p.clone(); }
    var fp = [], fu = [], fi = [];
    for (s = 0; s < S.length; s++) { var P = S[s].p; fp.push(P.x, P.y + 0.1, P.z, P.x, P.y + 0.5, P.z); fu.push(S[s].a / seg, 0, S[s].a / seg, 1); }
    for (s = 0; s < S.length - 1; s++) fi.push(s * 2, s * 2 + 2, s * 2 + 1, s * 2 + 1, s * 2 + 2, s * 2 + 3);
    var fg = keep(new THREE.BufferGeometry()); fg.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute("uv", new THREE.Float32BufferAttribute(fu, 2)); fg.setIndex(fi); fg.computeVertexNormals();
    var fret = new THREE.Mesh(fg, fretMat); fret.layers.set(2); hull.add(fret);
    for (var n = 0; n < NPOST; n++) {
      var pp = at(n * seg); mtx.makeTranslation(pp.x, pp.y + 0.55, pp.z); pst.setMatrixAt(nPst, mtx); mtx.makeTranslation(pp.x, pp.y + 1.14, pp.z); fin.setMatrixAt(nPst++, mtx);
      if (n < NPOST - 1) for (var bq = 1; bq <= 3; bq++) { var pb = at((n + bq / 4) * seg); mtx.makeTranslation(pb.x, pb.y + 0.73, pb.z); bal.setMatrixAt(nBal++, mtx); }
    }
  });
  [0.0005, 0.9995].forEach(function (t) { tube(new THREE.LineCurve3(V3(X(t), htop(t) + 0.06, -hw(t) * 0.9), V3(X(t), htop(t) + 0.06, hw(t) * 0.9)), 0.1, woodDark, 4); });
  [bal, pst, fin].forEach(function (im) { im.frustumCulled = false; im.layers.set(2); hull.add(im); });

  // stern house on the poop deck, with lit lattice windows and an upswept roof
  var houseMat = keep(new THREE.MeshStandardMaterial({ map: houseTex, emissiveMap: houseGlow, emissive: 0xff8a3a, emissiveIntensity: 1.6, roughness: 0.7 }));
  var hX = X(0.87), hD = htop(0.87) - 0.3, hL = 2.4, hHt = 2.0, hZ = 2.8;
  var house = new THREE.Mesh(keep(new THREE.BoxGeometry(hL, hHt, hZ)), [woodDark, woodDark, woodDark, woodDark, houseMat, houseMat]); house.position.set(hX, hD + hHt / 2, 0); hull.add(house);
  var rg = keep(new THREE.PlaneGeometry(hL + 0.6, hZ + 1.0, 28, 28)); rg.rotateX(-Math.PI / 2);
  var rp = rg.attributes.position;
  for (k = 0; k < rp.count; k++) { var px = rp.getX(k) / ((hL + 0.6) / 2), pz = rp.getZ(k) / ((hZ + 1.0) / 2); rp.setY(k, 0.7 * (1 - Math.abs(pz)) + 0.45 * Math.pow(Math.abs(px), 6) + 0.4 * Math.pow(Math.abs(pz), 6)); }
  rg.computeVertexNormals();
  var roof = new THREE.Mesh(rg, keep(new THREE.MeshStandardMaterial({ color: 0x1b1310, roughness: 0.7, metalness: 0.1, side: THREE.DoubleSide }))); roof.position.set(hX, hD + hHt + 0.03, 0); hull.add(roof);
  box(hL + 0.8, 0.12, 0.16, bronze, hX, hD + hHt + 0.76, 0, hull);
  box(0.3, 6.0, 2.1, woodDark, X(1) + 0.3, 1.6, 0, hull).rotation.z = -0.12;
  // mizzen sheets lead to a bumkin over the stern
  var bumk = box(3.6, 0.14, 0.14, woodDark, X(1) + 1.6, htop(1) - 0.5, 0, hull); bumk.rotation.z = 0.04;

  /* masts with iron bands */
  function mast(t, h, rake, r, z) {
    var g = new THREE.Group(); g.position.set(X(t), htop(t) - 0.35, z || 0); g.rotation.z = rake; hull.add(g);
    var m = new THREE.Mesh(keep(new THREE.CylinderGeometry(r * 0.55, r, h, 14)), woodMat); m.position.y = h / 2; g.add(m);
    for (var q = 1; q < 5; q++) { var bandY = (h * q) / 5.5, rr = r * (1 - 0.45 * (bandY / h)); var bnd = new THREE.Mesh(keep(new THREE.TorusGeometry(rr + 0.015, 0.03, 6, 18)), iron); bnd.rotation.x = Math.PI / 2; bnd.position.y = bandY; g.add(bnd); }
    box(r * 1.5, 0.16, r * 1.5, woodDark, 0, h + 0.05, 0, g);
    g.userData.h = h; g.userData.r = r; return g;
  }
  var mBow = mast(0.03, 6.2, 0.4, 0.11, 0.7), mFore = mast(0.17, 10.4, 0.12, 0.18), mMain = mast(0.47, 13.2, 0.025, 0.25), mMiz = mast(0.97, 7.6, -0.07, 0.14);

  /* sails: fan-shaped battened lugs that billow between battens and twist off toward the head */
  var sailUniforms = { uGlowPos: { value: SUN.clone() }, uGlowCol: { value: new THREE.Color(1.0, 0.56, 0.3) }, uGlow: { value: 1 } };
  var SAILS = { rust: 0x74402c, ochre: 0x9a6a3c, night: 0x2a221c };
  var sailMat = keep(new THREE.MeshStandardMaterial({ map: sailMap, normalMap: sailNormal, normalScale: new THREE.Vector2(0.6, 0.6), color: SAILS[o.sails] || SAILS.rust, roughness: 0.92, side: THREE.DoubleSide }));
  sailMat.onBeforeCompile = function (sh) {
    sh.uniforms.uGlowPos = sailUniforms.uGlowPos; sh.uniforms.uGlowCol = sailUniforms.uGlowCol; sh.uniforms.uGlow = sailUniforms.uGlow;
    sh.vertexShader = "varying vec3 vWP;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = "uniform vec3 uGlowPos; uniform vec3 uGlowCol; uniform float uGlow; varying vec3 vWP;\n" +
      sh.fragmentShader.replace("#include <opaque_fragment>",
        "vec3 toG = normalize(uGlowPos - vWP); vec3 toC = normalize(cameraPosition - vWP);\n" +
        "float thru = pow(max(dot(toG, -toC), 0.0), 14.0);\n" +
        "vec3 trans = diffuseColor.rgb * uGlowCol * uGlow * (0.05 + 1.5 * thru);\n" +
        "outgoingLight += trans * (0.6 + 0.4 * diffuseColor.a);\n#include <opaque_fragment>");
  };
  var sails = [], leechPts = [];
  function sail(mg, W, H, y0, nB, sheet, twist, seed, tilt) {
    var NU = nB * 6, NV = 22;
    var tack = [-0.18 * W, 0], clew = [0.84 * W, -0.05 * H], throat = [-0.1 * W, 0.66 * H], peak = [0.66 * W, 1.12 * H], ctrl = [1.3 * W, 0.48 * H], cam = 0.06 * W;
    function SP(u, v, breath, out) {
      var lx = tack[0] + (throat[0] - tack[0]) * u, ly = tack[1] + (throat[1] - tack[1]) * u;
      var a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      var rx = a * clew[0] + b * ctrl[0] + c * peak[0], ry = a * clew[1] + b * ctrl[1] + c * peak[1];
      var x = lx + (rx - lx) * v, y = ly + (ry - ly) * v, f = Math.sin(Math.PI * ((u * nB) % 1));
      var z = cam * Math.sin(Math.PI * v) * (0.35 + 0.65 * f * breath) + (out || 0);
      var an = twist * u, dx = x - lx, cs = Math.cos(an), sn2 = Math.sin(an);
      return [lx + dx * cs - z * sn2, y, dx * sn2 + z * cs];
    }
    var p = [], u = [], ix = [], meta = [];
    for (var i = 0; i <= NU; i++) for (var j = 0; j <= NV; j++) { var q = SP(i / NU, j / NV, 1); p.push(q[0], q[1], q[2]); u.push(j / NV, i / NU); meta.push(i / NU, j / NV); }
    for (i = 0; i < NU; i++) for (j = 0; j < NV; j++) { var a2 = i * (NV + 1) + j, b2 = (i + 1) * (NV + 1) + j; ix.push(a2, b2, a2 + 1, b2, b2 + 1, a2 + 1); }
    var g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
    // the sail hangs just behind its mast, held by parrels
    var holder = new THREE.Group(); holder.position.set(0, y0, -(mg.userData.r * 0.9 + 0.07)); holder.rotation.set(0, sheet, tilt || 0); mg.add(holder);
    holder.add(new THREE.Mesh(g, sailMat));
    for (var bI = 0; bI <= nB; bI++) {
      var ub = bI / nB, pts = [];
      // battens run a little past the cloth at both ends
      for (var s = 0; s <= 16; s++) { var qq = SP(ub, -0.045 + (1.1 * s) / 16, 1, 0.035); pts.push(V3(qq[0], qq[1], qq[2])); }
      var rr = bI === 0 || bI === nB ? 0.085 : 0.05;
      holder.add(new THREE.Mesh(keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, rr, 6, false)), bamboo));
      if (bI > 0) { var le = SP(ub, 1, 1, 0.035); leechPts.push({ holder: holder, p: V3(le[0], le[1], le[2]), sheet: mg }); }
      var lu = SP(ub, 0.02, 1, -0.02); leechPts.push({ holder: holder, p: V3(lu[0], lu[1], lu[2]), parrel: mg });
    }
    // bolt ropes along luff and leech (the edges never move, so these stay put)
    [0, 1].forEach(function (ve) {
      var bp = []; for (var s2 = 0; s2 <= 24; s2++) { var q3 = SP(s2 / 24, ve, 1, 0); bp.push(V3(q3[0], q3[1], q3[2])); }
      holder.add(new THREE.Mesh(keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bp), 40, 0.03, 5, false)), ropeMat));
    });
    sails.push({ geo: g, meta: meta, SP: SP, seed: seed, holder: holder, mg: mg, nB: nB });
  }
  sail(mBow, 2.9, 3.9, 0.7, 4, -0.08, 0.08, 4.4, -0.26);
  sail(mFore, 5.6, 7.8, 1.0, 6, -0.1, 0.1, 1.3);
  sail(mMain, 6.4, 9.4, 2.2, 7, -0.1, 0.13, 2.1);
  sail(mMiz, 4.0, 4.4, 2.3, 5, -0.08, 0.1, 3.7);

  // measure the ship before streamers and rigging, then centre it
  var SH = { h: 15.6, w: 19.5 };
  (function () {
    ship.updateMatrixWorld(true);
    var bb = new THREE.Box3().setFromObject(ship);
    SH.h = bb.max.y; SH.w = bb.max.x - bb.min.x;
    ship.position.x += 0.6 - (bb.max.x + bb.min.x) / 2;
  })();

  /* lanterns on the ship */
  function lantern(parent, x, y, z, s) {
    var m = new THREE.Mesh(lanternGeo, lanternMat); m.position.set(x, y, z); m.scale.setScalar(s || 1); parent.add(m);
    var cp = new THREE.Mesh(capGeo, iron); cp.position.set(x, y + 0.36 * (s || 1), z); cp.scale.setScalar(s || 1); parent.add(cp);
    glow(0xff5a22, 2.2 * (s || 1), x, y, z, 0.45, parent);
    return m;
  }
  var hx0 = hX - hL / 2 - 0.25;
  lantern(hull, hx0, hD + hHt - 0.35, hZ / 2 + 0.25); lantern(hull, hx0, hD + hHt - 0.35, -hZ / 2 - 0.25);
  [1, -1].forEach(function (sd) { var lx = X(0.985), ly = htop(0.985) + 1.25; box(0.1, 1.6, 0.1, woodDark, lx, ly + 0.2, sd * 1.2, hull); box(0.7, 0.08, 0.08, woodDark, lx + 0.3, ly + 0.95, sd * 1.2, hull); lantern(hull, lx + 0.6, ly + 0.35, sd * 1.2, 1.05); });
  lantern(hull, X(0.006), htop(0.006) + 1.35, -0.55, 1.1); box(0.12, 1.2, 0.12, woodDark, X(0.006), htop(0.006) + 0.5, -0.55, hull);
  var strA = V3(X(0.47) - 0.25, 9.6, 0.55), strB = V3(X(0.62), htop(0.62) + 0.98, hw(0.62) * 0.93), str = [];
  for (k = 0; k <= 20; k++) { var tk = k / 20, pk = strA.clone().lerp(strB, tk); pk.y -= Math.sin(Math.PI * tk) * 0.9; str.push(pk); }
  [4, 8, 12, 16].forEach(function (q) { lantern(hull, str[q].x, str[q].y - 0.35, str[q].z, 0.62); });
  var stern = new THREE.PointLight(0xff5a20, 30, 0, 2); stern.position.set(hX - 1.4, hD + 1.4, hw(0.87) + 1.4); hull.add(stern);

  /* long red streamers off the mastheads */
  var streamMat = keep(new THREE.MeshStandardMaterial({ color: 0xa8261a, emissive: 0x3a0804, roughness: 0.8, side: THREE.DoubleSide }));
  var streamers = [];
  function streamer(mg, len, wid, ph) {
    var geo = keep(new THREE.PlaneGeometry(len, wid, 40, 1)); geo.translate(len / 2, 0, 0);
    var pa = geo.attributes.position;
    for (var q = 0; q < pa.count; q++) pa.setY(q, pa.getY(q) * (1 - (0.75 * pa.getX(q)) / len));
    var m = new THREE.Mesh(geo, streamMat); m.position.set(0, mg.userData.h + 0.1, 0); mg.add(m);
    streamers.push({ geo: geo, base: Float32Array.from(pa.array), len: len, ph: ph });
  }
  streamer(mMain, 6.5, 0.42, 0); streamer(mFore, 5.0, 0.34, 1.7); streamer(mMiz, 4.2, 0.3, 3.1); streamer(mBow, 2.6, 0.22, 4.4);

  /* rigging as real rope */
  scene.updateMatrixWorld(true);
  var rig = [];
  function L2(a, b, sag) { rig.push([a, b, sag || 0]); }
  function topOf(mg) { return hull.worldToLocal(mg.localToWorld(V3(0, mg.userData.h, 0))); }
  function onMast(mg, y) { return hull.worldToLocal(mg.localToWorld(V3(0, y, 0))); }
  function onSail(S, u, v, out) { var q = S.SP(u, v, 1, out); return hull.worldToLocal(S.holder.localToWorld(V3(q[0], q[1], q[2]))); }
  L2(topOf(mBow), V3(X(0) + 0.05, htop(0) + 0.05, 0.4), 0.05);
  L2(topOf(mFore), V3(X(0) + 0.15, htop(0) + 0.05, 0), 0.15);
  L2(topOf(mMain), topOf(mFore), 0.25);
  L2(topOf(mMain), topOf(mMiz), 0.25);
  L2(topOf(mMain), V3(X(0.75), htop(0.75) + 0.1, -hw(0.75) * 0.95), 0.2);
  L2(topOf(mMain), V3(X(0.34), htop(0.34), hw(0.34) * 0.95), 0.15);
  L2(topOf(mMain), V3(X(0.34), htop(0.34), -hw(0.34) * 0.95), 0.15);
  L2(topOf(mFore), V3(X(0.1), htop(0.1), hw(0.1) * 0.95), 0.1);
  L2(topOf(mFore), V3(X(0.1), htop(0.1), -hw(0.1) * 0.95), 0.1);
  for (k = 0; k < 20; k++) L2(str[k], str[k + 1], 0);
  var blocks = new Map();
  blocks.set(mBow, V3(X(0.15), htop(0.15) + 0.05, 1.3)); blocks.set(mFore, V3(X(0.43), htop(0.43) + 0.05, 1.4));
  blocks.set(mMain, V3(X(0.78), htop(0.78) + 0.05, 1.5)); blocks.set(mMiz, V3(X(1) + 3.2, htop(1) - 0.4, 0));
  leechPts.forEach(function (lp) {
    var a = hull.worldToLocal(lp.holder.localToWorld(lp.p.clone()));
    if (lp.sheet) L2(a, blocks.get(lp.sheet), 0.06);
    else L2(a, onMast(lp.parrel, lp.holder.position.y + lp.p.y), 0);
  });
  // halyards and lazy jacks: lines from the masthead down both faces of every sail, touching each batten
  sails.forEach(function (S) {
    var top = onMast(S.mg, S.mg.userData.h * 0.97);
    L2(top, onSail(S, 1, 0.3, 0.04), 0.02);
    [0.34, 0.66].forEach(function (vk) {
      [1, -1].forEach(function (sd) {
        var prev = top;
        for (var bI = S.nB; bI >= 0; bI--) { var pt = onSail(S, bI / S.nB, vk, sd * 0.11); L2(prev, pt, 0); prev = pt; }
      });
    });
  });
  ropes(rig, 0.026, hull);

  /* ================= foreground braziers on stone posts in the water ================= */
  // Flame: three hard-edged tongues plus a lick that breaks off the top, antialiased with fwidth so the edges stay crisp.
  var FLAME = "\nuniform float uTime; uniform float uSeed; varying vec2 vUv;\n" +
    "float tongue(vec2 p, float cx, float h, float w, float ph, float t){\n" +
    " float y = clamp(p.y / h, 0., 1.);\n" +
    " float bend = (vn(vec2(cx*4.0 + uSeed*9. + ph, p.y*2.4 - t*2.6)) - 0.5) * 0.7 * p.y;\n" +
    " float wd = w * pow(1. - y, 0.7) * smoothstep(-0.02, 0.1, p.y) - step(h, p.y);\n" +
    " return wd - abs(p.x - cx - bend); }\n" +
    "void main(){ float t = uTime + uSeed*10.; vec2 p = vec2(vUv.x*2.-1., vUv.y);\n" +
    " float tb = fbm3(vec2(p.x*3.2 + uSeed*7., p.y*3.4 - t*3.3)); p.x += (tb-0.5)*0.26*p.y;\n" +
    " float hA = 0.9 + 0.07*sin(t*7.3 + uSeed*4.) + 0.04*sin(t*13.1);\n" +
    " float hB = 0.66 + 0.09*sin(t*5.1 + 1.7 + uSeed*2.);\n" +
    " float hC = 0.58 + 0.09*sin(t*6.3 + 3.1 + uSeed*3.);\n" +
    " float d = tongue(p, 0.0, hA, 0.5, 0., t);\n" +
    " d = max(d, tongue(p, -0.3, hB, 0.32, 2.1, t));\n" +
    " d = max(d, tongue(p, 0.31, hC, 0.3, 4.2, t));\n" +
    " float lt = fract(t*0.85 + uSeed*3.); vec2 lc = vec2(sin(t*2.3 + uSeed*9.)*0.14, hA*0.82 + lt*0.2);\n" +
    " d = max(d, 0.075*(1.-lt) - length((p - lc)*vec2(1., 0.55)));\n" +
    " float aa = fwidth(d)*1.1 + 1e-4; float a = smoothstep(-aa, aa, d);\n" +
    " float core = clamp(d/0.42, 0., 1.);\n" +
    " vec3 col = mix(vec3(0.75,0.09,0.015), vec3(1.0,0.38,0.05), smoothstep(0.0, 0.3, core));\n" +
    " col = mix(col, vec3(1.0,0.66,0.24), smoothstep(0.35, 0.8, core)*(1.-smoothstep(0.25, 0.8, p.y)));\n" +
    " col = mix(col, vec3(1.0,0.9,0.68), smoothstep(0.75, 1.0, core)*(1.-smoothstep(0.05, 0.3, p.y)));\n" +
    " float br = 1.45 + 1.9*smoothstep(0.45, 0.95, core)*(1.-p.y);\n" +
    " gl_FragColor = vec4(col*br, a);" + OUT + "}";
  var flameMats = [], flames = [], fireLights = [], braziers = [], sparkMats = [];
  function brazier(seed) {
    var g = new THREE.Group(); world.add(g); braziers.push(g);
    var col = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.62, 0.78, 4.6, 20)), stoneMat); col.position.y = 1.2; g.add(col);
    var cap2 = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.95, 0.8, 0.35, 20)), stoneMat); cap2.position.y = 3.65; g.add(cap2);
    var ringB = new THREE.Mesh(keep(new THREE.TorusGeometry(0.7, 0.06, 8, 24)), iron); ringB.rotation.x = Math.PI / 2; ringB.position.y = 2.6; g.add(ringB);
    var bowl = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.25, 0.55, 0.8, 28, 1, true)), bronze); bowl.position.y = 4.2; g.add(bowl);
    var rim = new THREE.Mesh(keep(new THREE.TorusGeometry(1.25, 0.08, 8, 32)), bronze); rim.rotation.x = Math.PI / 2; rim.position.y = 4.6; g.add(rim);
    var coals = new THREE.Mesh(keep(new THREE.CircleGeometry(1.1, 24)), keep(new THREE.MeshStandardMaterial({ color: 0x1a0805, emissive: 0xff4a12, emissiveIntensity: 2.2, roughness: 1 })));
    coals.rotation.x = -Math.PI / 2; coals.position.y = 4.45; g.add(coals);
    var fm = keep(new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSeed: { value: seed } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: NOISE + FLAME,
    }));
    var fl = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.8, 4.2)), fm); fl.position.y = 4.4 + 2.0; g.add(fl); flameMats.push(fm); flames.push(fl);
    var Lp = new THREE.PointLight(0xff7428, 170, 0, 2); Lp.position.y = 6.0; g.add(Lp); fireLights.push(Lp);
    glow(0xff6a2a, 6, 0, 5.8, 0, 0.18, g);
    var SN = 70, sp = new Float32Array(SN * 3), ss = new Float32Array(SN), sr = rnd(40 + seed * 100);
    for (var q = 0; q < SN; q++) { sp[q * 3] = (sr() - 0.5) * 1.6; sp[q * 3 + 1] = 0; sp[q * 3 + 2] = (sr() - 0.5) * 1.6; ss[q] = sr(); }
    var sg = keep(new THREE.BufferGeometry()); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3)); sg.setAttribute("seed", new THREE.BufferAttribute(ss, 1));
    var sm = keep(new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 300 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute float seed; uniform float uTime; uniform float uScale; varying float vA;\n" +
        "void main(){ float life = fract(uTime*(0.25+seed*0.35) + seed*7.); vec3 p = position;\n" +
        " p.y = 4.6 + life*(5.0+seed*5.0); p.x += sin(life*6.+seed*40.)*life*1.2; p.z += cos(life*5.+seed*30.)*life*1.0;\n" +
        " vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = (0.05+seed*0.07)*uScale/-mv.z;\n" +
        " vA = (1.-life)*(0.5+0.5*sin(uTime*20.+seed*60.)); }",
      fragmentShader: "varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.3,d)*vA; gl_FragColor=vec4(vec3(1.,0.6,0.2)*a*3.,a);" + OUT + "}",
    }));
    var spk = new THREE.Points(sg, sm); spk.layers.set(2); g.add(spk); sparkMats.push(sm);
    return g;
  }
  brazier(0.13); brazier(0.71);

  /* ================= the word (drawn after tone mapping so its cream stays exact) ================= */
  var wordScene = new THREE.Scene();
  var wordCanvas = mkCanvas(8, 8), wordTex = keep(new THREE.CanvasTexture(wordCanvas)); wordTex.colorSpace = THREE.SRGBColorSpace; wordTex.anisotropy = 8;
  var WORD = { text: "SHIPYARD", aspect: 4, pad: 0.04 };
  // Section 2 sinks the word letter by letter. At rest it draws the whole word; while any letter is moving it draws from
  // an atlas with each letter alone on its own row, so a letter never drags a sliver of its neighbour with it.
  var NL = WORD.text.length, atlasCanvas = mkCanvas(8, 8), atlasTex = keep(new THREE.CanvasTexture(atlasCanvas));
  atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = 8;
  var SINK = { drop: new Float32Array(NL), edge: new Float32Array(NL), from: new Float32Array(NL), to: new Float32Array(NL), t0: new Float64Array(NL), dur: new Float32Array(NL).fill(1), easeIn: new Uint8Array(NL) };
  var wordMat = keep(new THREE.ShaderMaterial({
    uniforms: { tWord: { value: wordTex }, tAtlas: { value: atlasTex }, uDrop: { value: SINK.drop }, uPad: { value: 0.04 }, uAnim: { value: 0 }, uTexW: { value: 1 } },
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
    fragmentShader: "uniform sampler2D tWord, tAtlas; uniform float uDrop[" + NL + "]; uniform float uPad, uAnim, uTexW; varying vec2 vUv;\n" +
      // the edge, sharpened to about one screen pixel: texels per pixel decides how steep (enlarged, it steepens more)
      "float sharp(float a, float g){ float k = 1.25 / clamp(g, 0.3, 1.); return clamp((a - .5)*k + .5, 0., 1.); }\n" +
      "void main(){ float gw = fwidth(vUv.x) * uTexW, ga = gw * 0.75; vec4 c = texture2D(tWord, vUv); c.a = sharp(c.a, gw);\n" +
      "  if (uAnim > 0.5) { c = vec4(0.);\n" +
      "    for (int i = 0; i < " + NL + "; i++) { float d = uDrop[i], v = vUv.y + d; if (v >= 1.) continue;\n" +
      "      vec4 s = texture2D(tAtlas, vec2(vUv.x, (float(" + (NL - 1) + " - i) + v)/" + NL + ".)); s.a = sharp(s.a, ga);\n" +
      "      s.a *= smoothstep(uPad - 0.002, uPad + 0.05*min(1., d*6.), vUv.y); if (s.a > c.a) c = s; } }\n" +
      "  gl_FragColor = c;\n#include <colorspace_fragment>\n}",
  }));
  var wordMesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), wordMat);
  wordScene.add(wordMesh);
  // its reflection lies on the water BEHIND it, as if the word had fallen back toward the ship: upside down (its foot at the
  // waterline, its top farthest away), stretched back, breaking into ripples and fading with distance. It lives in the
  // scene (layer 2 only, so it is not mirrored again), so the hull hides it where it should and the word stands in front.
  var REFL_BACK = 3.4;
  var reflMat = keep(new THREE.ShaderMaterial({
    uniforms: { tWord: { value: wordTex }, uTime: { value: 0 }, uGain: { value: 0.6 }, uPad: { value: 0.04 }, uDrop: { value: SINK.drop }, uEdge: { value: SINK.edge } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
    fragmentShader: NOISE + "\nuniform sampler2D tWord; uniform float uTime, uGain, uPad, uDrop[" + NL + "], uEdge[" + NL + "]; varying vec2 vUv;\n" +
      "void main(){ float d = clamp(vUv.y, 0., 1.), t = uTime, w = pow(d, 1.1);\n" +
      "  float dx = (sin(d*30. - t*1.6 + vUv.x*3.)*0.6 + sin(d*57. - t*2.3 + vUv.x*7.)*0.4 + (vn(vec2(vUv.x*14., d*24. - t*0.9)) - 0.5)*1.2)*0.01*(0.25 + w);\n" +
      "  float dy = sin(d*44. - t*1.9 + vUv.x*5.)*0.015*(0.3 + w);\n" +
      "  float x = vUv.x + dx, dr = 0.; for (int i = 0; i < " + NL + "; i++) if (x >= uEdge[i]) dr = uDrop[i];\n" +
      "  float vv = uPad + (d + dy)*(1. - uPad) + dr;\n" +
      "  vec4 c = vv < 1. ? texture2D(tWord, vec2(x, clamp(vv, 0., 1.))) : vec4(0.);\n" +
      "  float gaps = mix(1., smoothstep(0.22, 0.62, vn(vec2(vUv.x*9., d*20. - t*0.7))), smoothstep(0.0, 0.4, d));\n" +
      "  gl_FragColor = vec4(c.rgb*vec3(1., 0.82, 0.66)*uGain, c.a*pow(max(1. - d, 0.), 1.3)*gaps); }",
  }));
  var reflWord = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), reflMat);
  reflWord.rotation.x = -Math.PI / 2; reflWord.layers.set(2); reflWord.renderOrder = 1;
  scene.add(reflWord);
  // The Inquisition is cut like a worn woodblock, with the sharp points of a gothic face. Both stay exactly as the font
  // draws them: no blur, no rounding. Every pixel takes the word's cream so the soft edge never darkens, and the shader
  // sharpens the edge to the font's own outline at whatever size the word is drawn
  function tint(c) {
    var w = c.width, h = c.height; if (w < 2 || h < 2) return;
    var g = c.getContext("2d", { willReadFrequently: true }), d = g.getImageData(0, 0, w, h), a = d.data;
    for (var i = 0; i < a.length; i += 4) { a[i] = 237; a[i + 1] = 227; a[i + 2] = 218; }
    g.putImageData(d, 0, 0);
  }
  function drawWord() {
    // the word is set in The Inquisition, the face of every big heading; Archivo stands in until it loads
    var fs = 560, fam = '400 ' + fs + 'px "The Inquisition", Archivo, "Helvetica Neue", Arial, sans-serif', g = wordCanvas.getContext("2d");
    g.font = fam; try { g.letterSpacing = 0.012 * fs + "px"; } catch (e) {}
    // all caps: crop to the cap height so the letters stand on the waterline
    var tm = g.measureText(WORD.text), asc = tm.actualBoundingBoxAscent || fs * 0.72, pad = Math.round(fs * 0.03);
    var mw = Math.ceil(tm.width) + 40;
    wordCanvas.width = mw; wordCanvas.height = Math.ceil(asc + pad * 2); g = wordCanvas.getContext("2d");
    g.font = fam; try { g.letterSpacing = 0.012 * fs + "px"; } catch (e) {}
    g.clearRect(0, 0, wordCanvas.width, wordCanvas.height); g.fillStyle = "#ede3da"; g.textBaseline = "alphabetic";
    g.fillText(WORD.text, 20, Math.round(pad + asc));
    tint(wordCanvas);
    WORD.aspect = wordCanvas.width / wordCanvas.height; WORD.pad = (wordCanvas.height - Math.round(pad + asc)) / wordCanvas.height;
    // the atlas: letter i alone on row i (top down), at its x in the word, at 0.6 scale
    var as = 0.75, rh = Math.ceil(wordCanvas.height * as), ga;
    atlasCanvas.width = Math.ceil(wordCanvas.width * as); atlasCanvas.height = rh * NL; ga = atlasCanvas.getContext("2d");
    ga.font = fam; try { ga.letterSpacing = 0.012 * fs + "px"; } catch (e) {}
    ga.fillStyle = "#ede3da"; ga.textBaseline = "alphabetic";
    for (var li = 0; li < NL; li++) {
      var lx = 20 + g.measureText(WORD.text.slice(0, li + 1)).width - g.measureText(WORD.text[li]).width;
      SINK.edge[li] = li ? lx / wordCanvas.width : 0;
      ga.setTransform(as, 0, 0, as, 0, li * rh); ga.fillText(WORD.text[li], lx, Math.round(pad + asc));
    }
    ga.setTransform(1, 0, 0, 1, 0, 0); tint(atlasCanvas);
    atlasTex.needsUpdate = true;
    reflMat.uniforms.uPad.value = WORD.pad; wordMat.uniforms.uPad.value = WORD.pad; wordMat.uniforms.uTexW.value = wordCanvas.width; wordTex.needsUpdate = true; layout();
  }

  /* ================= handscroll: a WebGL cloth over the features list ================= */
  // o.scroll is the .sy-scroll element. Its DOM stays where it is (layout, text selection, screen readers) but turns
  // transparent, and a small second WebGL canvas above it draws the same sheet as silk in the sails' rust red, edged in the
  // hull's black and trimmed in gold, on one roller (left); its free end (right) is torn like a banner: two clean corner
  // points and a ragged tongue, moving gently in the wind.
  // It is a separate canvas so it sits above the hero's darkening gradient, the way the DOM scroll does.
  var SC = null;
  if (o.scroll && o.scroll.querySelector && o.scroll.querySelector(".sy-sheet")) SC = (function () {
    var el = o.scroll, sheetEl = el.querySelector(".sy-sheet"), rollEl = el.querySelector(".sy-roll");
    var gc = document.createElement("canvas"), r2;
    gc.setAttribute("aria-hidden", "true");
    var M = { l: 30, t: 96, r: 40, b: 40 };
    gc.style.cssText = "position:absolute;left:-" + M.l + "px;top:-" + M.t + "px;width:calc(100% + " + (M.l + M.r) + "px);height:calc(100% + " + (M.t + M.b) + "px);pointer-events:none;display:block";
    try { r2 = new THREE.WebGLRenderer({ canvas: gc, antialias: true, alpha: true }); } catch (e) { return null; }
    // asked once, now: later the GPU is busy building the port's shaders and this query would wait for all of them
    var MAXANI = Math.min(8, r2.capabilities.getMaxAnisotropy());
    var sPR = Q.pr2();
    r2.setPixelRatio(sPR); r2.setClearColor(0x000000, 0);
    el.appendChild(gc); el.classList.add("sy-gl");
    var own = [];
    function mine(x) { own.push(x); return x; }
    var sScene = new THREE.Scene(), sCam = new THREE.PerspectiveCamera(5, 1, 100, 5000), rig = new THREE.Group();
    sScene.add(rig);
    var U = {
      tCol: { value: null }, tInk: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uTexel: { value: new THREE.Vector2(0.001, 0.01) },
      uLen: { value: 1 }, uTime: { value: 0 }, uReveal: { value: 1 }, uWind: { value: 1 }, uBob: { value: 0 },
    };
    // shared: the cloth surface. X is px along the cloth from the roller (a content coordinate), v is 0 bottom .. 1 top.
    // The unfurl slides the cloth out of the roller; it is held at the roller and free at the far end.
    var CLOTH =
      "uniform vec2 uSize; uniform float uLen, uTime, uReveal, uWind, uBob;\n" +
      "float xsOf(float X){ return X - (1. - uReveal)*uLen; }\n" +
      "vec3 P(float X, float v){ float x = xsOf(X), e = v - 0.5, t = uTime;\n" +
      "  float w = uWind*sin(1.5708*clamp(x/uLen*1.15, 0., 1.));\n" +
      "  float tail = clamp((X - uSize.x)/max(1., uLen - uSize.x), 0., 1.);\n" +
      "  float z = w*(3. + 7.*sin(6.2832*(x/820. - 0.27*t) + 1.3*v) + 2.6*sin(6.2832*(x/330. - 0.5*t) + 2.2*v + 1.3) + sin(6.2832*(x/150. - 0.95*t) - 1.8*v + 0.4));\n" +
      "  float y = w*(2.*sin(6.2832*(x/900. - 0.24*t) + 0.6) + e*(3.*sin(6.2832*(x/420. - 0.47*t) + 2.) + 1.4*sin(6.2832*(x/120. - 1.3*t))));\n" +
      "  y += tail*1.8*sin(6.2832*(x/40. - 2.2*t) + 9.*v); z += tail*3.*sin(6.2832*(x/50. - 2.*t) + 5.*v);\n" +
      "  return vec3(x, e*uSize.y + y + uBob, z); }\n";

    var clothMat = mine(new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: CLOTH +
        "varying vec2 vUv; varying vec3 vN, vW; varying float vZ, vX;\n" +
        "void main(){ float X = uv.x*uLen; vX = X; vUv = uv; vec3 p = P(X, uv.y);\n" +
        "  float dv = 4./uSize.y; vec3 a = P(X + 2.5, uv.y) - P(X - 2.5, uv.y), b = P(X, uv.y + dv) - P(X, uv.y - dv);\n" +
        "  a.z *= 2.6; b.z *= 2.6; vN = normalize(cross(a, b)); vZ = p.z;\n" +
        "  vec4 wp = modelMatrix*vec4(p, 1.); vW = wp.xyz; gl_Position = projectionMatrix*viewMatrix*wp; }",
      fragmentShader:
        "uniform sampler2D tCol, tInk; uniform vec2 uSize, uTexel; uniform float uLen, uTime, uReveal;\n" +
        "varying vec2 vUv; varying vec3 vN, vW; varying float vZ, vX;\n" + NOISE + "\n" +
        "float tailE(float py){ float H = uSize.y, L = uLen - uSize.x, vv = abs(py - 0.5*H)/(0.5*H);\n" +
        "  float ec = L*(1. - vv/0.66), es = L*0.58*clamp((vv - 0.52)/0.48, 0., 1.);\n" +
        "  float i = floor(py/4.2), f = fract(py/4.2), j1 = mix(h21(vec2(i, 5.)), h21(vec2(i + 1., 5.)), f);\n" +
        "  float k = floor(py/9.), g = fract(py/9.), j2 = mix(h21(vec2(k, 8.)), h21(vec2(k + 1., 8.)), g);\n" +
        "  float torn = 1. - smoothstep(0.45, 0.62, vv);\n" +
        "  return max(ec - torn*(j1*7. + j2*8.), es - (1. - torn)*j1*2.); }\n" +
        "void main(){ float X = vX, xs = X - (1. - uReveal)*uLen, py = vUv.y*uSize.y;\n" +
        "  vec2 uv = vec2(X/uLen, vUv.y);\n" +
        "  vec3 col = texture2D(tCol, uv, -0.35).rgb; vec4 ik = texture2D(tInk, uv, -0.35);\n" +
        "  float ia = texture2D(tInk, uv - vec2(uTexel.x, 0.)).r, ib = texture2D(tInk, uv + vec2(uTexel.x, 0.)).r;\n" +
        "  float ic = texture2D(tInk, uv - vec2(0., uTexel.y)).r, id = texture2D(tInk, uv + vec2(0., uTexel.y)).r;\n" +
        "  vec3 bump = vec3(ia - ib, ic - id, 0.)*0.9;\n" +
        // the free end is torn (tailE): tri is how far inside that tear this point is
        "  float tri = tailE(py) - (X - uSize.x); bump *= smoothstep(0., 6., tri);\n" +
        // wear: ink G (worn patches, splits, cracks, bites), broken up along the threads (each warp row and weft column
        // wears a little differently, and abrasion streaks along the warp), fraying along the long edges and the tear
        "  float side = step(0.5, vUv.y), edgeY = min(vUv.y, 1. - vUv.y)*uSize.y;\n" +
        "  float frayY = 0.8 + 2.6*vn(vec2(X*0.25, 7. + side*6.))*vn(vec2(X*0.04, 3. + side*8.)) + 0.8*vn(vec2(X*1.3, 2. + side*7.));\n" +
        "  vec2 q = vec2(X, py)/3.4, cl = floor(q), f = fract(q) - 0.5, aq = min(fwidth(q), vec2(0.45));\n" +
        "  float w = ik.g, m = smoothstep(0.02, 0.25, w);\n" +
        "  w = clamp(w + m*((fbm3(vec2(X, py)*0.11) - 0.5)*0.3 + (vn(vec2(X*0.05, py*0.45)) - 0.5)*0.32 + (h21(vec2(cl.y, 13.)) - 0.5)*0.24 + (h21(vec2(cl.x, 17.)) - 0.5)*0.08), 0., 1.);\n" +
        "  w = max(w, 0.5*vn(vec2(X*0.02, 5. + side*9.))*(1. - smoothstep(frayY, frayY + 3.5, edgeY)));\n" +
        "  w = max(w, 0.92*(1. - smoothstep(0., 9., tri)));\n" +
        // the weave: warp threads run along the scroll, weft across it. Each thread gives way where the wear passes its own
        // strength, the weft first (as in shattered silk), so a worn patch thins, ladders into bare warp, then opens
        "  float sW = 0.7 + 0.28*h21(vec2(cl.y*1.31, floor(q.x/7. + h21(vec2(cl.y, 1.7))*7.) + 0.5));\n" +
        "  float sF = 0.45 + 0.4*h21(vec2(cl.x*0.77 + 9.1, floor(q.y/5. + h21(vec2(cl.x, 4.1))*5.) + 3.3));\n" +
        "  float tW = 0.5 - 0.28*smoothstep(0.35, 0.8, w), tF = 0.5 - 0.3*smoothstep(0.3, 0.7, w);\n" +
        "  float onW = (1. - smoothstep(tW - aq.y, tW + aq.y, abs(f.y)))*(1. - smoothstep(sW - 0.03, sW + 0.03, w));\n" +
        "  float onF = (1. - smoothstep(tF - aq.x, tF + aq.x, abs(f.x)))*(1. - smoothstep(sF - 0.03, sF + 0.03, w));\n" +
        "  float cover = max(1. - smoothstep(0.3, 0.42, w), max(onW, onF));\n" +
        // loose ends past the edges: long warp ends hang out of the torn end, short weft ends out of the long edges
        "  float ae = fwidth(edgeY), at = fwidth(tri), inY = smoothstep(frayY - ae, frayY + ae, edgeY), inT = smoothstep(-at, at, tri);\n" +
        "  float flT = 22.*pow(h21(vec2(cl.y, 91.)), 3.), flY = 2.8*pow(h21(vec2(cl.x, 61. + side*6.)), 2.);\n" +
        "  float thW = 1. - smoothstep(0.2 - aq.y, 0.2 + aq.y, abs(f.y)), thF = 1. - smoothstep(0.2 - aq.x, 0.2 + aq.x, abs(f.x));\n" +
        "  float loose = max(thW*(1. - inT)*inY*(1. - smoothstep(flT - 1., flT, -tri)), thF*(1. - inY)*inT*(1. - smoothstep(flY - 0.6, flY, frayY - edgeY)));\n" +
        "  float al = inY*inT*cover + (1. - inY*inT)*loose;\n" +
        // worn threads: the dye rubbed off toward the raw silk, thread by thread, each thread rounded
        "  float worn = max(smoothstep(0.12, 0.5, w), 1. - inY*inT), lum = dot(col, vec3(0.3, 0.59, 0.11));\n" +
        "  float tsh = onW >= onF ? clamp(1. - abs(f.y)/max(tW, 0.05), 0., 1.) : clamp(1. - abs(f.x)/max(tF, 0.05), 0., 1.);\n" +
        "  float tv = onW >= onF ? h21(vec2(cl.y, floor(q.x/5.) + 0.3)) : h21(vec2(cl.x + 50., floor(q.y/3.) + 0.7));\n" +
        "  vec3 fib = mix(vec3(0.11, 0.045, 0.026), vec3(0.19, 0.11, 0.065), smoothstep(0.5, 0.95, w))*(0.7 + 0.5*tv);\n" +
        "  col = mix(col, fib*(0.62 + 0.5*sqrt(tsh)), worn*0.85);\n" +
        "  vec3 N = normalize(normalize(vN) + bump), V = normalize(cameraPosition - vW);\n" +
        "  vec3 L1 = normalize(vec3(-0.75, 0.3, 0.6)), L2 = normalize(vec3(0.8, 0.2, 0.6));\n" +
        "  float dif = 0.75*max(dot(N, L1), 0.) + 0.3*max(dot(N, L2), 0.);\n" +
        "  float sp = pow(max(dot(N, normalize(L1 + V)), 0.), 14.) + 0.5*pow(max(dot(N, normalize(L2 + V)), 0.), 18.);\n" +
        "  float occ = smoothstep(-10., 14., vZ), dim = 0.62 + 0.38*smoothstep(0., 7., tri);\n" +
        "  vec3 c = col*(0.1 + 1.2*dif)*(0.55 + 0.55*occ)*dim*(1. - 0.12*ik.b);\n" +
        "  c += vec3(0.55, 0.17, 0.08)*max(sp - 0.3, 0.)*0.35*(1. - ik.r)*(0.35 + 0.65*occ)*(1. - 0.6*worn);\n" +
        "  float sw = exp(-pow((X + (1. - vUv.y)*uSize.y*0.7 - (mod(uTime*230., uSize.x + 1500.) - 500.))/55., 2.));\n" +
        "  vec3 hue = col/max(max(col.r, max(col.g, col.b)), 1e-3);\n" +
        "  c += ik.r*hue*(sp*0.85 + sw*0.6 + 0.015)*(1. - 0.7*worn);\n" +
        "  float ax = fwidth(xs); al *= smoothstep(-ax, ax, xs);\n" +
        "  gl_FragColor = vec4(c, al);\n#include <colorspace_fragment>\n}",
    }));
    var cloth = new THREE.Mesh(mine(new THREE.PlaneGeometry(1, 1, 320, 14)), clothMat);
    cloth.frustumCulled = false; cloth.renderOrder = 1; rig.add(cloth);

    var quadGeo = mine(new THREE.PlaneGeometry(1, 1));
    var rollMat = mine(new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    var roll = new THREE.Mesh(quadGeo, rollMat);
    roll.renderOrder = 2; roll.frustumCulled = false; sScene.add(roll);
    var shadowTex = (function () {
      var c = mkCanvas(512, 128), g = c.getContext("2d");
      g.filter = "blur(12px)"; g.fillStyle = "#000"; g.fillRect(22, 36, 468, 56);
      return mine(new THREE.CanvasTexture(c));
    })();
    var shadowMat = mine(new THREE.MeshBasicMaterial({ color: 0x000000, map: shadowTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    var shadow = new THREE.Mesh(quadGeo, shadowMat);
    shadow.renderOrder = 0; shadow.frustumCulled = false; sScene.add(shadow);

    var texCol = null, texInk = null, texRoll = null;
    function mkTex(c, srgb) {
      var t = new THREE.CanvasTexture(c);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = MAXANI;
      return t;
    }
    var GOLD = ["#2e180a", "#8a5a24", "#d7a95e", "#f6dc9c", "#b07c38", "#4a2a10"];

    // the sheet, painted from the live DOM layout. Ink texture: R gold leaf (sheen, relief), G holes, B wear around the holes.
    function drawSheet() {
      var sr = sheetEl.getBoundingClientRect(), W = sr.width, H = sr.height, WT = G ? G.len : W;
      var S = Math.min(2 * sPR, (r2.capabilities.maxTextureSize - 8) / WT);
      var cw = Math.max(2, Math.ceil(WT * S)), ch = Math.max(2, Math.ceil(H * S)), sx = cw / WT;
      var cc = mkCanvas(cw, ch), g = cc.getContext("2d"), ic = mkCanvas(cw, ch), k = ic.getContext("2d");
      g.setTransform(sx, 0, 0, ch / H, 0, 0); k.setTransform(sx, 0, 0, ch / H, 0, 0);
      k.fillStyle = "#000"; k.fillRect(0, 0, WT, H); k.globalCompositeOperation = "lighter";
      var R = rnd(41), i, x, y;
      function box(e) { var r = e.getBoundingClientRect(); return { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height }; }
      function both(fn, col, ia) { fn(g, col); if (ia > 0) fn(k, "rgba(255,0,0," + ia + ")"); }
      function line(x0, y0, x1, y1, lw) { return function (c, col) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }; }
      var cs = getComputedStyle(sheetEl), bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
      var feats = sheetEl.querySelector(".sy-feats"), fr = feats ? box(feats) : { x: 0, y: bt + 8, w: W, h: H - bt - bb - 16 };
      var bros = [].map.call(sheetEl.querySelectorAll(".sy-brocade"), box);
      var inL = fr.x, inR = WT - 1;

      // 1. old silk in the sails' shadowed red: base, stains, weave, specks, storage creases, faint scratches, shading toward the edges
      var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#1b0603"); gr.addColorStop(0.5, "#130402"); gr.addColorStop(1, "#0b0201");
      g.fillStyle = gr; g.fillRect(0, 0, WT, H);
      for (i = 0; i < WT * H / 700; i++) {
        x = R() * WT; y = R() * H;
        var rad = 5 + R() * Math.min(70, H * 0.7), a = 0.03 + R() * 0.08, q = R(), rg = g.createRadialGradient(x, y, 0, x, y, rad);
        rg.addColorStop(0, q < 0.45 ? "rgba(20,2,0," + a * 1.5 + ")" : q < 0.82 ? "rgba(60,8,3," + a * 1.4 + ")" : "rgba(90,40,26," + a * 0.35 + ")");
        rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (y = 0; y < H; y += 1.15) for (x = -R() * 60; x < WT;) {
        var len = 12 + R() * 150;
        g.fillStyle = R() < 0.5 ? "rgba(255,170,120," + (0.01 + R() * 0.02) + ")" : "rgba(10,1,0," + (0.08 + R() * 0.1) + ")";
        g.fillRect(x, y, len, 0.5); x += len + R() * 10;
      }
      for (i = 0; i < WT * H / 50; i++) { g.fillStyle = R() < 0.72 ? "rgba(0,0,0," + (0.12 + R() * 0.25) + ")" : "rgba(240,150,100," + (0.04 + R() * 0.08) + ")"; g.fillRect(R() * WT, R() * H, 0.4 + R() * 0.9, 0.4 + R() * 0.9); }
      var creases = [];
      for (x = 30 + R() * 60; x < WT - 20; x += 60 + R() * 120) {
        var sl = (R() - 0.5) * 5, ca = 0.2 + R() * 0.25; creases.push([x, sl]);
        g.lineWidth = 0.7; g.strokeStyle = "rgba(0,0,0," + ca + ")"; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + sl, H); g.stroke();
        g.strokeStyle = "rgba(228,180,128," + ca * 0.22 + ")"; g.beginPath(); g.moveTo(x + 0.8, 0); g.lineTo(x + 0.8 + sl, H); g.stroke();
      }
      for (i = 0; i < WT / 90; i++) { x = R() * WT; y = R() * H; g.strokeStyle = "rgba(220,180,130," + (0.03 + R() * 0.04) + ")"; g.lineWidth = 0.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10 + R() * 30, y + (R() - 0.5) * 12, x + 20 + R() * 50, y + (R() - 0.5) * 16); g.stroke(); }
      var vg = g.createLinearGradient(0, 0, WT, 0), e0 = Math.min(0.2, 70 / WT);
      vg.addColorStop(0, "rgba(0,0,0,.5)"); vg.addColorStop(e0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = vg; g.fillRect(0, 0, WT, H);
      var hg = g.createLinearGradient(0, bt, 0, H - bb), e1 = Math.min(0.3, 9 / Math.max(1, H - bt - bb));
      hg.addColorStop(0, "rgba(0,0,0,.45)"); hg.addColorStop(e1, "rgba(0,0,0,0)"); hg.addColorStop(1 - e1, "rgba(0,0,0,0)"); hg.addColorStop(1, "rgba(0,0,0,.45)");
      g.fillStyle = hg; g.fillRect(0, bt, WT, H - bt - bb);
      // 1b. age: sun-faded patches, soot, water-stain tide lines, foxing, grime toward the torn end
      function blob(c, x, y, r, n, jit) {
        c.beginPath();
        for (var j = 0; j < n; j++) { var an = (j / n) * 6.2832, rr = r * (1 - jit + R() * jit * 2); j ? c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.7) : c.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.7); }
        c.closePath();
      }
      for (i = 0; i < Math.max(3, Math.round(WT / 300)); i++) {
        x = R() * WT; y = R() * H; var fr2 = 40 + R() * 110, fa = 0.03 + R() * 0.05, fg = g.createRadialGradient(x, y, 0, x, y, fr2);
        fg.addColorStop(0, "rgba(128,82,62," + fa + ")"); fg.addColorStop(0.55, "rgba(128,82,62," + fa * 0.5 + ")"); fg.addColorStop(1, "rgba(128,82,62,0)");
        g.fillStyle = fg; g.fillRect(x - fr2, y - fr2, fr2 * 2, fr2 * 2);
      }
      for (i = 0; i < Math.max(4, Math.round(WT / 190)); i++) {
        x = R() * WT; y = R() * H; var so = 30 + R() * 100, sa = 0.16 + R() * 0.22, sg2 = g.createRadialGradient(x, y, 0, x, y, so);
        sg2.addColorStop(0, "rgba(8,1,0," + sa + ")"); sg2.addColorStop(1, "rgba(8,1,0,0)"); g.fillStyle = sg2; g.fillRect(x - so, y - so, so * 2, so * 2);
      }
      for (i = 0; i < Math.max(3, Math.round(WT / 280)); i++) {
        x = 40 + R() * (WT - 80); y = R() * H; var sr2 = 12 + R() * Math.min(44, H * 0.45);
        blob(g, x, y, sr2, 30, 0.2); g.fillStyle = "rgba(8,1,0,.16)"; g.fill();
        g.lineWidth = 1.1; g.strokeStyle = "rgba(176,128,98,.12)"; g.stroke();
        blob(g, x + 1.4, y + 0.9, sr2 * 0.93, 30, 0.14); g.lineWidth = 1.4; g.strokeStyle = "rgba(6,1,0,.4)"; g.stroke();
        if (R() < 0.6) { blob(g, x + (R() - 0.5) * 6, y + (R() - 0.5) * 4, sr2 * (1.18 + R() * 0.25), 30, 0.16); g.lineWidth = 0.8; g.strokeStyle = "rgba(14,1,0,.24)"; g.stroke(); }
      }
      // foxing: little clusters of brown spots
      for (i = 0; i < Math.max(4, Math.round(WT / 150)); i++) {
        var xf = R() * WT, yf = R() * H, fn = 5 + Math.floor(R() * 14);
        for (var fj = 0; fj < fn; fj++) {
          var fd = R() * 13, fa2 = R() * 6.2832;
          g.fillStyle = "rgba(" + (R() < 0.5 ? "20,4,1," : "58,20,8,") + (0.22 + R() * 0.35) + ")";
          g.beginPath(); g.arc(xf + Math.cos(fa2) * fd, yf + Math.sin(fa2) * fd * 0.6, 0.35 + R() * R() * 1.8, 0, 6.2832); g.fill();
        }
      }
      var tg = g.createLinearGradient(Math.max(0, W - 90), 0, WT, 0); tg.addColorStop(0, "rgba(8,1,0,0)"); tg.addColorStop(1, "rgba(8,1,0,.42)");
      g.fillStyle = tg; g.fillRect(Math.max(0, W - 90), 0, WT - Math.max(0, W - 90), H);

      // 2. black silk mount along both long edges, a thread in the sails' red on each side of it
      g.fillStyle = "#0a0605"; g.fillRect(0, 0, WT, bt); g.fillRect(0, H - bb, WT, bb);
      both(line(0, bt + 0.5, WT, bt + 0.5, 1), "rgba(170,44,20,.9)", 0.5);
      both(line(0, H - bb - 0.5, WT, H - bb - 0.5, 1), "rgba(170,44,20,.9)", 0.5);
      both(line(0, bt * 0.42, WT, bt * 0.42, 0.5), "rgba(150,40,18,.55)", 0.25);
      both(line(0, H - bb * 0.42, WT, H - bb * 0.42, 0.5), "rgba(150,40,18,.55)", 0.25);

      // 3. key-fret band in the sails' red between the mount and the list (a plain thread where there is no room)
      function fret(y0, h, baseTop) {
        return function (c, col) {
          var u = h * 1.3, n = Math.max(0, Math.floor((inR - inL - 8) / u)), x0 = inL + ((inR - inL) - n * u) / 2;
          function Y(t) { return baseTop ? y0 + h - t * h : y0 + t * h; }
          c.strokeStyle = col; c.lineWidth = Math.max(0.6, h * 0.12); c.lineJoin = "miter"; c.beginPath();
          for (var j = 0; j < n; j++) { var xx = x0 + j * u; c.moveTo(xx, Y(1)); c.lineTo(xx, Y(0)); c.lineTo(xx + u * 0.8, Y(0)); c.lineTo(xx + u * 0.8, Y(0.68)); c.lineTo(xx + u * 0.38, Y(0.68)); c.lineTo(xx + u * 0.38, Y(0.36)); }
          c.moveTo(x0, Y(1)); c.lineTo(x0 + n * u, Y(1)); c.stroke();
        };
      }
      var topGap = fr.y - bt, botGap = H - bb - (fr.y + fr.h);
      if (topGap >= 7) both(fret(bt + 2, topGap - 4, true), "rgba(176,48,22,.78)", 0.4);
      else if (topGap >= 3) both(line(inL, bt + topGap / 2, inR, bt + topGap / 2, 0.5), "rgba(170,44,20,.55)", 0.25);
      if (botGap >= 7) both(fret(fr.y + fr.h + 2, botGap - 4, false), "rgba(176,48,22,.78)", 0.4);
      else if (botGap >= 3) both(line(inL, H - bb - botGap / 2, inR, H - bb - botGap / 2, 0.5), "rgba(170,44,20,.55)", 0.25);

      // 4. rules and dividers, taken from the list's own borders: the long rules belong to the red border, the dividers stay gold
      if (feats) {
        both(line(inL, fr.y + 0.5, inR, fr.y + 0.5, 1), "rgba(176,48,22,.7)", 0.35);
        both(line(inL, fr.y + fr.h - 0.5, inR, fr.y + fr.h - 0.5, 1), "rgba(176,48,22,.7)", 0.35);
        [].forEach.call(feats.children, function (li) {
          var b = box(li), ls = getComputedStyle(li);
          if (parseFloat(ls.borderLeftWidth) > 0) {
            var mx = b.x + 0.5, my = b.y + b.h / 2;
            both(line(mx, b.y + 7, mx, b.y + b.h - 7, 0.8), "rgba(226,176,96,.6)", 0.55);
            both(function (c, col) { c.fillStyle = col; c.beginPath(); c.moveTo(mx, my - 3.6); c.lineTo(mx + 2.4, my); c.lineTo(mx, my + 3.6); c.lineTo(mx - 2.4, my); c.closePath(); c.fill(); }, "rgba(240,196,112,.95)", 0.95);
          }
          if (parseFloat(ls.borderTopWidth) > 0) both(line(b.x + 8, b.y + 0.5, b.x + b.w - 8, b.y + 0.5, 0.8), "rgba(196,151,78,.45)", 0.45);
        });
      }

      // 5. brocade at the roller end: hull-black silk, lattice and edges in the sails' red (the far end runs on into the torn tail)
      bros.slice(0, 1).forEach(function (b) {
        var bg = g.createLinearGradient(b.x, 0, b.x + b.w, 0); bg.addColorStop(0, "#0a0403"); bg.addColorStop(0.5, "#221009"); bg.addColorStop(1, "#0a0403");
        g.fillStyle = bg; g.fillRect(b.x, b.y, b.w, b.h);
        both(function (c, col) {
          c.save(); c.beginPath(); c.rect(b.x, b.y, b.w, b.h); c.clip(); c.strokeStyle = col; c.lineWidth = 0.6; c.beginPath();
          for (var s = -b.h; s < b.w + b.h; s += 6) { c.moveTo(b.x + s, b.y); c.lineTo(b.x + s + b.h, b.y + b.h); c.moveTo(b.x + s, b.y + b.h); c.lineTo(b.x + s + b.h, b.y); }
          c.stroke(); c.restore();
        }, "rgba(150,38,18,.55)", 0.2);
        both(line(b.x + 0.5, b.y, b.x + 0.5, b.y + b.h, 1), "rgba(176,48,22,.85)", 0.45);
        both(line(b.x + b.w - 0.5, b.y, b.x + b.w - 0.5, b.y + b.h, 1), "rgba(176,48,22,.85)", 0.45);
      });

      // 5b. the trim threads rubbed away in places along the mount, frets and rules
      function abrade(y0, y1, n) {
        for (var q = 0; q < n; q++) {
          var ax = R() * WT, ay = y0 + R() * (y1 - y0), aw = 0.6 + R() * 2.4, ah = 0.5 + R() * 1.2;
          g.fillStyle = "rgba(" + (R() < 0.5 ? "10,2,1," : "22,5,2,") + (0.55 + R() * 0.4) + ")"; g.fillRect(ax, ay, aw, ah);
          k.globalCompositeOperation = "source-over"; k.fillStyle = "#000"; k.fillRect(ax, ay, aw, ah); k.globalCompositeOperation = "lighter";
        }
      }
      abrade(0, fr.y + 1.5, Math.round(WT / 5)); abrade(fr.y + fr.h - 1.5, H, Math.round(WT / 5));
      // and worn off in longer stretches along the frets
      function wornSpan(y0, y1, n, rgb) {
        for (var q = 0; q < n; q++) {
          var wx = inL + R() * (WT - inL), wl = 14 + R() * 80, wa = 0.4 + R() * 0.45, kc = "rgb(" + Math.round(255 * (1 - wa)) + ",255,255)";
          var wg = g.createLinearGradient(wx, 0, wx + wl, 0), kg = k.createLinearGradient(wx, 0, wx + wl, 0);
          wg.addColorStop(0, "rgba(" + rgb + ",0)"); wg.addColorStop(0.3, "rgba(" + rgb + "," + wa + ")"); wg.addColorStop(0.7, "rgba(" + rgb + "," + wa + ")"); wg.addColorStop(1, "rgba(" + rgb + ",0)");
          kg.addColorStop(0, "#fff"); kg.addColorStop(0.3, kc); kg.addColorStop(0.7, kc); kg.addColorStop(1, "#fff");
          g.fillStyle = wg; g.fillRect(wx, y0, wl, y1 - y0);
          k.globalCompositeOperation = "multiply"; k.fillStyle = kg; k.fillRect(wx, y0, wl, y1 - y0); k.globalCompositeOperation = "lighter";
        }
      }
      if (topGap >= 3) wornSpan(bt + 1, fr.y - 0.5, Math.max(2, Math.round(WT / 260)), "16,4,2");
      if (botGap >= 3) wornSpan(fr.y + fr.h + 0.5, H - bb - 1, Math.max(2, Math.round(WT / 260)), "9,2,1");

      // 6. the words, placed exactly where the browser laid them out (their boxes are kept clear of tears)
      var keepOut = [];
      g.textBaseline = k.textBaseline = "alphabetic";
      [].forEach.call(sheetEl.querySelectorAll(".sy-num,.sy-lab,.sy-ft"), function (e) {
        var s = getComputedStyle(e);
        if (s.display === "none") return;
        var kind = e.classList.contains("sy-num") ? 0 : e.classList.contains("sy-lab") ? 1 : 2, upper = s.textTransform === "uppercase";
        g.font = k.font = s.fontStyle + " " + s.fontWeight + " " + s.fontSize + " " + s.fontFamily;
        if ("letterSpacing" in g) g.letterSpacing = k.letterSpacing = s.letterSpacing === "normal" ? "0px" : s.letterSpacing;
        var tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), n, rgn = document.createRange(), m, re;
        while ((n = tw.nextNode())) {
          re = /\S+/g;
          while ((m = re.exec(n.data))) {
            rgn.setStart(n, m.index); rgn.setEnd(n, m.index + m[0].length);
            var rs = rgn.getClientRects();
            if (!rs.length) continue;
            var t = upper ? m[0].toUpperCase() : m[0], mt = g.measureText(t), asc = mt.fontBoundingBoxAscent, dsc = mt.fontBoundingBoxDescent;
            var bx = rs[0].left - sr.left, by = rs[0].top - sr.top + (rs[0].height - asc - dsc) / 2 + asc;
            keepOut.push({ x: bx, y: rs[0].top - sr.top, w: rs[0].width, h: rs[0].height });
            if (kind === 0) {
              var lg = g.createLinearGradient(0, by - asc * 0.8, 0, by + dsc * 0.3);
              lg.addColorStop(0, "#efcb84"); lg.addColorStop(0.5, "#cf9a4a"); lg.addColorStop(1, "#845624");
              g.shadowColor = "rgba(36,4,0,.7)"; g.shadowBlur = 3 * sx; g.shadowOffsetY = 1 * sx; g.fillStyle = lg; g.fillText(t, bx, by); g.shadowBlur = 0; g.shadowOffsetY = 0;
              k.fillStyle = "rgb(255,0,0)"; k.fillText(t, bx, by);
            } else if (kind === 1) {
              g.fillStyle = "#e6b964"; g.fillText(t, bx, by);
              k.fillStyle = "rgba(255,0,0,.45)"; k.fillText(t, bx, by);
            } else {
              g.fillStyle = "#efdcb6"; g.fillText(t, bx, by);
              k.fillStyle = "rgba(255,0,0,.12)"; k.fillText(t, bx, by);
            }
          }
        }
      });
      if ("letterSpacing" in g) g.letterSpacing = k.letterSpacing = "0px";

      // 7. the seal: hull-black, stamped in gold, a little worn
      var chop = sheetEl.querySelector(".sy-chop");
      if (chop && getComputedStyle(chop).display !== "none" && chop.offsetWidth) {
        var cb = box(chop), zs = chop.offsetWidth;
        keepOut.push(cb);
        g.save(); g.translate(cb.x + cb.w / 2, cb.y + cb.h / 2); g.rotate(-4 * Math.PI / 180);
        g.fillStyle = "#170604"; g.fillRect(-zs / 2, -zs / 2, zs, zs);
        g.strokeStyle = "rgba(231,184,99,.85)"; g.lineWidth = 0.9; g.strokeRect(-zs / 2 + 2.5, -zs / 2 + 2.5, zs - 5, zs - 5);
        g.fillStyle = "#e9bb66"; g.font = getComputedStyle(chop).fontSize + ' "Ma Shan Zheng", serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("舟", 0, 1);
        for (i = 0; i < 70; i++) { g.fillStyle = "rgba(23,6,4," + (0.2 + R() * 0.5) + ")"; g.fillRect(-zs / 2 + R() * zs, -zs / 2 + R() * zs, 0.5 + R(), 0.5 + R()); }
        g.restore();
      }

      // 8. wear, the way old silk really fails (museum silks: shattered silk, the Tang banners from Dunhuang). The weft goes
      // first, so a worn patch thins, then ladders into bare warp threads, then opens; splits run lengthwise along the
      // warp; the rolling creases crack across; the long edges lose stepped bites. All of it is a wear field in ink G
      // (0 sound .. 1 gone) and the shader breaks each thread where the wear passes that thread's own strength.
      // Ink B: grime soaked into the silk around the worn places. Nothing comes near the words.
      var spots = [], made, tries;
      function clearOf(x, y, rx, ry) {
        if (x - rx < inL + 12) return false;
        for (var q = 0; q < keepOut.length; q++) { var b = keepOut[q]; if (x + rx > b.x - 7 && x - rx < b.x + b.w + 7 && y + ry > b.y - 7 && y - ry < b.y + b.h + 7) return false; }
        for (q = 0; q < spots.length; q++) { var s = spots[q]; if (Math.abs(x - s[0]) < rx + s[2] + 12 && Math.abs(y - s[1]) < ry + s[3] + 8) return false; }
        return true;
      }
      // a soft elliptical wear (ink G) or grime (ink B) patch, peak v
      function blobK(x, y, rx, ry, v, blue) {
        var c8 = Math.round(255 * Math.min(1, v)), rg = k.createRadialGradient(0, 0, 0, 0, 0, 1);
        rg.addColorStop(0, blue ? "rgb(0,0," + c8 + ")" : "rgb(0," + c8 + ",0)");
        rg.addColorStop(0.5, blue ? "rgb(0,0," + Math.round(c8 * 0.55) + ")" : "rgb(0," + Math.round(c8 * 0.62) + ",0)");
        rg.addColorStop(1, "#000");
        k.save(); k.translate(x, y); k.scale(rx, ry); k.fillStyle = rg; k.beginPath(); k.arc(0, 0, 1, 0, 6.2832); k.fill(); k.restore();
      }
      // worn patches: a few soft lobes each; most wear right through in the middle, the rest only go threadbare
      var nZ = Math.max(3, Math.round(WT / 130));
      for (made = 0, tries = 0; made < nZ && tries < nZ * 80; tries++) {
        var zr = 12 + R() * 20, zh = zr * (0.3 + R() * 0.3), zx = inL + 16 + R() * (WT - inL - 24), zy = bt + R() * (H - bt - bb);
        if (!clearOf(zx, zy, zr * 1.4, zh * 1.4)) continue;
        var kind = R(), peak = kind < 0.4 ? 0.85 + R() * 0.25 : 0.42 + R() * 0.22;
        if (kind > 0.68) {
          // lace: a threadbare patch riddled with small holes
          blobK(zx, zy, zr, zh * 1.1, 0.36 + R() * 0.12);
          for (var lb = 0, ln = 6 + Math.floor(R() * 12); lb < ln; lb++) blobK(zx + (R() - 0.5) * zr * 1.4, zy + (R() - 0.5) * zh * 1.4, 1.5 + R() * 3.5, 1.2 + R() * 2.2, 0.75 + R() * 0.35);
        } else {
          for (var zb = 0, zn = 3 + Math.floor(R() * 4); zb < zn; zb++) {
            var f2 = 0.35 + R() * 0.5;
            blobK(zx + (R() - 0.5) * zr * 0.8, zy + (R() - 0.5) * zh * 0.8, zr * f2, zh * f2 * (0.7 + R() * 0.5), peak * (0.5 + R() * 0.5));
          }
        }
        blobK(zx, zy, zr * 1.6, zh * 1.9, 0.5, true);
        spots.push([zx, zy, zr * 1.4, zh * 1.4]); made++;
      }
      // splits along the warp, often a few side by side, each on a faint fold line
      for (made = 0, tries = 0; made < Math.max(2, Math.round(WT / 190)) && tries < 500; tries++) {
        var ll = 20 + R() * 90, n2 = R() < 0.45 ? 2 + Math.floor(R() * 2) : 1, lx = inL + 20 + R() * (WT - inL - 40), ly = bt + 3 + R() * (H - bt - bb - 6);
        if (!clearOf(lx, ly, ll * 0.8 + 3, 3 + n2 * 3.5)) continue;
        for (var sp2 = 0; sp2 < n2; sp2++) {
          var sy = ly + (sp2 - (n2 - 1) / 2) * (3.2 + R() * 3.5), sl = ll * (0.55 + R() * 0.45), sx0 = lx - sl / 2 + (R() - 0.5) * ll * 0.3, v2 = Math.round(255 * (0.88 + R() * 0.12));
          var lg = k.createLinearGradient(sx0, 0, sx0 + sl, 0);
          lg.addColorStop(0, "#000"); lg.addColorStop(0.18, "rgb(0," + v2 + ",0)"); lg.addColorStop(0.82, "rgb(0," + v2 + ",0)"); lg.addColorStop(1, "#000");
          k.fillStyle = lg; k.fillRect(sx0, sy - 1.6, sl, 3.2);
          blobK(sx0 + sl / 2, sy, sl * 0.62, 4, 0.36);
          g.strokeStyle = "rgba(0,0,0,.3)"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(sx0 - sl * 0.2, sy); g.lineTo(sx0 + sl * 1.2, sy + (R() - 0.5)); g.stroke();
        }
        spots.push([lx, ly, ll * 0.8, 3 + n2 * 3.5]); made++;
      }
      // the rolling creases crack across the scroll, starting from an edge
      for (made = 0, tries = 0; made < Math.max(1, Math.round(WT / 500)) && tries < 300; tries++) {
        var cxk = inL + 30 + R() * (W - inL - 60), fromTop = R() < 0.5, cLen = (H - bt - bb) * (0.18 + R() * 0.3), cy0 = fromTop ? 0 : H - cLen;
        if (!clearOf(cxk, fromTop ? cLen * 0.65 : H - cLen * 0.65, 4, cLen * 0.65 + 2)) continue;
        var cg = k.createLinearGradient(0, fromTop ? 0 : H, 0, fromTop ? cLen : H - cLen);
        cg.addColorStop(0, "rgb(0,250,0)"); cg.addColorStop(0.7, "rgb(0,215,0)"); cg.addColorStop(1, "#000");
        k.fillStyle = cg; k.fillRect(cxk - 1, cy0, 2, cLen);
        blobK(cxk, fromTop ? 0 : H, 4, cLen * 1.1, 0.35);
        var c0 = fromTop ? 0 : H - cLen * 1.3, c1 = fromTop ? cLen * 1.3 : H;
        g.strokeStyle = "rgba(0,0,0,.38)"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(cxk, c0); g.lineTo(cxk + (R() - 0.5) * 1.5, c1); g.stroke();
        g.strokeStyle = "rgba(228,180,128,.06)"; g.beginPath(); g.moveTo(cxk + 0.8, c0); g.lineTo(cxk + 0.8, c1); g.stroke();
        spots.push([cxk, fromTop ? cLen * 0.65 : H - cLen * 0.65, 4, cLen * 0.65]); made++;
      }
      // stepped bites out of the long edges, where the weave gave way thread by thread
      k.filter = "blur(" + (0.6 * sx).toFixed(2) + "px)";
      for (i = 0; i < Math.max(6, Math.round(WT / 55)); i++) {
        var ex = inL + 16 + R() * (WT - inL - 24), top = R() < 0.5, ew = 6 + R() * 34, ed = 4 + R() * (R() < 0.35 ? 13 : 6);
        if (!clearOf(ex, top ? ed / 2 : H - ed / 2, ew / 2 + 2, ed / 2 + 2)) continue;
        for (var st2 = 0, sn = 1 + Math.floor(R() * 3), wcur = ew, dcur = -1; st2 < sn; st2++) {
          var dd = (ed + 1) / sn, xx = ex - wcur / 2 + (R() - 0.5) * 3;
          k.fillStyle = "rgb(0," + Math.round(235 + R() * 20) + ",0)";
          k.fillRect(xx, top ? dcur : H - dcur - dd, wcur, dd);
          dcur += dd; wcur *= 0.45 + R() * 0.4;
        }
        k.filter = "none"; blobK(ex, top ? 0 : H, ew * 0.8 + 4, ed + 4, 0.3); k.filter = "blur(" + (0.6 * sx).toFixed(2) + "px)";
        spots.push([ex, top ? ed / 2 : H - ed / 2, ew / 2, ed / 2]);
      }
      k.filter = "none";
      // the creases rubbed thin along their ridge (in short runs, never across the words)
      creases.forEach(function (cr) {
        if (R() < 0.45) return;
        var v3 = Math.round(255 * (0.16 + R() * 0.14));
        for (var yy = 0; yy < H; yy += 3) {
          var xx2 = cr[0] + (cr[1] * yy) / H, ok2 = xx2 > inL + 10;
          for (var q = 0; q < keepOut.length && ok2; q++) { var b = keepOut[q]; if (xx2 > b.x - 4 && xx2 < b.x + b.w + 4 && yy + 3 > b.y - 4 && yy < b.y + b.h + 4) ok2 = false; }
          if (ok2) { k.fillStyle = "rgb(0," + Math.round(v3 * (0.55 + 0.45 * Math.sin(yy * 0.13 + cr[0]))) + ",0)"; k.fillRect(xx2 - 1, yy, 2, 3); }
        }
      });
      // and long stretches of worn selvage
      for (i = 0; i < Math.max(3, Math.round(WT / 300)); i++) { var top3 = R() < 0.5; blobK(inL + R() * (WT - inL), top3 ? 0 : H, 30 + R() * 110, 5 + R() * 4, 0.28 + R() * 0.2); }

      if (texCol) texCol.dispose();
      if (texInk) texInk.dispose();
      texCol = mkTex(cc, true); texInk = mkTex(ic, false);
      U.tCol.value = texCol; U.tInk.value = texInk; U.uTexel.value.set(1.1 / WT, 1.1 / H);
    }

    // the roller: the rolled red silk on an ebony rod, gold caps, lotus-bud finials with carnelian beads
    function drawRoll(rw, bodyH, fin, bt) {
      var Ht = bodyH + fin * 2, sc = 2 * sPR, c = mkCanvas(Math.ceil(rw * sc), Math.ceil(Ht * sc)), g = c.getContext("2d");
      g.scale(sc, sc);
      function cyl(x, y, w, h, stops, rad) {
        var lg = g.createLinearGradient(x, 0, x + w, 0);
        stops.forEach(function (s, j) { lg.addColorStop(j / (stops.length - 1), s); });
        g.fillStyle = lg; g.beginPath();
        if (g.roundRect) g.roundRect(x, y, w, h, rad); else g.rect(x, y, w, h);
        g.fill();
      }
      var cx = rw / 2, rod = rw * 0.4;
      cyl(cx - rod / 2, fin * 0.3, rod, Ht - fin * 0.6, ["#020101", "#2e2019", "#5a4234", "#1c130e", "#020101"], rod / 2);
      cyl(0, fin, rw, bodyH, ["#030000", "#100302", "#1d0603", "#240804", "#140402", "#070100", "#020000"], 2.5);
      g.fillStyle = "rgba(6,3,2,.8)"; g.fillRect(0, fin, rw, bt + 1); g.fillRect(0, fin + bodyH - bt - 1, rw, bt + 1);
      g.fillStyle = "rgba(214,166,88,.85)"; g.fillRect(0, fin + bt + 1, rw, 0.8); g.fillRect(0, fin + bodyH - bt - 1.8, rw, 0.8);
      var sh = g.createLinearGradient(0, 0, rw, 0); sh.addColorStop(0, "rgba(0,0,0,.55)"); sh.addColorStop(0.42, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.6)");
      g.fillStyle = sh; g.fillRect(0, fin, rw, bodyH);
      cyl(-0.5, fin - 2.2, rw + 1, 2.6, GOLD, 1.2);
      cyl(-0.5, fin + bodyH - 0.4, rw + 1, 2.6, GOLD, 1.2);
      function finial() {
        var bw = rw * 0.8, tip = 0.6, base = fin * 0.6, lg = g.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
        GOLD.forEach(function (s, j) { lg.addColorStop(j / (GOLD.length - 1), s); });
        g.fillStyle = lg; g.beginPath(); g.moveTo(cx, tip);
        g.bezierCurveTo(cx + bw * 0.18, tip + base * 0.25, cx + bw * 0.56, base * 0.55, cx + bw * 0.34, base);
        g.lineTo(cx - bw * 0.34, base);
        g.bezierCurveTo(cx - bw * 0.56, base * 0.55, cx - bw * 0.18, tip + base * 0.25, cx, tip); g.fill();
        g.strokeStyle = "rgba(40,20,6,.55)"; g.lineWidth = 0.5; g.beginPath();
        g.moveTo(cx, tip + 1); g.quadraticCurveTo(cx - bw * 0.14, base * 0.6, cx - bw * 0.06, base);
        g.moveTo(cx, tip + 1); g.quadraticCurveTo(cx + bw * 0.14, base * 0.6, cx + bw * 0.06, base); g.stroke();
        cyl(cx - bw * 0.42, base, bw * 0.84, Math.max(1.2, fin * 0.09), GOLD, 0.8);
        var by = fin * 0.8, br = Math.min(rw * 0.22, fin * 0.13), rg = g.createRadialGradient(cx - br * 0.35, by - br * 0.35, br * 0.1, cx, by, br);
        rg.addColorStop(0, "#ff8a5c"); rg.addColorStop(0.45, "#a3261a"); rg.addColorStop(1, "#3a0806");
        g.fillStyle = rg; g.beginPath(); g.arc(cx, by, br, 0, 6.2832); g.fill();
      }
      finial();
      g.save(); g.translate(0, Ht); g.scale(1, -1); finial(); g.restore();
      if (texRoll) texRoll.dispose();
      texRoll = mkTex(c, true); rollMat.map = texRoll; rollMat.needsUpdate = true;
    }

    var G = null, key = "", fontGen = 0, ready = false, t0 = 0, RV = { from: 0, to: 1, t0: 0, dur: 2300, easeIn: false, set: false }, rvNow = 0, idle = false;
    function place() {
      var cr = gc.getBoundingClientRect(), sr = sheetEl.getBoundingClientRect(), elr = el.getBoundingClientRect();
      if (cr.width < 4 || cr.height < 4 || sr.width < 4 || sr.height < 4) { G = null; return false; }
      r2.setSize(cr.width, cr.height, false);
      var D = 1700;
      sCam.fov = (2 * Math.atan(cr.height / 2 / D) * 180) / Math.PI; sCam.aspect = cr.width / cr.height;
      sCam.position.set(0, 0, D); sCam.near = D * 0.5; sCam.far = D * 1.5; sCam.updateProjectionMatrix();
      var rr = rollEl ? rollEl.getBoundingClientRect() : { width: 16 }, rw = Math.max(12, rr.width);
      var bt = parseFloat(getComputedStyle(sheetEl).borderTopWidth) || 0;
      var tail = Math.max(16, elr.right - sr.right);
      G = { lx: sr.left - cr.left - cr.width / 2, cy: cr.height / 2 - (sr.top - cr.top + sr.height / 2), w: sr.width, h: sr.height, len: sr.width + tail, rw: rw, fin: Math.round(rw * 0.95 + 2), cw: cr.width };
      rig.position.set(G.lx, G.cy, 0);
      U.uSize.value.set(G.w, G.h); U.uLen.value = G.len;
      if (!ready) return true;
      var k2 = [Math.round(sr.width * 4), Math.round(sr.height * 4), Math.round(rw), fontGen].join();
      if (k2 !== key) { key = k2; drawSheet(); drawRoll(rw, G.h + 8, G.fin, bt); }
      return true;
    }
    function go() {
      if (ready) return;
      ready = true; t0 = performance.now(); if (!RV.set) RV.t0 = t0 + 350;
      place();
      if (!running) frame(performance.now());
    }
    var fl = document.fonts && document.fonts.load ? ['600 12px "EB Garamond"', '15px "EB Garamond"', '48px "Ma Shan Zheng"'].map(function (f) { return document.fonts.load(f, "一二三四舟Ab").catch(function () {}); }) : [];
    Promise.all(fl).then(function () { setTimeout(go, 60); });
    var goTimer = setTimeout(go, 3000);
    function onFonts() { fontGen++; if (place() && !running) frame(performance.now()); }
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", onFonts);

    function render(now) {
      if (!G || !ready || !texCol) { r2.clear(); return; }
      var anim = o.motion && !reduce, x = anim ? Math.min(1, Math.max(0, (now - RV.t0) / RV.dur)) : 1;
      var rv = RV.from + (RV.to - RV.from) * (RV.easeIn ? x * x * x : 1 - Math.pow(1 - x, 3)); rvNow = rv;
      // wound up and faded out with the stage: draw it once more, then rest
      if (RV.to === 0 && x >= 1) { if (idle) return; idle = true; } else idle = false;
      var fade = anim ? Math.min(1, (now - t0) / 350) : 1, bob = Math.sin(T * 0.8) * 1.1;
      U.uTime.value = T; U.uReveal.value = Math.max(rv, 0.001); U.uWind.value = 0.4 + 0.6 * rv; U.uBob.value = bob;
      roll.position.set(G.lx - G.rw * 0.2, G.cy + bob, 1); roll.rotation.z = Math.sin(T * 0.7) * 0.005;
      roll.scale.set(G.rw, G.h + 8 + 2 * G.fin, 1);
      rollMat.opacity = fade; shadowMat.opacity = 0.72 * fade;
      var sw = Math.min(G.cw, (rv * G.len + G.rw * 1.2 + 10) / 0.92);
      shadow.scale.set(sw, (G.h + 2 * G.fin) / 0.44, 1);
      shadow.position.set(G.lx - G.rw * 0.7 + (rv * G.len + G.rw) / 2, G.cy - 10 + bob * 0.4, -1);
      r2.render(sScene, sCam);
    }
    return {
      place: place, render: render,
      replay: function () { if (ready && !RV.set) { RV.t0 = performance.now() + 350; } },
      roll: function (to, delay, dur, easeIn) { RV.from = ready ? rvNow : to; RV.to = to; RV.t0 = performance.now() + (delay || 0); RV.dur = dur || 1; RV.easeIn = !!easeIn; RV.set = true; },
      dispose: function () {
        clearTimeout(goTimer);
        if (document.fonts && document.fonts.removeEventListener) document.fonts.removeEventListener("loadingdone", onFonts);
        [texCol, texInk, texRoll].forEach(function (t) { if (t) t.dispose(); });
        own.forEach(function (x) { x.dispose(); });
        r2.dispose(); gc.remove(); el.classList.remove("sy-gl");
      },
    };
  })();

  /* ================= water ================= */
  // Sharp mirror: reflection at 0.6 res, one tap, small distortion from fine ripples, plus glints of the two torches.
  var rt = keep(new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }));
  var waterMat = keep(new THREE.ShaderMaterial({
    uniforms: { uRefl: { value: rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uSun: { value: SUN.clone() }, uT0: { value: V3(-20, 6.2, 20) }, uT1: { value: V3(20, 6.2, 20) }, uFire: { value: 1 }, uDock: { value: new THREE.Vector4(0, 0, 0, 0) }, hzA: HZ.A, hzB: HZ.B, hzP: HZ.P, hzS: HZ.S, uDay: UDAY },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: NOISE + "\nuniform sampler2D uRefl; uniform vec2 uRes; uniform float uTime; uniform vec3 uSun; uniform vec3 uT0; uniform vec3 uT1; uniform float uFire; uniform vec4 uDock; uniform vec3 hzA; uniform vec3 hzB; uniform vec4 hzP; uniform vec3 hzS; uniform float uDay; varying vec3 vW;\n" +
      "float H(vec2 p, float t){ return sin(p.x*0.62+t*0.9+p.y*0.3)*0.5 + sin(p.y*1.05-t*0.75+p.x*0.22)*0.45 + sin(p.x*2.1-t*1.5+p.y*1.6)*0.18 + sin(p.y*2.8+t*1.25-p.x*0.7)*0.15 + (fbm3(p*1.4+vec2(t*0.25,0.))-0.5)*0.5 + (vn(p*vec2(5.,7.)+vec2(0.,t*0.7))-0.5)*0.095 + (vn(p*vec2(11.,15.)-vec2(t*0.9,0.))-0.5)*0.03; }\n" +
      "float glint(vec3 Lp, vec3 N, vec3 V){ vec3 l = Lp - vW; float d2 = dot(l,l); vec3 h = normalize(normalize(l) + V); return pow(max(dot(N,h),0.), 700.) * 160. / (8. + d2); }\n" +
      "void main(){ if (vW.x > uDock.x && vW.x < uDock.y && vW.z > uDock.z && vW.z < uDock.w) discard; vec2 p = vW.xz; float t = uTime; float e = 0.05;\n" +
      " float h0 = H(p,t); vec3 N = normalize(vec3(-(H(p+vec2(e,0.),t)-h0)/e*0.15, 1.0, -(H(p+vec2(0.,e),t)-h0)/e*0.15));\n" +
      " float dist = length(cameraPosition - vW); vec2 suv = gl_FragCoord.xy / uRes; float k = 1.0/(1.0+dist*0.03);\n" +
      " vec2 off = vec2(N.x*0.03, N.z*0.065)*k;\n" +
      " vec3 r = texture2D(uRefl, suv + off).rgb;\n" +
      " vec3 V = normalize(cameraPosition - vW); float ndv = clamp(dot(N,V), 0., 1.);\n" +
      " float fres = 0.04 + 0.96*pow(1.-ndv, 5.); fres = mix(0.35, 1.0, fres);\n" +
      " vec3 col = mix(vec3(0.008,0.01,0.016), vec3(0.03,0.075,0.085), uDay) + r*fres*mix(0.72, 0.62, uDay);\n" +
      // the moon lays a cool path on the water; by day the sun is calm and soft on it, not a glare
      " vec3 Ls = normalize(uSun - vW); vec3 Hh = normalize(Ls + V); col += mix(vec3(0.62,0.72,1.0)*1.6, vec3(1.0,0.95,0.86)*0.3, uDay)*pow(max(dot(N,Hh),0.), mix(300., 140., uDay));\n" +
      " col += vec3(1.0,0.55,0.2) * (glint(uT0, N, V) + glint(uT1, N, V)) * uFire * (1. - uDay*0.8);\n" +
      " float hzK = hzP.x*(1. + hzP.z*exp(-max(cameraPosition.y, 0.)*0.5/hzP.w)); float f = 1.0 - exp(-hzK*hzK*dist*dist);\n" +
      " col = mix(col, mix(hzA, hzB, pow(max(dot((vW - cameraPosition)/dist, hzS), 0.), 8.)), f);\n" +
      " gl_FragColor = vec4(col,1.);" + OUT + "}",
  }));
  var water = new THREE.Mesh(keep(new THREE.PlaneGeometry(3400, 3400)), waterMat); water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -500); scene.add(water);

  /* ================= ambient embers ================= */
  var EN = 200, ePos = new Float32Array(EN * 3), eSeed = new Float32Array(EN), er = rnd(5);
  for (k = 0; k < EN; k++) { ePos[k * 3] = (er() - 0.5) * 60; ePos[k * 3 + 1] = er() * 24; ePos[k * 3 + 2] = -40 + er() * 60; eSeed[k] = er(); }
  var eGeo = keep(new THREE.BufferGeometry()); eGeo.setAttribute("position", new THREE.BufferAttribute(ePos, 3)); eGeo.setAttribute("seed", new THREE.BufferAttribute(eSeed, 1));
  var eMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 300 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute float seed; uniform float uTime; uniform float uScale; varying float vA;\n" +
      "void main(){ vec3 p = position; float sp = 0.35 + seed*0.9; float y = mod(p.y + uTime*sp, 26.0);\n" +
      " p.y = y; p.x += sin(uTime*0.6 + seed*30.)*1.2 + y*0.15*sin(seed*12.); p.z += cos(uTime*0.5 + seed*20.)*0.8;\n" +
      " vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = (0.07 + seed*0.1) * uScale / -mv.z;\n" +
      " vA = (0.35 + 0.65*abs(sin(uTime*(1.5+seed*3.) + seed*40.))) * smoothstep(0.,2.,y) * (1.-smoothstep(18.,26.,y)); }",
    fragmentShader: "varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d)*vA; gl_FragColor = vec4(vec3(1.0,0.55,0.18)*a*1.8, a);" + OUT + "}",
  }));
  var embers = new THREE.Points(eGeo, eMat); embers.layers.set(2); world.add(embers);

  /* ================= the port beyond the gate (port.js) ================= */
  var T_BUILD = performance.now();
  var PORT = buildPort({ THREE: THREE, world: world, keep: keep, rnd: rnd, V3: V3, mkCanvas: mkCanvas, texOf: texOf, tex: tex, NOISE: NOISE, OUT: OUT, SUND: SUND, HZ: HZ, SKYFN: SKYFN, UDAY: UDAY, normalFrom: normalFrom, glowTex: glowTex, stoneTex: stoneTex, woodTex: woodTex, ropes: ropes });
  T_BUILD = performance.now() - T_BUILD;
  waterMat.uniforms.uDock.value.set(PORT.dock.x0, PORT.dock.x1, PORT.dock.z0, PORT.dock.z1);
  /* ================= post: bloom, light shafts, vignette, grain ================= */
  var sceneRT = keep(new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }));
  function mkRT() { return keep(new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false })); }
  var lv = [[mkRT(), mkRT()], [mkRT(), mkRT()], [mkRT(), mkRT()]], raysRT = mkRT();
  var postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  var quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), null); quad.frustumCulled = false; postScene.add(quad);
  var PV = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
  function post(frag, uniforms) { return keep(new THREE.ShaderMaterial({ uniforms: uniforms, vertexShader: PV, fragmentShader: frag, depthTest: false, depthWrite: false })); }
  var brightMat = post("uniform sampler2D tSrc; uniform vec2 uTx; uniform float uThr; varying vec2 vUv;\n" +
    "void main(){ vec3 c = (texture2D(tSrc, vUv+uTx*vec2(-1.,-1.)).rgb + texture2D(tSrc, vUv+uTx*vec2(1.,-1.)).rgb + texture2D(tSrc, vUv+uTx*vec2(-1.,1.)).rgb + texture2D(tSrc, vUv+uTx*vec2(1.,1.)).rgb)*0.25;\n" +
    " float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * (max(l-uThr,0.)/max(l,1e-4)), 1.); }",
    { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uThr: { value: 2.0 } });
  var blurMat = post("uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;\n" +
    "void main(){ vec3 s = texture2D(tSrc, vUv).rgb*0.227027;\n" +
    " s += (texture2D(tSrc, vUv+uDir*1.3846).rgb + texture2D(tSrc, vUv-uDir*1.3846).rgb)*0.316216;\n" +
    " s += (texture2D(tSrc, vUv+uDir*3.2308).rgb + texture2D(tSrc, vUv-uDir*3.2308).rgb)*0.070270; gl_FragColor = vec4(s,1.); }",
    { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  var raysMat = post("uniform sampler2D tSrc; uniform vec2 uSun; varying vec2 vUv;\n" +
    "void main(){ vec2 d = (vUv - uSun) * (0.9/56.0); vec2 uv = vUv; vec3 acc = vec3(0.); float w = 1.0;\n" +
    " for(int i=0;i<56;i++){ uv -= d; acc += texture2D(tSrc, uv).rgb * w; w *= 0.968; } gl_FragColor = vec4(acc/56.0, 1.); }",
    { tSrc: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) } });
  var compMat = post("uniform vec2 uTx; uniform float uSharp; uniform sampler2D tScene; uniform sampler2D tB0; uniform sampler2D tB1; uniform sampler2D tB2; uniform sampler2D tRays; uniform float uBloom; uniform float uRays; uniform float uTime; uniform vec2 uAsp; varying vec2 vUv;\n" +
    "float hh(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }\n" +
    "void main(){ vec3 c = texture2D(tScene, vUv).rgb;\n" +
    " vec3 nb = texture2D(tScene, vUv+vec2(uTx.x,0.)).rgb + texture2D(tScene, vUv-vec2(uTx.x,0.)).rgb + texture2D(tScene, vUv+vec2(0.,uTx.y)).rgb + texture2D(tScene, vUv-vec2(0.,uTx.y)).rgb;\n" +
    " c = max(c + clamp((c - nb*0.25)*uSharp, vec3(-0.1), vec3(0.1)), vec3(0.));\n" +
    " c += (texture2D(tB0, vUv).rgb*0.5 + texture2D(tB1, vUv).rgb*0.7 + texture2D(tB2, vUv).rgb*1.0) * uBloom;\n" +
    " c += texture2D(tRays, vUv).rgb * uRays;\n" +
    " float v = smoothstep(1.2, 0.3, length((vUv-0.5)*uAsp)); c *= mix(0.5, 1.0, v);\n" +
    " gl_FragColor = vec4(c, 1.);" + OUT + " gl_FragColor.rgb += (hh(vUv*1000.+uTime) - 0.5) * 0.016; }",
    { tScene: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tRays: { value: null }, uBloom: { value: 0.36 }, uTx: { value: new THREE.Vector2(1e-3, 1e-3) }, uSharp: { value: 0.45 }, uRays: { value: 0.55 }, uTime: { value: 0 }, uAsp: { value: new THREE.Vector2(1.3, 1) } });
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

  /* ================= camera & layout ================= */
  var size = { w: 1, h: 1 }, mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  var REFL_ROOM = 0; // extra water between the word and the features so its reflection shows; a fraction of the canvas width, since the word's size follows the width
  var camBase = V3(0, 5.5, SHIP.z + 35), look = V3(0.3, 5.9, SHIP.z), fov1 = 38, portrait = false;
  // CAM.k is 0 at the hero and 1 out in the port, on the scroll track. The walk between them climbs over the junk's
  // masts, drops through the moon gate and opens out over the harbour.
  var CAM = { k: 0, from: 0, to: 0, t0: 0, dur: 1 };
  function cbez(x1, y1, x2, y2) {
    return function (x) {
      if (x <= 0) return 0; if (x >= 1) return 1;
      for (var t = x, i = 0; i < 8; i++) {
        var u = 1 - t, ex = 3 * x1 * t * u * u + 3 * x2 * t * t * u + t * t * t - x, dx = 3 * x1 * u * u + 6 * (x2 - x1) * t * u + 3 * (1 - x2) * t * t;
        if (Math.abs(ex) < 1e-5) break; t = Math.min(1, Math.max(0, t - ex / (dx || 1e-6)));
      }
      var w = 1 - t; return 3 * y1 * t * w * w + 3 * y2 * t * t * w + t * t * t;
    };
  }
  var camEase = cbez(0.45, 0, 0.2, 1);
  function ss(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  var DBG = (function () { var q = new URLSearchParams(location.search), f = function (k) { return q.get(k) ? q.get(k).split(",").map(Number) : null; }; return { k: q.get("k") ? +q.get("k") : -1, st: q.get("st"), cp: f("cp"), cl: f("cl"), cf: q.get("cf") ? +q.get("cf") : 0, cs: q.get("cs") ? +q.get("cs") : 0, u: q.has("u") ? +q.get("u") : null }; })();
  var STILL = null;
  if (DBG.k >= 0) CAM.k = CAM.from = CAM.to = DBG.k;

  // the pages: one camera station per page of the site. A page change is a timed flight along a centripetal
  // Catmull-Rom path through the stations in page order, paced by arc length, so a jump of several pages tours
  // the port on the way and every leg keeps an even speed
  function Pose() { return { p: V3(0, 0, 0), l: V3(0, 0, 0), f: 50, s: 0, v: 0, id: "" }; }
  function copyPose(a, b) { a.p.copy(b.p); a.l.copy(b.l); a.f = b.f; a.s = b.s; a.v = b.v; a.id = b.id; return a; }
  var PT = { a: V3(0, 0, 0), b: V3(0, 0, 0), c: V3(0, 0, 0), up: V3(0, 1, 0) };
  function stPose(id) {
    var st = PORT.stations[id], q = Pose(); q.id = id;
    q.p.fromArray(st.p); q.l.fromArray(st.l); q.f = st.f; q.s = st.s; q.v = st.v || 0;
    // a tall screen keeps the wide screen's camera and turns it to what the wide screen shows in its middle (the lens
    // shift puts the subject to one side there), then opens the lens; m holds a page's own fov, lift, pull-back and c, how far to turn
    if (portrait) {
      var m = st.m || {}, tv = Math.tan(st.f * Math.PI / 360), fw = PT.a.copy(q.l).sub(q.p), len = fw.length(); fw.divideScalar(len);
      var rt = PT.b.crossVectors(fw, PT.up).normalize(), up = PT.c.crossVectors(rt, fw);
      var c = m.c != null ? m.c : 1; fw.addScaledVector(rt, -st.s * tv * 1.6 * c).addScaledVector(up, -(st.v || 0) * tv).normalize();
      if (m.k) q.p.addScaledVector(fw, -len * (m.k - 1));
      if (m.y) q.p.y += m.y;
      q.l.copy(q.p).addScaledVector(fw, len);
      q.f = m.f || Math.min(st.f + 22, 70); q.s = 0; q.v = m.v != null ? m.v : 0.2;
    }
    return q;
  }
  var PG = { ids: [], keys: [], tab: [], u: 0, from: 0, to: 0, s0: 0, s1: 0, t0: 0, dur: 1 }, NT = 24;
  var pgEase = cbez(0.55, 0, 0.22, 1), jEase = cbez(0.62, 0, 0.18, 1);
  // a jump of more than one page skips the tour: one quick pan straight across, lifted on a low arc
  var JA = Pose(), JB = Pose(), _jd = V3(0, 0, 0), _je = V3(0, 0, 0);
  function jumpPose(k, out) {
    var span = JA.p.distanceTo(JB.p), lift = Math.min(70, span * 0.16) * Math.sin(Math.PI * k);
    out.p.lerpVectors(JA.p, JB.p, k); out.p.y += lift;
    _jd.copy(JA.l).sub(JA.p).normalize(); _je.copy(JB.l).sub(JB.p).normalize();
    var kd = ss(0.08, 0.92, k); _jd.lerp(_je, kd).normalize();
    var reach = JA.l.distanceTo(JA.p) + (JB.l.distanceTo(JB.p) - JA.l.distanceTo(JA.p)) * kd;
    out.l.copy(out.p).addScaledVector(_jd, reach);
    out.f = JA.f + (JB.f - JA.f) * k + 9 * Math.sin(Math.PI * k);
    out.s = JA.s + (JB.s - JA.s) * kd; out.v = JA.v + (JB.v - JA.v) * kd; out.id = "fly";
    return out;
  }
  function buildTrack() {
    PG.ids = (o.pages && o.pages.length ? o.pages : ["s2"]).filter(function (id) { return PORT.stations[id]; });
    if (!PG.ids.length) PG.ids = ["s2"];
    PG.keys = PG.ids.map(stPose);
    // arc length along the path (a turn of the view counts too: the look point moves at 0.4 weight)
    var P = Pose(), a = V3(0, 0, 0), b = V3(0, 0, 0), acc = 0; PG.tab = [0];
    pagePose(0, P, true); a.copy(P.p); b.copy(P.l);
    for (var k = 1; k <= (PG.keys.length - 1) * NT; k++) { pagePose(k / NT, P, true); acc += P.p.distanceTo(a) + 0.4 * P.l.distanceTo(b); a.copy(P.p); b.copy(P.l); PG.tab.push(acc); }
    PG.u = Math.min(PG.u, PG.keys.length - 1);
  }
  function sAt(u) { var k = Math.min(PG.tab.length - 1, Math.max(0, u * NT)), i = Math.floor(k), f = k - i; return i >= PG.tab.length - 1 ? PG.tab[PG.tab.length - 1] : PG.tab[i] + (PG.tab[i + 1] - PG.tab[i]) * f; }
  function uAt(sv) {
    var T = PG.tab, lo = 0, hi = T.length - 1; if (hi < 1) return 0;
    if (sv <= 0) return 0; if (sv >= T[hi]) return hi / NT;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (T[m] <= sv) lo = m; else hi = m; }
    return (lo + (sv - T[lo]) / Math.max(1e-6, T[hi] - T[lo])) / NT;
  }
  var _t = [V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0)];
  // a centripetal Catmull-Rom segment between p1 and p2 (Barry and Goldman's pyramid)
  function crc(p0, p1, p2, p3, t, out) {
    var d1 = Math.max(Math.sqrt(p0.distanceTo(p1)), 1e-2), d2 = Math.max(Math.sqrt(p1.distanceTo(p2)), 1e-2), d3 = Math.max(Math.sqrt(p2.distanceTo(p3)), 1e-2);
    var t1 = d1, t2 = t1 + d2, t3 = t2 + d3, u = t1 + d2 * t;
    var A1 = _t[0].copy(p0).multiplyScalar((t1 - u) / t1).addScaledVector(p1, u / t1);
    var A2 = _t[1].copy(p1).multiplyScalar((t2 - u) / d2).addScaledVector(p2, (u - t1) / d2);
    var A3 = _t[2].copy(p2).multiplyScalar((t3 - u) / d3).addScaledVector(p3, (u - t2) / d3);
    var B1 = A1.multiplyScalar((t2 - u) / t2).addScaledVector(A2, u / t2);
    var B2 = _t[3].copy(A2).multiplyScalar((t3 - u) / (t3 - t1)).addScaledVector(A3, (u - t1) / (t3 - t1));
    return out.copy(B1).multiplyScalar((t2 - u) / d2).addScaledVector(B2, (u - t1) / d2);
  }
  var _dr = V3(0, 0, 0);
  function pagePose(u, out, raw) {
    var K = PG.keys, n = K.length;
    if (!n) return copyPose(out, stPose("s2"));
    u = Math.min(n - 1, Math.max(0, u));
    if (n === 1) copyPose(out, K[0]);
    else {
      var i = Math.min(n - 2, Math.floor(u)), t = u - i, e = t * t * (3 - 2 * t);
      var a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n - 1, i + 2)];
      crc(a.p, b.p, c.p, d.p, t, out.p); crc(a.l, b.l, c.l, d.l, t, out.l);
      out.f = b.f + (c.f - b.f) * e; out.s = b.s + (c.s - b.s) * e; out.v = b.v + (c.v - b.v) * e; out.id = t < 0.5 ? b.id : c.id;
    }
    if (!raw) {
      // at rest the camera breathes along the station's drift, a slow sway that keeps the place alive
      var r = Math.round(u), w = Math.max(0, 1 - Math.abs(u - r) * 3), st = PORT.stations[PG.ids[r]];
      if (w > 0 && st && st.d && !reduce) { _dr.fromArray(st.d).multiplyScalar(0.5 * w * Math.sin(T * 0.16 + r * 1.7)); out.p.add(_dr); out.l.add(_dr); }
    }
    return out;
  }
  // the walk in: up over the masts, down through the gate, out to the track
  // a page far out in the port is reached in the same one flight: past the gate it rises over the water on a long
  // arc and comes down on that page, so a jump from the hero to any page (or back) never stops on the way
  var FLY = [V3(0, 0, 0), V3(0, 12.5, 16), V3(0, 21.5, -6), V3(0, 15.5, -42), V3(0, 0, 0), V3(0, 0, 0)], FN = 4, _f = [V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0)], flyLen = [];
  function flyPoint(t, out) { var sg = Math.min(FN - 1, Math.floor(t * FN)), u = t * FN - sg; return crc(FLY[Math.max(0, sg - 1)], FLY[sg], FLY[sg + 1], FLY[Math.min(FN, sg + 2)], u, out); }
  function flyPose(k, end, out) {
    FLY[0].copy(camBase);
    var span = end.p.distanceTo(FLY[3]);
    if (span > 90) { FN = 5; FLY[4].lerpVectors(FLY[3], end.p, 0.5); FLY[4].y += Math.min(46, span * 0.1); FLY[5].copy(end.p); } else { FN = 4; FLY[4].copy(end.p); }
    var N = 24 * FN, acc = 0; _f[0].copy(FLY[0]); flyLen[0] = 0;
    for (var i = 1; i <= N; i++) { flyPoint(i / N, _f[1]); acc += _f[1].distanceTo(_f[0]); flyLen[i] = acc; _f[0].copy(_f[1]); }
    var target = k * acc, j = 1; while (j < N && flyLen[j] < target) j++;
    var tt = Math.min(1, (j - 1 + (target - flyLen[j - 1]) / Math.max(1e-6, flyLen[j] - flyLen[j - 1])) / N);
    flyPoint(tt, out.p); flyPoint(Math.min(1, tt + 0.025), _f[2]);
    var tan = _f[2].sub(out.p); if (tan.lengthSq() < 1e-6) tan.copy(end.l).sub(end.p); tan.normalize();
    var d0 = _f[0].copy(look).sub(camBase).normalize(), d1 = _f[1].copy(end.l).sub(end.p).normalize();
    var dir = d0.lerp(tan, ss(0, 0.3, k)).lerp(d1, ss(0.52, 1, k)).normalize();
    out.l.copy(out.p).addScaledVector(dir, 40);
    out.f = fov1 + (end.f - fov1) * ss(0.15, 1, k) + 12 * Math.pow(Math.sin(Math.PI * Math.min(1, k * 1.1)), 2);
    out.s = end.s * ss(0.55, 1, k); out.v = end.v * ss(0.55, 1, k); out.id = "fly";
    return out;
  }
  function layout() {
    var asp = size.w / size.h; portrait = asp < 1.1;
    fov1 = portrait ? 48 : 38; camera.aspect = asp; camera.fov = fov1; camera.updateProjectionMatrix();
    var t2 = Math.tan((camera.fov * Math.PI) / 360);
    var sc = SH.h / 15.6, dH = SH.h / (0.555 * 2 * t2), dW = SH.w / ((portrait ? 0.98 : 0.88) * 2 * t2 * asp), d = Math.max(dH, dW), kz = d / dH;
    camBase.set(0, (5.5 + (kz - 1) * 4.5) * sc, SHIP.z + d);
    look.set(0.3, (5.9 + (kz - 1) * 4.2) * sc, SHIP.z);
    var pitch = Math.atan2(look.y - camBase.y, d);
    // the word stands just above the element passed as o.wordAbove (the features rail), else at a fixed height; the
    // canvas is fixed to the viewport, so the element is measured from the top of the page
    var fy = portrait ? 0.83 : 0.88;
    if (o.wordAbove && o.wordAbove.getBoundingClientRect) {
      var er = o.wordAbove.getBoundingClientRect(), cr = canvas.getBoundingClientRect(), off = getComputedStyle(canvas).position === "fixed" ? window.scrollY : 0;
      if (er.height > 0 && cr.height > 0) fy = Math.min(0.92, Math.max(0.62, (er.top + off - cr.top - Math.max(10, cr.height * 0.016) - REFL_ROOM * cr.width) / cr.height));
    }
    var bottomAng = pitch + Math.atan((1 - 2 * fy) * t2);
    var dw = Math.max(8, (camBase.y - 0.02) / Math.tan(-bottomAng));
    var visW = 2 * dw * t2 * asp, ww = visW * (portrait ? 0.92 : 0.76), wh = ww / WORD.aspect;
    wordMesh.scale.set(ww, wh, 1);
    wordMesh.position.set(0, 0.01 + wh / 2 - WORD.pad * wh, camBase.z - dw); // the letters themselves stand on the water
    // lying flat: local +y of the plane points away from the camera after the -90 degree turn
    reflWord.scale.set(ww, wh * REFL_BACK, 1);
    reflWord.position.set(0, 0.012, camBase.z - dw - (wh * REFL_BACK) / 2);
    // torches flank the ship, between it and the word
    var dt = Math.min(d * 0.86, dw + 10), halfW = dt * t2 * asp;
    braziers[0].position.set(-halfW * (portrait ? 0.92 : 0.74), 0, camBase.z - dt);
    braziers[1].position.set(halfW * (portrait ? 0.92 : 0.74), 0, camBase.z - dt);
    waterMat.uniforms.uT0.value.set(braziers[0].position.x, 6.3, braziers[0].position.z);
    waterMat.uniforms.uT1.value.set(braziers[1].position.x, 6.3, braziers[1].position.z);
    buildTrack();
    if (SC) SC.place();
  }
  function resize() {
    var r = canvas.getBoundingClientRect(), w = Math.max(2, Math.round(r.width)), h = Math.max(2, Math.round(r.height));
    if (w === size.w && h === size.h) return;
    size.w = w; size.h = h;
    renderer.setSize(w, h, false);
    var v = new THREE.Vector2(); renderer.getDrawingBufferSize(v);
    sceneRT.setSize(v.x, v.y);
    rt.setSize(Math.max(2, Math.round(v.x * 0.6)), Math.max(2, Math.round(v.y * 0.6)));
    compMat.uniforms.uTx.value.set(1 / v.x, 1 / v.y);
    for (var q = 0; q < 3; q++) { var s = Math.pow(2, q + 1); lv[q][0].setSize(Math.max(2, Math.round(v.x / s)), Math.max(2, Math.round(v.y / s))); lv[q][1].setSize(Math.max(2, Math.round(v.x / s)), Math.max(2, Math.round(v.y / s))); }
    raysRT.setSize(Math.max(2, Math.round(v.x / 4)), Math.max(2, Math.round(v.y / 4)));
    waterMat.uniforms.uRes.value.copy(v);
    eMat.uniforms.uScale.value = v.y * 0.9; sparkMats.forEach(function (m) { m.uniforms.uScale.value = v.y * 0.9; }); PORT.resize(v.y);
    compMat.uniforms.uAsp.value.set(Math.max(1, w / h) * 0.85, 1);
    layout();
    if (!running) frame(performance.now());
  }
  var ro = new ResizeObserver(resize); ro.observe(canvas);
  var offQ = Q.on(function () { PR = Q.pr(); renderer.setPixelRatio(PR); size.w = 0; resize(); });
  var ro2 = new ResizeObserver(function () { layout(); if (!running) frame(performance.now()); });
  if (o.wordAbove) ro2.observe(o.wordAbove);
  function onMove(e) { mouse.tx = (e.clientX / window.innerWidth) * 2 - 1; mouse.ty = (e.clientY / window.innerHeight) * 2 - 1; }
  window.addEventListener("pointermove", onMove, { passive: true });

  var clip = [new THREE.Plane(V3(0, -1, 0), 0.02)], sunNdc = V3(0, 0, 0), _rt = V3(0, 0, 0), POSES = null;
  var TPOSE = Pose(), FPOSE = Pose(), HPOSE = Pose();
  var last = performance.now(), raf = 0, running = false, visible = true, T = 7.5;
  /* ================= day and night: every light and colour that differs ================= */
  var DNV = { back: 1, fire: 1, lamp: 1, sail: 1, spill: 1, halo: 1 }, _dc = new THREE.Color();
  var NIGHT_FOG = FOG.clone(), DAY_FOG = new THREE.Color(0.36, 0.4, 0.45);
  var HZA_N = HZA.clone(), HZB_N = HZB.clone(), HZA_D = new THREE.Color(0.4, 0.55, 0.76), HZB_D = new THREE.Color(0.86, 0.84, 0.8);
  function mixHex(c, a, b, k) { return c.setHex(a).lerp(_dc.setHex(b), k); }
  function dnApply(k) {
    UDAY.value = k;
    CEL.k = -1;   // the sun and moon are placed per frame, by celHere()
    sailUniforms.uGlowCol.value.setRGB(0.45 + 0.55 * k, 0.55 + 0.35 * k, 0.9 - 0.15 * k);
    mixHex(back.color, 0x8aa2e8, 0xfff0da, k);
    mixHex(hemi.color, 0x1c2a52, 0xa8c4f0, k); mixHex(hemi.groundColor, 0x070506, 0x5a4c3c, k);
    mixHex(cool.color, 0x56658e, 0xe6ecff, k);
    mixHex(gateHalo.material.color, 0x3a5aa8, 0xfff0d0, k);
    FOG.copy(NIGHT_FOG).lerp(DAY_FOG, k); HZA.copy(HZA_N).lerp(HZA_D, k); HZB.copy(HZB_N).lerp(HZB_D, k);
    renderer.setClearColor(_dc.copy(NIGHT_FOG).lerp(DAY_FOG, k), 1);
    DNV.back = 0.55 + 1.2 * k; DNV.fire = 1 - 0.65 * k; DNV.lamp = 1 - 0.7 * k; DNV.sail = 0.7 - 0.3 * k; DNV.halo = 0.7 - 0.45 * k;
    houseMat.emissiveIntensity = 1.6 * (1 - 0.75 * k);

    eMat.visible = k < 0.6;
    PORT.setDay(k); YARD.setDay(k);
  }
  function celHere(hk) {
    moonHere(_c3); var mw = CEL.w;
    if (Math.abs(CEL.k - DN.k) < 1e-4 && Math.abs(CEL.hk - hk) < 1e-3 && Math.abs(CEL.mw - mw) < 1e-3) return;
    CEL.k = DN.k; CEL.hk = hk; CEL.mw = mw;
    _c1.copy(HERO_MOON).lerp(_c3, hk).normalize(); _c2.copy(HERO_SUN).lerp(DAYD, hk).normalize();
    SUND.copy(_c1).lerp(_c2, DN.k).normalize(); SUNV.copy(SUND).multiplyScalar(100);
    SUN.set(0, GATE.y, GATE.z).addScaledVector(SUND, 40); sailUniforms.uGlowPos.value.copy(SUN);
    back.position.copy(SUND).multiplyScalar(60).add(V3(0, 4, 0));
    var dIn = DN.k * (1 - hk);   // daylight seen from inside the yard
    hemi.intensity = (1.1 + 0.3 * DN.k) * (1 - 0.6 * dIn); cool.intensity = (0.75 - 0.1 * DN.k) * (1 - 0.8 * dIn);
    compMat.uniforms.uBloom.value = 0.36 - 0.26 * DN.k + 0.08 * dIn; brightMat.uniforms.uThr.value = 2.0 + 2.5 * DN.k * (1 - dIn); CEL.rays = 0.55 - 0.35 * DN.k + 0.7 * dIn;
    DNV.spill = (0.32 + 0.2 * DN.k) * (1 - 0.55 * dIn); mixHex(spill.color, 0x5a78c8, dIn > 0.5 ? 0xffc890 : 0xffe8cc, DN.k);
    renderer.toneMappingExposure = 1.0 + 0.06 * DN.k - 0.06 * dIn;
  }
  function dnStep(dt) {
    DN.k += (DN.t - DN.k) * (1 - Math.exp(-dt * 2.2));
    if (Math.abs(DN.t - DN.k) < 0.002) DN.k = DN.t;
    if (DN.k !== DN.set) { DN.set = DN.k; dnApply(DN.k); }
  }

  function frame(now) {
    if (WARM.on) return;
    // rAF stamps can trail a performance.now() taken elsewhere: never let time run backwards
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = Math.max(last, now);
    if (o.motion && !reduce) T += dt;
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 2.2); mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 2.2);
    // the page flight
    var jumping = false;
    if (PG.t0) { var px = Math.min(1, Math.max(0, (now - PG.t0) / PG.dur)); if (PG.J) { jumping = px < 1; jumpPose(jEase(px), TPOSE); } else PG.u = uAt(PG.s0 + (PG.s1 - PG.s0) * pgEase(px)); if (px >= 1) { PG.t0 = 0; PG.u = PG.to; PG.J = false; } }
    if (DBG.u != null) PG.u = DBG.u;
    if (!jumping) pagePose(PG.u, TPOSE);
    if (DBG.st && PORT.stations[DBG.st]) copyPose(TPOSE, stPose(DBG.st));
    if (DBG.cp) { TPOSE.p.fromArray(DBG.cp); TPOSE.l.fromArray(DBG.cl || [0, 5, -300]); TPOSE.f = DBG.cf || 50; TPOSE.s = DBG.cs || 0; TPOSE.v = DBG.cv || 0; }
    var cx = Math.min(1, Math.max(0, (now - CAM.t0) / CAM.dur)), k = CAM.from + (CAM.to - CAM.from) * camEase(cx), mk = 1 - 0.55 * k, q;
    CAM.k = k;
    if (k <= 1e-4) { HPOSE.p.copy(camBase); HPOSE.l.copy(look); HPOSE.f = fov1; HPOSE.s = 0; HPOSE.v = 0; q = HPOSE; }
    else if (k >= 0.9999) q = TPOSE;
    else q = flyPose(k, TPOSE, FPOSE);
    camera.position.copy(q.p); camera.lookAt(q.l);
    _rt.set(1, 0, 0).applyQuaternion(camera.quaternion);
    camera.position.addScaledVector(_rt, mouse.x * 1.3 * mk); camera.position.y -= mouse.y * 0.45 * mk;
    camera.lookAt(q.l);
    camera.fov = q.f; camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -q.s; camera.projectionMatrix.elements[9] = -q.v; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    dnStep(dt);
    // haze: the boathouse fog until the camera passes the gate, then the open air of the port
    var hk = ss(-36, -64, camera.position.z);
    HZ.P.value.set((0.0095 + (0.0022 - 0.0095) * hk) * (1 - 0.55 * DN.k), hk, 1.1 * hk * (1 - 0.7 * DN.k), 14); // clear air by day
    HZ.A.value.copy(FOG).lerp(HZA, hk); HZ.B.value.copy(FOG).lerp(HZB, hk);
    celHere(hk); YARD.update(T, hk, size.h);
    sky.position.copy(camera.position);
    waterMat.uniforms.uSun.value.copy(camera.position).add(SUNV);
    back.intensity = (1.8 + 0.9 * hk) * DNV.back;
    PORT.update(T, camera, hk);
    // the word's letters
    var anyDrop = 0;
    for (var li = 0; li < NL; li++) {
      var lx = Math.min(1, Math.max(0, (now - SINK.t0[li]) / SINK.dur[li])), le = SINK.easeIn[li] ? lx * lx * lx : 1 - Math.pow(1 - lx, 3);
      SINK.drop[li] = SINK.from[li] + (SINK.to[li] - SINK.from[li]) * le; anyDrop = Math.max(anyDrop, SINK.drop[li]);
    }
    wordMat.uniforms.uAnim.value = anyDrop > 1e-4 ? 1 : 0; wordMesh.visible = reflWord.visible = anyDrop < 0.999 && !STILL;
    var shipSeen = camera.position.z > -70;
    hull.position.y = Math.sin(T * 0.8) * 0.1;
    hull.rotation.x = Math.sin(T * 0.62) * 0.02;
    hull.rotation.z = Math.sin(T * 0.5 + 1.0) * 0.007;
    for (var s = 0; s < (shipSeen ? sails.length : 0); s++) {
      var S = sails[s], pa = S.geo.attributes.position, m = S.meta;
      for (var q = 0; q < pa.count; q++) {
        var uu = m[q * 2], vv = m[q * 2 + 1], pt = S.SP(uu, vv, 1 + 0.12 * Math.sin(T * 1.25 + uu * 4.0 + S.seed));
        pa.setXYZ(q, pt[0], pt[1], pt[2]);
      }
      pa.needsUpdate = true; S.geo.computeVertexNormals();
    }
    for (var si = 0; si < (shipSeen ? streamers.length : 0); si++) {
      var St = streamers[si], sp2 = St.geo.attributes.position, sb = St.base;
      for (var q2 = 0; q2 < sp2.count; q2++) { var bx = sb[q2 * 3], ff = bx / St.len; sp2.setZ(q2, Math.sin(bx * 1.5 - T * 5.5 + St.ph) * 0.3 * ff); sp2.setY(q2, sb[q2 * 3 + 1] - bx * 0.04 + Math.sin(bx * 2.1 - T * 4.6 + St.ph) * 0.08 * ff); }
      sp2.needsUpdate = true; St.geo.computeVertexNormals();
    }
    for (var fI = 0; fI < flameMats.length; fI++) flameMats[fI].uniforms.uTime.value = T;
    for (fI = 0; fI < flames.length; fI++) {
      var wp = flames[fI].parent.position;
      flames[fI].rotation.y = Math.atan2(camera.position.x - wp.x, camera.position.z - wp.z);
    }
    for (fI = 0; fI < fireLights.length; fI++) fireLights[fI].intensity = 170 * DNV.fire * (0.8 + 0.2 * Math.sin(T * 11 + fI * 3) * Math.sin(T * 7.3 + fI));
    sparkMats.forEach(function (sm) { sm.uniforms.uTime.value = T; });
    var fl = 0.9 + 0.1 * Math.sin(T * 9.1) * Math.sin(T * 5.3);
    stern.intensity = 30 * fl * DNV.fire; waterMat.uniforms.uFire.value = 0.85 + 0.15 * Math.sin(T * 11.0) * Math.sin(T * 6.7); lanternMat.emissiveIntensity = 2.6 * DNV.lamp * (0.9 + 0.1 * fl);
    skyMat.uniforms.uTime.value = T; waterMat.uniforms.uTime.value = T; eMat.uniforms.uTime.value = T; compMat.uniforms.uTime.value = T % 10;
    reflMat.uniforms.uTime.value = T;
    var gl = o.glow; skyMat.uniforms.uGlow.value = gl; sailUniforms.uGlow.value = gl * DNV.sail; spill.intensity = 900 * gl * DNV.spill; gateHalo.material.opacity = 0.38 * gl * DNV.halo;

    // 1. mirrored world into the reflection target
    world.scale.y = -1; world.updateMatrixWorld(true); skyMat.uniforms.uFlip.value = -1;
    HZ.C.value = 0.02; water.visible = false; // the haze shader drops what is above the mirror line, so no clipped twin shaders
    camera.layers.disable(2); renderer.setRenderTarget(rt); renderer.render(scene, camera); camera.layers.enable(2);
    world.scale.y = 1; world.updateMatrixWorld(true); skyMat.uniforms.uFlip.value = 1;
    HZ.C.value = 1e9; water.visible = true;
    // 2. the scene in HDR
    renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
    // 3. bloom chain
    brightMat.uniforms.tSrc.value = sceneRT.texture; brightMat.uniforms.uTx.value.set(0.5 / size.w, 0.5 / size.h);
    pass(brightMat, lv[0][0]);
    for (var lvl = 0; lvl < 3; lvl++) {
      var A = lv[lvl][0], Bt = lv[lvl][1];
      if (lvl > 0) { blurMat.uniforms.tSrc.value = lv[lvl - 1][0].texture; blurMat.uniforms.uDir.value.set(1 / A.width, 0); pass(blurMat, Bt); }
      else { blurMat.uniforms.tSrc.value = A.texture; blurMat.uniforms.uDir.value.set(1 / A.width, 0); pass(blurMat, Bt); }
      blurMat.uniforms.tSrc.value = Bt.texture; blurMat.uniforms.uDir.value.set(0, 1 / A.height); pass(blurMat, A);
    }
    // 4. light shafts from the sun through the gaps in the sails
    sunNdc.copy(camera.position).addScaledVector(SUND, 1000).project(camera);
    _rt.set(0, 0, -1).applyQuaternion(camera.quaternion);
    var sunVis = ss(0.05, 0.45, _rt.dot(SUND)) * (1 - ss(1.05, 1.7, Math.max(Math.abs(sunNdc.x), Math.abs(sunNdc.y))));
    raysMat.uniforms.tSrc.value = lv[1][0].texture; raysMat.uniforms.uSun.value.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5);
    pass(raysMat, raysRT);
    // 5. composite to the screen, then the word on top
    compMat.uniforms.tScene.value = sceneRT.texture; compMat.uniforms.tB0.value = lv[0][0].texture; compMat.uniforms.tB1.value = lv[1][0].texture; compMat.uniforms.tB2.value = lv[2][0].texture; compMat.uniforms.tRays.value = raysRT.texture;
    compMat.uniforms.uRays.value = (CEL.rays == null ? 0.55 : CEL.rays) * gl * sunVis;
    pass(compMat, null);
    renderer.autoClear = false; renderer.render(wordScene, camera); renderer.autoClear = true;
    if (SC && !STILL) SC.render(now);
  }
  var disposed = false;
  function loop(now) { raf = requestAnimationFrame(loop); if (Q.skip(now)) return; frame(now); Q.tick(now); }
  function start() { if (running || reduce) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  var io = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible && !document.hidden) start(); else stop(); });
  io.observe(canvas);
  function onVis() { if (document.hidden) stop(); else if (visible) start(); }
  document.addEventListener("visibilitychange", onVis);

  scene.traverse(function (x) { if (x.material) [].concat(x.material).forEach(hazeMat); });
  drawWord();
  var fontTries = 0, fontTimer = 0;
  function waitFont() {
    if (!document.fonts) return;
    if (document.fonts.check('400 100px "The Inquisition"') && document.fonts.status === "loaded") { drawWord(); if (!running) frame(performance.now()); return; }
    document.fonts.load('400 100px "The Inquisition"').catch(function () {});
    if (++fontTries < 40) fontTimer = setTimeout(waitFont, 150);
  }
  waitFont();
  WARM.on = true;
  resize();
  warmUp().then(function () {
    if (disposed) return;
    WARM.on = false; frame(performance.now()); start();
    if (SC && SC.replay) SC.replay();
    if (o.onReady) o.onReady();
  });
  // While the page is idle, build the shaders of everything not drawn yet (the rest of the port, and every part's mirrored,
  // clipped twin), one at a time and never during a page flight, so a flight never stops to build them. A last pass then draws
  // each part once into a 1x1 target, on a layer nothing else uses, so its buffers and textures are already on the GPU when a
  // flight first brings it into view.
  (function prewarm() {
    var objs = [], k = 0, phase = 0, none = new THREE.Scene(), have = new Set(renderer.info.programs), upRT = null, upCam = null;
    scene.traverse(function (x) { if (x.material) objs.push(x); });
    var idle = window.requestIdleCallback ? function (f) { return window.requestIdleCallback(f, { timeout: 400 }); } : function (f) { return setTimeout(f, 50); };
    function one() {
      var x = objs[k++], prev = renderer.getRenderTarget(), built = false, mirrored = false;
      try {
        if (mirrored) { renderer.setRenderTarget(rt); renderer.clippingPlanes = clip; renderer.render(none, camera); } else renderer.setRenderTarget(sceneRT);
        renderer.compile(x, camera, scene);
      } finally { if (mirrored) { renderer.clippingPlanes = []; renderer.render(none, camera); } renderer.setRenderTarget(prev); }
      renderer.info.programs.forEach(function (p) { if (!have.has(p)) { have.add(p); built = true; try { p.getUniforms(); p.getAttributes(); } catch (e) {} } });
      return built;
    }
    function upload() {
      var x = objs[k++];
      if (!(x.isMesh || x.isPoints || x.isLine) || !x.visible) return;
      var prev = renderer.getRenderTarget(), fc = x.frustumCulled, mask = x.layers.mask;
      x.frustumCulled = false; x.layers.enable(31);
      try { renderer.setRenderTarget(upRT); renderer.render(scene, upCam); } finally { x.layers.mask = mask; x.frustumCulled = fc; renderer.setRenderTarget(prev); }
    }
    function step() {
      if (disposed) return;
      if (PG.t0 || !running) { idle(step); return; }
      var t0 = performance.now();
      while (performance.now() - t0 < 6) {
        if (k >= objs.length) {
          if (phase === 2) { upRT.dispose();  return; }
          phase++; k = 0;
          if (phase === 2) { upRT = new THREE.WebGLRenderTarget(1, 1); upCam = new THREE.PerspectiveCamera(); upCam.layers.set(31); scene.traverse(function (o) { if (o.isLight) o.layers.enable(31); });  }
        }
        if (phase === 2) upload(); else if (one()) break; // one new shader per idle slice
      }
      idle(step);
    }
    setTimeout(function () { idle(step); }, 1500);
  })();
  

  function kick() { if (!running) frame(performance.now()); }
  return {
    /** camera to 0 (hero) or 1 (section 2), after delay ms, over dur ms */
    cam: function (to, delay, dur) {
      CAM.from = CAM.k; CAM.to = to; CAM.t0 = performance.now() + (delay || 0); CAM.dur = reduce ? 1e-3 : dur || 1700;
      if (reduce) { CAM.t0 = 0; } kick();
    },
    /** letters to 1 (under the water) or 0 (standing); delays[i] per letter in ms, ease in when sinking */
    sink: function (to, delays, dur, easeIn) {
      var now = performance.now();
      for (var i = 0; i < NL; i++) {
        SINK.from[i] = SINK.drop[i]; SINK.to[i] = to; SINK.easeIn[i] = easeIn ? 1 : 0;
        SINK.t0[i] = reduce ? 0 : now + (delays ? delays[i] || 0 : 0); SINK.dur[i] = reduce ? 1e-3 : dur || 450;
      }
      kick();
    },
    /** the handscroll: 0 rolls it into its roller, 1 unrolls it */
    roll: function (to, delay, dur, easeIn) { if (SC) SC.roll(to, delay, dur, easeIn); kick(); },
    track: function () { buildTrack(); kick(); },
    /** fly to page i (an index into o.pages); returns the flight's length in ms (0 when instant) */
    page: function (i, opts) {
      var n = PG.keys.length; if (!n) return 0;
      i = Math.max(0, Math.min(n - 1, i)); opts = opts || {};
      var s0 = sAt(PG.u), s1 = sAt(i), dist = Math.abs(s1 - s0);
      var dur = reduce || opts.instant || dist < 1e-3 ? 0 : Math.min(3400, 1050 + dist * 2.3 + Math.max(0, Math.abs(i - PG.u) - 1) * 120);
      if (!dur) { PG.u = i; PG.t0 = 0; PG.J = false; kick(); return 0; }
      PG.J = Math.abs(i - PG.u) > 1.5;
      if (PG.J) { copyPose(JA, PG.t0 ? TPOSE : pagePose(PG.u, Pose())); pagePose(i, JB, true); dur = Math.min(1750, 1100 + JA.p.distanceTo(JB.p) * 0.9); }
      PG.from = PG.u; PG.to = i; PG.s0 = s0; PG.s1 = s1; PG.t0 = performance.now(); PG.dur = dur; kick(); return dur;
    },
    /** how long the walk between the hero and the current page should take: base ms for the yard, longer the further out the page lies */
    flight: function (base) { var e = pagePose(PG.u, Pose(), true); return Math.round((base || 2100) + Math.min(1100, Math.max(0, e.p.distanceTo(FLY[3]) - 40) * 1.9)); },
    /** where the camera is, as a page index (fractional mid-flight) */
    pageAt: function () { return PG.u; },
    set: function (next) { Object.assign(o, next || {}); sailMat.color.setHex(SAILS[o.sails] || SAILS.rust); if (!running) frame(performance.now()); },
    dispose: function () {
      offQ(); dnObs.disconnect();
      disposed = true; stop(); clearTimeout(fontTimer); ro.disconnect(); ro2.disconnect(); io.disconnect();
      if (SC) SC.dispose();
      window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", onVis);
      bin.forEach(function (x) { if (x && x.dispose) x.dispose(); });
      renderer.dispose();
    },
  };
}
