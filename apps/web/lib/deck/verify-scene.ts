// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
import * as THREE from "three";
import { syQuality } from "./quality";

/* Shipyard Verify: the harbour light. A lighthouse on the rocks at the harbour mouth, at night. Three lamps stand on its
   gallery, one for each signer: each is lit while its signer reads ME Hub, burns gold when it agrees and goes cold when it
   refuses. When two agree and the proof is recorded, the great lamp comes up and its beam sweeps the harbour, and a junk
   comes in through the mouth by its light. The keeper's window lights when your ME ID is found.
   Same engine as Doctor's room and the registry (warm-up compile, intro, bloom, vignette, grain). three.js r158 (UMD). */
export function mountLighthouse(THREE, canvas, opts) {
  var o = Object.assign({}, opts || {});
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: "high-performance" });
  // how much this device draws: the tier picks the pixel ratio, and the frames can lower it (quality.js)
  var Q = syQuality(renderer), PR = Q.pr();
  renderer.setPixelRatio(PR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x03050a, 1);

  var PI = Math.PI, V3 = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var bin = [];
  function keep(x) { bin.push(x); return x; }
  var scene = new THREE.Scene();
  var FOG = new THREE.Color(0x0a121c);
  var camera = new THREE.PerspectiveCamera(40, 1, 0.3, 1400);
  var OUT = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function mkCanvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function std(p) { return keep(new THREE.MeshStandardMaterial(p)); }
  function geo(g) { return keep(g); }
  function mesh(g, m, x, y, z, parent) { var e = new THREE.Mesh(g, m); e.position.set(x || 0, y || 0, z || 0); (parent || scene).add(e); return e; }
  function cyl(rt, rb, h, seg, m, x, y, z, parent, open) { return mesh(geo(new THREE.CylinderGeometry(rt, rb, h, seg || 24, 1, !!open)), m, x, y, z, parent); }
  function lathe(pts, seg, m, x, y, z, parent) { return mesh(geo(new THREE.LatheGeometry(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), seg || 48)), m, x, y, z, parent); }
  function hot(hex, k) { return keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), fog: false })); }

  // the moon, low over the open sea to the left, behind the light. By day (the light theme, html[data-theme=light]) the sun
  // stands high to the right, in front of the tower, so the light is lit and the sky is clear blue; MOON always points at
  // whichever of the two is up, so the sky, the sea and the light follow it as the scene fades between them.
  var MOON_N = V3(-0.62, 0.2, -0.76).normalize(), SUN_D = V3(0.55, 0.62, 0.56).normalize();
  function themeDay() { return document.documentElement.dataset.theme === "light" ? 1 : 0; }
  var DN = { k: themeDay(), t: themeDay(), set: -1 }, UDAY = { value: DN.k };
  var MOON = MOON_N.clone().lerp(SUN_D, DN.k).normalize();
  var dnObs = new MutationObserver(function () { DN.t = themeDay(); if (typeof kick === "function") kick(); });
  dnObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  /* ================= the sky: night blue, a warm haze over the far town, stars, thin cloud, the moon ================= */
  var SKYF = "uniform float uDay;\n" + "float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }\n" +
    "float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }\n" +
    "float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x), f.y); }\n" +
    "float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a*n2(p); p *= 2.03; a *= .5; } return s; }\n" +
    "vec3 skyBase(vec3 d, vec3 moon){ float y = d.y;\n" +
    " vec3 c = mix(vec3(.034,.060,.092), vec3(.004,.008,.020), smoothstep(0., .6, y));\n" +
    " c += vec3(.13,.07,.035) * exp(-max(y,0.)*16.) * (.35 + .65*smoothstep(-.2, .8, d.x));\n" +
    " float md = max(dot(d, moon), 0.); c += vec3(.55,.62,.75) * (pow(md, 60.)*.25 + pow(md, 8.)*.05);\n" +
    // day: clear blue overhead, pale at the horizon, warmer toward the sun
    " vec3 dy = mix(vec3(.58,.72,.86), vec3(.09,.25,.58), pow(smoothstep(0., .6, y), .7)) + vec3(.42,.34,.2)*pow(md, 6.)*.5 + vec3(.3,.26,.18)*exp(-max(y,0.)*14.)*.25;\n" +
    " return mix(c, dy, uDay); }\n";
  var skyMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMoon: { value: MOON }, uDay: UDAY },
    vertexShader: "varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position + cameraPosition, 1.); gl_Position = p.xyww; }",
    fragmentShader: "uniform float uTime; uniform vec3 uMoon; varying vec3 vDir;\n" + SKYF +
      "void main(){ vec3 d = normalize(vDir); vec3 c = skyBase(d, uMoon); float y = d.y;\n" +
      " vec3 q = d*260.; vec3 ce = floor(q); float h = h31(ce); vec3 sp = ce + .5 + (vec3(h31(ce+1.7), h31(ce+5.3), h31(ce+9.1)) - .5)*.6;\n" +
      " float st = step(.985, h) * smoothstep(.45, .0, length(q - sp)) * smoothstep(.02, .3, y);\n" +
      " st *= .55 + .45*sin(uTime*(1.5 + h*4.) + h*60.); c += vec3(.8,.85,1.) * st * (h - .985) * 140. * (1. - uDay);\n" +
      " vec2 cp = d.xz/(y + .14); float cl = smoothstep(.5, .82, fbm(cp*vec2(.55,1.6) + vec2(uTime*.006, 0.))) * smoothstep(.02, .22, y) * smoothstep(.75, .3, y);\n" +
      " float md = max(dot(d, uMoon), 0.);\n" +
      " c = mix(c, mix(vec3(.018,.026,.04) + vec3(.35,.4,.5)*pow(md, 10.), vec3(.95,.96,.98)*(.8 + .25*fbm(cp*3.)), uDay), cl*mix(.75, .8, uDay));\n" +
      " float disc = smoothstep(.99955, .99975, md); vec2 mp = (d - uMoon*md).xy*900.; float mare = .82 + .18*n2(mp*.9 + 3.);\n" +
      " c = mix(c, mix(vec3(2.6,2.5,2.25)*mare, vec3(3.2,3.0,2.7), uDay), disc); c += mix(vec3(.6,.66,.8)*.9, vec3(1.,.92,.75)*.6, uDay) * pow(md, mix(1400., 300., uDay));\n" +
      " gl_FragColor = vec4(c, 1.); }",
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  }));
  var sky = new THREE.Mesh(geo(new THREE.SphereGeometry(10, 48, 24)), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  /* ================= the far shore: two ridges, the town's lights along the water ================= */
  function ridge(z, w, h, base, seed, col, haze, dcol) {
    var m = keep(new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(col) }, uColD: { value: new THREE.Color(dcol) }, uFog: { value: FOG }, uHaze: { value: haze }, uSeed: { value: seed }, uDay: UDAY },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "uniform vec3 uCol; uniform vec3 uColD; uniform vec3 uFog; uniform float uHaze; uniform float uSeed; varying vec2 vUv;\n" + SKYF +
        "void main(){ float x = vUv.x*7. + uSeed; float hgt = .18 + .5*fbm(vec2(x, uSeed)) + .22*pow(abs(sin(x*.8 + uSeed)), 3.);\n" +
        " hgt *= smoothstep(0., .1, vUv.x) * smoothstep(1., .9, vUv.x) * .8 + .2;\n" +
        " if (vUv.y > hgt) discard; vec3 c = mix(mix(uCol, uColD*(.85 + .3*fbm(vUv*vec2(40., 8.))), uDay), uFog, uHaze * (1. - vUv.y/hgt*.3)); gl_FragColor = vec4(c, 1.); }",
      fog: false,
    }));
    var p = new THREE.Mesh(geo(new THREE.PlaneGeometry(w, h)), m); p.position.set(0, base + h / 2, z); scene.add(p); return p;
  }
  ridge(-620, 1700, 110, -2, 3.1, 0x0d1826, 0.55, 0x6f8494);
  ridge(-430, 1300, 70, -2, 8.7, 0x060a10, 0.2, 0x3e5246);
  var townN = 90, tpos = new Float32Array(townN * 3), tcol = new Float32Array(townN * 3), tr = rnd(17);
  for (var ti = 0; ti < townN; ti++) {
    var tx = -380 + tr() * 820; tpos[ti * 3] = tx; tpos[ti * 3 + 1] = 0.8 + tr() * tr() * 9; tpos[ti * 3 + 2] = -425 + tr() * 6;
    var warm = tr(); tcol[ti * 3] = 1.0; tcol[ti * 3 + 1] = 0.55 + warm * 0.3; tcol[ti * 3 + 2] = 0.22 + warm * 0.2;
  }
  var tg = geo(new THREE.BufferGeometry()); tg.setAttribute("position", new THREE.BufferAttribute(tpos, 3)); tg.setAttribute("color", new THREE.BufferAttribute(tcol, 3));
  var townMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uDay: UDAY },
    vertexShader: "attribute vec3 color; uniform float uTime; uniform float uPx; uniform float uDay; varying vec3 vC; void main(){ vC = color * (.75 + .25*sin(uTime*1.3 + position.x*.7)) * (1. - uDay*.85); vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uPx * 3.2; }",
    fragmentShader: "varying vec3 vC; void main(){ float a = smoothstep(.5, .0, length(gl_PointCoord-.5)); gl_FragColor = vec4(vC*2.2*a, a); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  var town = new THREE.Points(tg, townMat); town.frustumCulled = false; scene.add(town);

  /* ================= the rocks, the keeper's house, the tower ================= */
  function vh(x, y, z) { var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
  function vn3(x, y, z) {
    var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    function L(a, b, t) { return a + (b - a) * t; }
    return L(L(L(vh(ix, iy, iz), vh(ix + 1, iy, iz), fx), L(vh(ix, iy + 1, iz), vh(ix + 1, iy + 1, iz), fx), fy), L(L(vh(ix, iy, iz + 1), vh(ix + 1, iy, iz + 1), fx), L(vh(ix, iy + 1, iz + 1), vh(ix + 1, iy + 1, iz + 1), fx), fy), fz);
  }
  function fbm3j(x, y, z, o) { var s = 0, a = 0.5, t = 0; for (var i = 0; i < (o || 5); i++) { s += a * vn3(x, y, z); t += a; x *= 2.07; y *= 2.07; z *= 2.07; a *= 0.5; } return s / t; }
  // a tangent-space normal map from the red channel of a height canvas, tiling
  function normalFrom(hc, k) {
    var w = hc.width, h = hc.height, src = hc.getContext("2d").getImageData(0, 0, w, h).data, out = mkCanvas(w, h), g = out.getContext("2d"), im = g.createImageData(w, h), d = im.data;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var l = src[(y * w + (x + w - 1) % w) * 4], r = src[(y * w + (x + 1) % w) * 4], u = src[(((y + h - 1) % h) * w + x) * 4], dn = src[(((y + 1) % h) * w + x) * 4];
      var nx = (l - r) * k / 255, ny = (dn - u) * k / 255, nz = 1, il = 1 / Math.sqrt(nx * nx + ny * ny + 1), o = (y * w + x) * 4;
      d[o] = (nx * il * 0.5 + 0.5) * 255; d[o + 1] = (ny * il * 0.5 + 0.5) * 255; d[o + 2] = (nz * il * 0.5 + 0.5) * 255; d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); var t = keep(new THREE.CanvasTexture(out)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  }
  // shared normals for a non-indexed mesh: faces meeting at a point share its averaged normal
  function smoothNormals(g) {
    var p = g.attributes.position, n = p.count, acc = {}, key = [], a = V3(0, 0, 0), b = V3(0, 0, 0), c = V3(0, 0, 0), fn = V3(0, 0, 0);
    for (var i = 0; i < n; i++) key[i] = Math.round(p.getX(i) * 1e4) + "," + Math.round(p.getY(i) * 1e4) + "," + Math.round(p.getZ(i) * 1e4);
    for (i = 0; i < n; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); fn.subVectors(c, b).cross(a.clone().sub(b));
      for (var j = 0; j < 3; j++) { var q = acc[key[i + j]] || (acc[key[i + j]] = V3(0, 0, 0)); q.add(fn); }
    }
    var na = new Float32Array(n * 3); for (i = 0; i < n; i++) { var s2 = acc[key[i]].clone().normalize(); na[i * 3] = s2.x; na[i * 3 + 1] = s2.y; na[i * 3 + 2] = s2.z; }
    g.setAttribute("normal", new THREE.BufferAttribute(na, 3));
  }
  // granite by world position: grey-brown stone, lichen on the tops, a wet dark band and weed at the waterline, salt streaks,
  // and a bump from the same noise so every face breaks the light
  var ROCKN = "float rh(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }\n" +
    "float rn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(rh(i),rh(i+vec3(1,0,0)),f.x),mix(rh(i+vec3(0,1,0)),rh(i+vec3(1,1,0)),f.x),f.y),mix(mix(rh(i+vec3(0,0,1)),rh(i+vec3(1,0,1)),f.x),mix(rh(i+vec3(0,1,1)),rh(i+vec3(1,1,1)),f.x),f.y),f.z); }\n" +
    "float rf(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a*rn(p); p *= 2.07; a *= .5; } return s; }\n";
  function rockify(m, wet) {
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uDay = UDAY;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWP = (modelMatrix*vec4(transformed,1.)).xyz; vWN = normalize(mat3(modelMatrix)*objectNormal);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uDay;\n" + ROCKN)
        .replace("#include <map_fragment>", "#include <map_fragment>\n" +
          " float g1 = rf(vWP*1.3), g2 = rn(vWP*3.5), g3 = rf(vWP*0.35 + 7.);\n" +
          " vec3 rc = mix(vec3(.18,.165,.15), vec3(.38,.35,.31), g1) * (.88 + .18*g2);\n" +
          " rc = mix(rc, vec3(.44,.42,.39), smoothstep(.6,.8,g3)*.5);\n" +
          " float up = smoothstep(.45,.9,vWN.y); rc = mix(rc, vec3(.55,.46,.2), up*smoothstep(.55,.75,rf(vWP*2.1+3.))*.7);\n" +
          " rc = mix(rc, vec3(.85,.84,.8), smoothstep(.78,.9,rn(vec3(vWP.x*3., vWP.y*.4, vWP.z*3.)))*(1.-up)*.35);\n" +
          " float wl = smoothstep(1.3, .2, vWP.y + (g1-.5)*.6); rc = mix(rc, vec3(.06,.055,.05), wl*.8); rc = mix(rc, vec3(.09,.12,.06), smoothstep(.6,.1,vWP.y)*smoothstep(.45,.6,g2)*.8);\n" +
          (wet ? " rc *= .7;\n" : "") +
          " diffuseColor.rgb = rc;")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(.92, .55, smoothstep(1.3,.2,vWP.y));")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" +
          " { float hb = rf(vWP*1.8)*.9 + rn(vWP*5.)*.08; vec3 sp = -vViewPosition; vec3 sx = dFdx(sp), sy = dFdy(sp); float hx = dFdx(hb), hy = dFdy(hb);\n" +
          "   vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det)*(hx*r1 + hy*r2)*0.9; normal = normalize(abs(det)*normal - gr); }");
    };
    return m;
  }
  var rockMat = rockify(std({ color: 0xffffff, roughness: 0.92, metalness: 0.0 }), false);
  var wetMat = rockify(std({ color: 0xffffff, roughness: 0.5, metalness: 0.05 }), true);
  var rr = rnd(9);
  function rock(x, y, z, r, sx, sy, sz, m) {
    // a boulder: an icosphere pushed out by layered noise, with flat fractured planes cut into it here and there
    var g = new THREE.IcosahedronGeometry(r, 4), p = g.attributes.position, v = V3(0, 0, 0), sd = x * 1.7 + z * 2.3;
    var cuts = [0, 1, 2].map(function (k) { return V3(vh(sd, k, 1) - 0.5, vh(sd, k, 2) * 0.6, vh(sd, k, 3) - 0.5).normalize(); });
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); var n = v.clone().normalize();
      var k = 0.72 + 0.5 * fbm3j(n.x * 1.6 + sd, n.y * 1.6, n.z * 1.6 - sd, 3) + 0.14 * fbm3j(n.x * 6 + sd, n.y * 6, n.z * 6, 3);
      cuts.forEach(function (c, ci) { var d = n.dot(c), pd = 0.78 + 0.1 * ci; if (d > 0.25) k = Math.min(k, pd / d); });
      v.multiplyScalar(k * r / r); p.setXYZ(i, v.x, v.y, v.z);
    }
    smoothNormals(g); geo(g);
    var e = mesh(g, m || rockMat, x, y, z); e.scale.set(sx, sy, sz); e.rotation.set(rr() * 3, rr() * 3, rr() * 3); return e;
  }
  [[0, -0.6, 0, 6.2, 1, 0.55, 1], [4.6, -0.4, 3.2, 3.2, 1, 0.8, 1], [-5.2, -0.5, 2.4, 3.6, 1.2, 0.7, 1], [6.8, -0.8, -2.4, 3.8, 1, 0.6, 1.2], [-6.2, -0.7, -3.6, 4.2, 1.1, 0.6, 1],
    [2.4, -0.8, 6.6, 2.2, 1, 0.6, 1], [-2.6, -0.9, 6.8, 2.0, 1.2, 0.5, 1], [9.6, -0.9, 2.2, 2.0, 1, 0.6, 1], [-9.4, -1.0, 0.6, 2.4, 1, 0.5, 1], [11.5, -1.2, -1.2, 1.6, 1, 0.6, 1],
    [-11.8, -1.1, -2.8, 1.8, 1, 0.6, 1.2], [0.5, -0.9, -6.6, 3.4, 1.3, 0.6, 1]].forEach(function (a, i) { rock(a[0], a[1], a[2], a[3], a[4], a[5], a[6], i > 5 && i % 2 ? wetMat : rockMat); });

  // plaster and stone, painted: a cream tower with two lacquer bands, stains running down from the gallery
  var towerH = mkCanvas(512, 1024);
  function towerCanvas() {
    var W = 512, H = 1024, c = mkCanvas(W, H), g = c.getContext("2d"), r = rnd(5), hg = towerH.getContext("2d");
    g.fillStyle = "#cfc4b2"; g.fillRect(0, 0, W, H); hg.fillStyle = "#909090"; hg.fillRect(0, 0, W, H);
    // dressed stone courses under the whitewash: each block a little different, the joints pointed in lime
    for (var cy = 0, row = 0; cy < H; cy += 22, row++) for (var cx = -(row % 2) * 32; cx < W; cx += 64) {
      var t = 0.93 + r() * 0.1; g.fillStyle = "rgb(" + (207 * t | 0) + "," + (196 * t | 0) + "," + (178 * t | 0) + ")"; g.fillRect(cx + 1, cy + 1, 62, 20);
      g.fillStyle = "rgba(90,78,62,.35)"; g.fillRect(cx, cy, 64, 1.5); g.fillRect(cx, cy, 1.5, 22);
      hg.fillStyle = "#c8c8c8"; hg.fillRect(cx + 2, cy + 2, 60, 18); hg.fillStyle = "#505050"; hg.fillRect(cx, cy, 64, 1.5); hg.fillRect(cx, cy, 1.5, 22);
      if (r() < 0.1) { g.fillStyle = "rgba(120,100,80,.18)"; g.fillRect(cx + 4 + r() * 30, cy + 4, 8 + r() * 20, 10); }
    }
    for (var i = 0; i < 1400; i++) { g.fillStyle = "rgba(" + (r() < 0.5 ? "60,50,40," : "255,250,240,") + (0.03 + r() * 0.05) + ")"; g.fillRect(r() * W, r() * H, 2 + r() * 10, 1 + r() * 4); }
    for (i = 0; i < 40; i++) { var x = r() * W, w = 2 + r() * 8, gr = g.createLinearGradient(0, 0, 0, H * (0.2 + r() * 0.5)); gr.addColorStop(0, "rgba(50,40,30,.22)"); gr.addColorStop(1, "rgba(50,40,30,0)"); g.fillStyle = gr; g.fillRect(x, 0, w, H); }
    // lathe v runs bottom (1) to top (0) in canvas terms
    [[0.62, 0.075], [0.3, 0.075]].forEach(function (b) { g.fillStyle = "#8a2414"; g.fillRect(0, b[0] * H, W, b[1] * H); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, (b[0] + b[1]) * H - 4, W, 4); g.fillStyle = "rgba(240,190,120,.35)"; g.fillRect(0, b[0] * H, W, 2); });
    g.fillStyle = "#3a3026"; g.fillRect(0, H * 0.965, W, H * 0.035);
    // the windows: a stone surround, deep glass, glazing bars (the glow map lights the same openings at night)
    [[0.02, 0.8], [0.97, 0.52], [0.03, 0.2]].forEach(function (w) { [w[0] * W, w[0] * W - W, w[0] * W + W].forEach(function (x) {
      var y = w[1] * H;
      g.fillStyle = "#a2957f"; g.fillRect(x - 14, y - 26, 28, 44); g.beginPath(); g.arc(x, y - 26, 14, PI, 0); g.fill();
      g.fillStyle = "#1b2024"; g.fillRect(x - 9, y - 24, 18, 36); g.beginPath(); g.arc(x, y - 24, 9, PI, 0); g.fill();
      g.fillStyle = "rgba(150,180,200,.25)"; g.fillRect(x - 9, y - 24, 8, 36);
      g.fillStyle = "#3a3026"; g.fillRect(x - 1, y - 32, 2, 44); g.fillRect(x - 9, y - 8, 18, 2);
      g.fillStyle = "#8a7e6a"; g.fillRect(x - 16, y + 12, 32, 5);
      hg.fillStyle = "#e0e0e0"; hg.fillRect(x - 14, y - 26, 28, 44); hg.fillStyle = "#202020"; hg.fillRect(x - 9, y - 24, 18, 36);
    }); });
    return c;
  }
  function towerGlow() {
    var W = 512, H = 1024, c = mkCanvas(W, H), g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    // small arched windows facing the harbour, u = 0 faces the camera (and wraps)
    [[0.02, 0.8], [0.97, 0.52], [0.03, 0.2]].forEach(function (w) { [w[0] * W, w[0] * W - W, w[0] * W + W].forEach(function (x) { g.fillStyle = "#ffb060"; g.fillRect(x - 9, w[1] * H - 24, 18, 36); g.beginPath(); g.arc(x, w[1] * H - 24, 9, PI, 0); g.fill(); }); });
    return c;
  }
  function tex(c, srgb) { var t = keep(new THREE.CanvasTexture(c)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  var towerMat = std({ map: tex(towerCanvas(), true), emissiveMap: tex(towerGlow(), true), emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.85 });
  towerMat.normalMap = normalFrom(towerH, 2.2); towerMat.normalScale = new THREE.Vector2(0.8, 0.8);
  // rough granite ashlar for the plinth, the gallery and the corbels
  var stoneH = mkCanvas(256, 256), stoneC = (function () {
    var c = mkCanvas(256, 256), g = c.getContext("2d"), hg = stoneH.getContext("2d"), r = rnd(19); g.fillStyle = "#6a6258"; g.fillRect(0, 0, 256, 256); hg.fillStyle = "#404040"; hg.fillRect(0, 0, 256, 256);
    for (var y = 0, row = 0; y < 256; y += 32, row++) for (var x = -(row % 2) * 40; x < 256; x += 80) {
      var t = 0.75 + r() * 0.45; g.fillStyle = "rgb(" + (128 * t | 0) + "," + (120 * t | 0) + "," + (108 * t | 0) + ")"; g.fillRect(x + 2, y + 2, 76, 28);
      for (var i = 0; i < 40; i++) { g.fillStyle = "rgba(" + (r() < 0.5 ? "40,36,32," : "200,192,180,") + (0.06 + r() * 0.1) + ")"; g.fillRect(x + 2 + r() * 74, y + 2 + r() * 26, 1 + r() * 3, 1 + r() * 3); }
      hg.fillStyle = "rgb(" + (170 + r() * 60 | 0) + ",0,0)"; hg.fillRect(x + 3, y + 3, 74, 26);
    }
    return c;
  })();
  var stoneT = tex(stoneC, true); stoneT.wrapS = stoneT.wrapT = THREE.RepeatWrapping; stoneT.repeat.set(4, 1);
  var stoneMat = std({ map: stoneT, color: 0xffffff, roughness: 0.9, normalMap: normalFrom(stoneH, 3) }); stoneMat.normalMap.repeat.set(4, 1);
  var ironMat = std({ color: 0x141414, roughness: 0.5, metalness: 0.7 });
  var brassMat = std({ color: 0xb58a42, roughness: 0.32, metalness: 0.9 });
  // the lantern's roof: copper gone to verdigris, standing seams, darker in the laps where the rain runs
  var roofT = tex((function () {
    var c = mkCanvas(512, 256), g = c.getContext("2d"), r = rnd(51); g.fillStyle = "#3f6e60"; g.fillRect(0, 0, 512, 256);
    for (var i = 0; i < 500; i++) { g.fillStyle = "rgba(" + (r() < 0.5 ? "30,60,50," : "120,170,150,") + (0.05 + r() * 0.12) + ")"; g.beginPath(); g.arc(r() * 512, r() * 256, 2 + r() * 14, 0, PI * 2); g.fill(); }
    for (i = 0; i < 70; i++) { var x = r() * 512, gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "rgba(20,40,34,0)"); gr.addColorStop(1, "rgba(20,40,34,.35)"); g.fillStyle = gr; g.fillRect(x, 0, 1 + r() * 4, 256); }
    for (var sx = 0; sx < 512; sx += 32) { g.fillStyle = "rgba(10,24,20,.7)"; g.fillRect(sx, 0, 3, 256); g.fillStyle = "rgba(160,200,180,.35)"; g.fillRect(sx + 3, 0, 2, 256); }
    for (i = 0; i < 12; i++) { g.fillStyle = "rgba(150,90,50,.35)"; g.fillRect(r() * 512, r() * 256, 4 + r() * 10, 3 + r() * 6); }
    return c;
  })(), true); roofT.wrapS = roofT.wrapT = THREE.RepeatWrapping;
  var roofMat = std({ map: roofT, color: 0xffffff, roughness: 0.55, metalness: 0.35 });
  var lacquer = std({ color: 0x7a1d10, roughness: 0.45, metalness: 0.1 });

  var BASE = 2.4, TOP = 16.2;
  cyl(3.1, 3.4, 1.6, 40, stoneMat, 0, BASE - 0.8 + 0.01, 0);
  lathe([[2.35, 0], [2.3, 0.3], [2.18, 0.6], [1.62, TOP - BASE - 0.1], [1.7, TOP - BASE]], 64, towerMat, 0, BASE, 0);
  // the door, toward the harbour
  var door = mesh(geo(new THREE.PlaneGeometry(0.95, 1.9)), lacquer, 0, BASE + 0.95, 2.315); door.rotation.x = -0.035;
  // gallery: corbels, deck, rail
  var GAL = TOP + 0.05;
  for (var ci = 0; ci < 20; ci++) { var a = ci / 20 * PI * 2, cb = mesh(geo(new THREE.BoxGeometry(0.16, 0.5, 0.55)), stoneMat, Math.sin(a) * 1.85, GAL - 0.3, Math.cos(a) * 1.85); cb.rotation.y = a; }
  cyl(2.45, 2.3, 0.22, 64, stoneMat, 0, GAL, 0);
  var rail = mesh(geo(new THREE.TorusGeometry(2.36, 0.035, 6, 72)), ironMat, 0, GAL + 0.95, 0); rail.rotation.x = PI / 2;
  var rail2 = mesh(geo(new THREE.TorusGeometry(2.36, 0.022, 6, 72)), ironMat, 0, GAL + 0.5, 0); rail2.rotation.x = PI / 2;
  for (ci = 0; ci < 28; ci++) { a = ci / 28 * PI * 2; cyl(0.022, 0.022, 0.95, 6, ironMat, Math.sin(a) * 2.36, GAL + 0.55, Math.cos(a) * 2.36); }
  // the lantern room: brass frame, glass, the great lamp inside, a pagoda roof
  var LR = GAL + 0.11, LH = 2.1, LAMP = V3(0, LR + LH * 0.5, 0);
  cyl(1.4, 1.45, 0.4, 32, lacquer, 0, LR + 0.2, 0);
  var glassMat = keep(new THREE.MeshStandardMaterial({ color: 0x0c1418, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.32, emissive: 0xffb257, emissiveIntensity: 0, depthWrite: false }));
  var glass = cyl(1.26, 1.26, LH - 0.4, 32, glassMat, 0, LR + 0.4 + (LH - 0.4) / 2, 0, null, true); glass.renderOrder = 2;
  for (ci = 0; ci < 10; ci++) { a = ci / 10 * PI * 2; var mu = mesh(geo(new THREE.BoxGeometry(0.06, LH - 0.4, 0.06)), brassMat, Math.sin(a) * 1.27, LR + 0.4 + (LH - 0.4) / 2, Math.cos(a) * 1.27); mu.rotation.y = a; }
  var ring = mesh(geo(new THREE.TorusGeometry(1.27, 0.04, 6, 48)), brassMat, 0, LR + 1.05, 0); ring.rotation.x = PI / 2;
  // the great lens: a Fresnel beehive of glass prism rings in a brass cage, a bull's-eye drum at its middle
  var lensMat = keep(new THREE.MeshStandardMaterial({ color: 0xbcd6d0, roughness: 0.04, metalness: 0.85, transparent: true, opacity: 0.78, emissive: 0xffc070, emissiveIntensity: 0 }));
  var lens = cyl(0.52, 0.52, 0.34, 32, lensMat, 0, LAMP.y, 0);
  for (var li = 1; li <= 6; li++) [-1, 1].forEach(function (sd) {
    var ry = sd * (0.17 + li * 0.085), rr2 = 0.53 - li * li * 0.0095, rg = mesh(geo(new THREE.TorusGeometry(rr2, 0.034, 6, 40)), lensMat, 0, LAMP.y + ry, 0); rg.rotation.x = PI / 2;
  });
  for (li = 0; li < 8; li++) { var la = li / 8 * PI * 2; cyl(0.016, 0.016, 1.3, 5, brassMat, Math.sin(la) * 0.56, LAMP.y, Math.cos(la) * 0.56); }
  [-0.68, 0.68].forEach(function (dy) { var bp = mesh(geo(new THREE.TorusGeometry(0.5, 0.035, 6, 32)), brassMat, 0, LAMP.y + dy, 0); bp.rotation.x = PI / 2; });
  cyl(0.18, 0.3, 0.5, 16, brassMat, 0, LAMP.y - 0.95, 0);   // the pedestal
  var coreMat = hot(0xffd08a, 0.2), core = mesh(geo(new THREE.SphereGeometry(0.26, 20, 14)), coreMat, 0, LAMP.y, 0);
  var RT0 = LR + LH;
  lathe([[2.15, 0.32], [2.0, 0.12], [1.62, 0.3], [1.1, 0.82], [0.55, 1.32], [0.16, 1.68], [0.0, 1.74]], 48, roofMat, 0, RT0, 0);
  mesh(geo(new THREE.SphereGeometry(0.16, 16, 10)), brassMat, 0, RT0 + 1.86, 0);
  cyl(0.02, 0.04, 0.9, 6, brassMat, 0, RT0 + 2.35, 0);
  // the eaves' tips curl up, with a small bell at each
  for (ci = 0; ci < 8; ci++) { a = ci / 8 * PI * 2 + PI / 8; var tip = mesh(geo(new THREE.ConeGeometry(0.07, 0.42, 6)), roofMat, Math.sin(a) * 2.2, RT0 + 0.48, Math.cos(a) * 2.2); tip.rotation.set(Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6); mesh(geo(new THREE.SphereGeometry(0.06, 8, 6)), brassMat, Math.sin(a) * 2.12, RT0 + 0.15, Math.cos(a) * 2.12); }

  // the keeper's house on the rocks beside the tower: whitewashed, a dark tiled roof, one window toward us
  var house = new THREE.Group(); house.position.set(-5.6, 2.1, 1.2); house.rotation.y = 0.35; scene.add(house);
  // whitewash over rubble stone: the lime worn through low down and at the corners, rain streaks under the eaves
  var wallC = (function () {
    var W = 512, H = 320, c = mkCanvas(W, H), g = c.getContext("2d"), r = rnd(23); g.fillStyle = "#d9d2c4"; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 900; i++) { g.fillStyle = "rgba(" + (r() < 0.5 ? "120,108,92," : "255,252,244,") + (0.03 + r() * 0.06) + ")"; g.fillRect(r() * W, r() * H, 2 + r() * 14, 1 + r() * 6); }
    for (i = 0; i < 140; i++) { var x = r() * W, y = H * (0.62 + r() * 0.38) - (x < 40 || x > W - 40 ? r() * H * 0.5 : 0), w = 10 + r() * 22, h = 7 + r() * 10, t = 0.6 + r() * 0.4;
      g.fillStyle = "rgb(" + (116 * t | 0) + "," + (106 * t | 0) + "," + (94 * t | 0) + ")"; g.beginPath(); g.ellipse(x, y, w / 2, h / 2, r() * 0.4, 0, PI * 2); g.fill(); g.strokeStyle = "rgba(60,52,44,.5)"; g.lineWidth = 1; g.stroke(); }
    for (i = 0; i < 26; i++) { var sx = r() * W, gr = g.createLinearGradient(0, 0, 0, H * (0.3 + r() * 0.4)); gr.addColorStop(0, "rgba(70,62,50,.3)"); gr.addColorStop(1, "rgba(70,62,50,0)"); g.fillStyle = gr; g.fillRect(sx, 0, 2 + r() * 6, H); }
    var lg = g.createLinearGradient(0, H * 0.8, 0, H); lg.addColorStop(0, "rgba(60,70,50,0)"); lg.addColorStop(1, "rgba(60,70,50,.45)"); g.fillStyle = lg; g.fillRect(0, 0, W, H);
    return c;
  })();
  var wall = std({ map: tex(wallC, true), roughness: 0.92 });
  mesh(geo(new THREE.BoxGeometry(4.2, 2.6, 3.0)), wall, 0, 1.3, 0, house);
  mesh(geo(new THREE.BoxGeometry(4.5, 0.35, 3.3)), stoneMat, 0, 0.1, 0, house);   // the stone footing
  // clay tiles in rows, each course lapping the one below, on two slabs from the eaves to the ridge
  var tileH = mkCanvas(256, 256), tileC = (function () {
    var c = mkCanvas(256, 256), g = c.getContext("2d"), hg = tileH.getContext("2d"), r = rnd(29); g.fillStyle = "#2a201c"; g.fillRect(0, 0, 256, 256); hg.fillStyle = "#000"; hg.fillRect(0, 0, 256, 256);
    for (var y = 0, row = 0; y < 256; y += 32, row++) for (var x = -(row % 2) * 16; x < 256; x += 32) {
      var t = 0.7 + r() * 0.5, gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, "rgb(" + (60 * t | 0) + "," + (52 * t | 0) + "," + (48 * t | 0) + ")"); gr.addColorStop(1, "rgb(" + (104 * t | 0) + "," + (88 * t | 0) + "," + (78 * t | 0) + ")");
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + 31, y); g.lineTo(x + 31, y + 26); g.quadraticCurveTo(x + 16, y + 34, x + 1, y + 26); g.closePath(); g.fill();
      var hgr = hg.createLinearGradient(0, y, 0, y + 32); hgr.addColorStop(0, "#303030"); hgr.addColorStop(1, "#f0f0f0"); hg.fillStyle = hgr; hg.fillRect(x + 1, y, 30, 30);
      if (r() < 0.12) { g.fillStyle = "rgba(120,140,70,.35)"; g.fillRect(x + 4, y + 14, 14, 10); }
    }
    return c;
  })();
  var tileT = tex(tileC, true); tileT.wrapS = tileT.wrapT = THREE.RepeatWrapping; tileT.repeat.set(7, 4);
  var tileN = normalFrom(tileH, 3.2); tileN.repeat.set(7, 4);
  var roofM = keep(new THREE.MeshStandardMaterial({ map: tileT, normalMap: tileN, roughness: 0.62 }));
  [1, -1].forEach(function (sd) { var sl = mesh(geo(new THREE.BoxGeometry(5.0, 0.12, 2.46)), roofM, 0, 3.27, sd * 0.94, house); sl.rotation.x = sd * 0.68; });
  mesh(geo(new THREE.CylinderGeometry(0.13, 0.13, 5.05, 10).rotateZ(PI / 2)), roofM, 0, 4.02, 0, house);   // the ridge
  var roof = { material: roofM };
  var gable = new THREE.BufferGeometry(); gable.setAttribute("position", new THREE.Float32BufferAttribute([-2.1, 2.6, 0, 2.1, 2.6, 0, 0, 3.9, 0], 3)); gable.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0.8, 1, 0.8, 0.5, 1], 2)); gable.computeVertexNormals(); geo(gable);
  [1.5, -1.5].forEach(function (z) { var gm = new THREE.Mesh(gable, wall); gm.position.z = z; if (z < 0) gm.rotation.y = PI; house.add(gm); });
  // the chimney, its stone cap and a pot
  mesh(geo(new THREE.BoxGeometry(0.55, 1.6, 0.55)), stoneMat, 1.35, 3.7, -0.5, house);
  mesh(geo(new THREE.BoxGeometry(0.7, 0.1, 0.7)), stoneMat, 1.35, 4.55, -0.5, house);
  cyl(0.12, 0.14, 0.35, 10, keep(new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.8 })), 1.35, 4.77, -0.5, house);
  // the window's frame, sill and shutters; the door's frame and step
  var frameM = keep(new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.7 })), shutM = keep(new THREE.MeshStandardMaterial({ color: 0x2c4a46, roughness: 0.75 }));
  mesh(geo(new THREE.BoxGeometry(1.0, 1.1, 0.06)), frameM, 0.6, 1.45, 1.5, house);
  mesh(geo(new THREE.BoxGeometry(1.1, 0.09, 0.22)), stoneMat, 0.6, 0.86, 1.56, house);
  [-1, 1].forEach(function (sd) { var sh = mesh(geo(new THREE.BoxGeometry(0.46, 1.0, 0.04)), shutM, 0.6 + sd * 0.74, 1.45, 1.53, house); sh.rotation.y = sd * 0.2; for (var k = 0; k < 6; k++) mesh(geo(new THREE.BoxGeometry(0.4, 0.03, 0.02)), shutM, 0.6 + sd * 0.74, 1.08 + k * 0.15, 1.56, house); });
  mesh(geo(new THREE.BoxGeometry(1.05, 1.9, 0.06)), frameM, -1.0, 0.95, 1.5, house);
  mesh(geo(new THREE.BoxGeometry(1.2, 0.14, 0.4)), stoneMat, -1.0, 0.07, 1.7, house);
  var winMat = hot(0xffa850, 0.05), win = mesh(geo(new THREE.PlaneGeometry(0.8, 0.9)), winMat, 0.6, 1.45, 1.535, house);
  mesh(geo(new THREE.BoxGeometry(0.05, 0.9, 0.02)), frameM, 0.6, 1.45, 1.545, house); mesh(geo(new THREE.BoxGeometry(0.8, 0.05, 0.02)), frameM, 0.6, 1.45, 1.545, house);
  mesh(geo(new THREE.PlaneGeometry(0.85, 1.7)), lacquer, -1.0, 0.87, 1.535, house);
  var winLight = new THREE.PointLight(0xffa050, 0, 12, 2); winLight.position.set(0.6, 1.45, 2.2); house.add(winLight);

  /* ================= the three signers' lamps on the gallery ================= */
  var glowTex = (function () { var c = mkCanvas(128, 128), g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.18, "rgba(255,255,255,.55)"); gr.addColorStop(0.45, "rgba(255,255,255,.12)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return tex(c, true); })();
  function glowSprite(col) { var s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))); s.renderOrder = 5; return s; }
  var LAMPS = [], C_ASK = new THREE.Color(0xffa040), C_OK = new THREE.Color(0xffd27a), C_BAD = new THREE.Color(0xa0302a), C_OFF = new THREE.Color(0x8a4a1c);
  [-0.62, 0, 0.62].forEach(function (ang, i) {
    var g = new THREE.Group(), R = 2.02; g.position.set(Math.sin(ang) * R, GAL + 0.11, Math.cos(ang) * R); g.rotation.y = ang; scene.add(g);
    cyl(0.2, 0.24, 0.12, 12, brassMat, 0, 0.06, 0, g);
    var gm = keep(new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.55, emissive: 0xffc070, emissiveIntensity: 0 }));
    cyl(0.17, 0.17, 0.42, 16, gm, 0, 0.33, 0, g, true);
    for (var k = 0; k < 4; k++) { var b = mesh(geo(new THREE.BoxGeometry(0.025, 0.44, 0.025)), brassMat, Math.sin(k * PI / 2 + PI / 4) * 0.175, 0.33, Math.cos(k * PI / 2 + PI / 4) * 0.175, g); }
    var cap = mesh(geo(new THREE.ConeGeometry(0.24, 0.2, 12)), roofMat, 0, 0.64, 0, g);
    var hd = mesh(geo(new THREE.TorusGeometry(0.07, 0.015, 6, 16)), brassMat, 0, 0.8, 0, g);
    var cm = hot(0xffffff, 1), cc = mesh(geo(new THREE.SphereGeometry(0.075, 12, 8)), cm, 0, 0.33, 0, g); cm.color.copy(C_OFF);
    var sp = glowSprite(0xffc070); sp.position.set(0, 0.36, 0); sp.scale.setScalar(0.001); g.add(sp);
    var L = new THREE.PointLight(0xffb060, 0, 9, 2); L.position.set(0, 0.36, 0.25); g.add(L);
    LAMPS.push({ g: g, gm: gm, cm: cm, sp: sp, L: L, st: "idle", t0: 0, k: 0, col: C_OFF.clone(), w: V3(0, 0, 0) });
  });

  /* ================= the great lamp and its beam ================= */
  var mainLight = new THREE.PointLight(0xffc070, 0, 40, 2); mainLight.position.copy(LAMP); scene.add(mainLight);
  var flare = glowSprite(0xffd090); flare.position.copy(LAMP); flare.scale.setScalar(0.001); scene.add(flare);
  var beamMat = keep(new THREE.ShaderMaterial({
    uniforms: { uI: { value: 0 } },
    vertexShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
    fragmentShader: "uniform float uI; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float al = 1. - vUv.y; float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);\n" +
      " float a = e * exp(-al*3.2) * smoothstep(0., .02, al) * uI; gl_FragColor = vec4(vec3(1.,.82,.52) * a * 1.4, a); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  }));
  var beamG = new THREE.Group(); beamG.position.copy(LAMP); scene.add(beamG);
  var BL = 170, cone = geo(new THREE.CylinderGeometry(0.35, 13, BL, 40, 1, true));
  [1, -1].forEach(function (s) { var b = new THREE.Mesh(cone, beamMat); b.rotation.z = s * PI / 2 + s * 0.035; b.position.x = s * BL / 2; b.frustumCulled = false; b.renderOrder = 6; beamG.add(b); });
  beamG.visible = false;

  /* ================= the junk that comes in by the light ================= */
  var ship = new THREE.Group(); ship.visible = false; scene.add(ship);
  var junkT = new THREE.Group(); ship.add(junkT);
  (function () {
    // tarred hull planking, each strake its own shade, black seams
    var hullT = tex((function () {
      var c = mkCanvas(512, 256), g = c.getContext("2d"), r = rnd(41); g.fillStyle = "#1a120c"; g.fillRect(0, 0, 512, 256);
      for (var y = 0; y < 256; y += 38) { var t = 0.7 + r() * 0.5; g.fillStyle = "rgb(" + (82 * t | 0) + "," + (58 * t | 0) + "," + (38 * t | 0) + ")"; g.fillRect(0, y + 2, 512, 35);
        for (var i = 0; i < 30; i++) { g.fillStyle = "rgba(" + (r() < 0.5 ? "20,12,6," : "150,110,70,") + (0.08 + r() * 0.12) + ")"; g.fillRect(r() * 512, y + 3 + r() * 32, 30 + r() * 140, 1 + r() * 2); }
        for (var bx = r() * 120; bx < 512; bx += 120 + r() * 120) { g.fillStyle = "#120b06"; g.fillRect(bx, y + 2, 2, 35); g.fillStyle = "#2a2a2a"; g.fillRect(bx + 5, y + 10, 3, 3); g.fillRect(bx + 5, y + 26, 3, 3); }
      }
      return c;
    })(), true); hullT.wrapS = hullT.wrapT = THREE.RepeatWrapping; hullT.repeat.set(0.25, 0.5);
    var hullMat = std({ map: hullT, roughness: 0.78 });
    // a battened sail of tanned cloth: vertical cloths, patches, a bamboo batten across each panel
    var sailT = tex((function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d"), r = rnd(43); g.fillStyle = "#8a3a1e"; g.fillRect(0, 0, 256, 256);
      for (var x = 0; x < 256; x += 64) { var t = 0.82 + r() * 0.3; g.fillStyle = "rgba(" + (150 * t | 0) + "," + (66 * t | 0) + "," + (34 * t | 0) + ",.55)"; g.fillRect(x, 0, 62, 256); g.fillStyle = "rgba(40,14,6,.35)"; g.fillRect(x + 62, 0, 2, 256); }
      for (var i = 0; i < 6; i++) { var px = r() * 220, py = 30 + r() * 180; g.fillStyle = "rgba(" + (r() < 0.5 ? "110,46,22," : "170,90,50,") + ".5)"; g.fillRect(px, py, 20 + r() * 26, 16 + r() * 20); }
      for (i = 0; i < 400; i++) { g.fillStyle = "rgba(" + (r() < 0.5 ? "40,14,6," : "200,120,80,") + (0.04 + r() * 0.06) + ")"; g.fillRect(r() * 256, r() * 256, 1 + r() * 4, 1 + r() * 8); }
      g.fillStyle = "#3a2410"; g.fillRect(0, 0, 256, 7); g.fillStyle = "rgba(210,170,110,.35)"; g.fillRect(0, 1, 256, 2);
      var sg = g.createLinearGradient(0, 7, 0, 40); sg.addColorStop(0, "rgba(30,10,4,.35)"); sg.addColorStop(1, "rgba(30,10,4,0)"); g.fillStyle = sg; g.fillRect(0, 7, 256, 33);
      return c;
    })(), true); sailT.wrapS = sailT.wrapT = THREE.RepeatWrapping; sailT.repeat.set(0.5, 0.8);
    var sailMat = keep(new THREE.MeshStandardMaterial({ map: sailT, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x2a0a04, emissiveIntensity: 0.4 }));
    var paintR = std({ color: 0x8a1e10, roughness: 0.5 }), paintW = std({ color: 0xe8e0cc, roughness: 0.6 }), paintK = std({ color: 0x0c0a08, roughness: 0.4 }), ropeM = std({ color: 0x2a2018, roughness: 0.9 });
    var sh = new THREE.Shape(); sh.moveTo(-7.4, 2.6); sh.lineTo(-6.4, 0.7); sh.lineTo(-4, 0); sh.lineTo(4.2, 0); sh.lineTo(6.6, 1.1); sh.lineTo(7.2, 1.9); sh.lineTo(6.9, 2.1); sh.lineTo(-6.8, 2.3); sh.lineTo(-7.4, 3.2); sh.lineTo(-7.6, 3.1); sh.closePath();
    var hg = geo(new THREE.ExtrudeGeometry(sh, { depth: 3.0, bevelEnabled: false })); hg.translate(0, 0, -1.5);
    mesh(hg, hullMat, 0, -0.4, 0, junkT);
    // the painted rail along the sheer, the bow's eyes, the stern castle
    var rl = mesh(geo(new THREE.BoxGeometry(13.8, 0.26, 3.08)), paintR, 0.05, 1.83, 0, junkT); rl.rotation.z = -0.0145;
    [-1, 1].forEach(function (sd) { var e1 = mesh(geo(new THREE.CircleGeometry(0.32, 20)), paintW, 6.0, 1.05, sd * 1.52, junkT); e1.rotation.y = sd > 0 ? 0 : PI; var e2 = mesh(geo(new THREE.CircleGeometry(0.17, 16)), paintK, 6.05, 1.05, sd * 1.53, junkT); e2.rotation.y = sd > 0 ? 0 : PI; });
    var castle = mesh(geo(new THREE.BoxGeometry(2.6, 1.3, 2.7)), hullMat, -5.6, 2.55, 0, junkT);
    mesh(geo(new THREE.BoxGeometry(3.0, 0.14, 3.0)), paintR, -5.6, 3.25, 0, junkT);
    [-1, 1].forEach(function (sd) { for (var k = 0; k < 3; k++) mesh(geo(new THREE.PlaneGeometry(0.4, 0.45)), paintK, -6.5 + k * 0.8, 2.6, sd * 1.36, junkT).rotation.y = sd > 0 ? 0 : PI; });
    // stanchions and a rail round the waist
    for (var rx = -4.2; rx <= 6.2; rx += 0.7) [-1, 1].forEach(function (sd) { cyl(0.03, 0.03, 0.6, 5, ropeM, rx, 2.25 - rx * 0.012, sd * 1.45, junkT); });
    [-1, 1].forEach(function (sd) { var rr3 = mesh(geo(new THREE.CylinderGeometry(0.035, 0.035, 10.6, 5).rotateZ(PI / 2)), ropeM, 1.0, 2.54 - 0.012, sd * 1.45, junkT); rr3.rotation.y = 0; });
    var masts = [[-3.2, 9.5, 0.9], [0.6, 12.5, 1.2], [4.4, 8, 0.75]];
    masts.forEach(function (m) {
      cyl(0.09, 0.14, m[1], 8, hullMat, m[0], m[1] / 2 + 1, 0, junkT);
      var s = new THREE.Shape(), w = 4.4 * m[2], h = m[1] * 0.78; s.moveTo(-w * 0.15, 0); s.lineTo(w * 0.85, 0); s.quadraticCurveTo(w * 1.05, h * 0.55, w * 0.7, h); s.lineTo(-w * 0.05, h * 0.92); s.closePath();
      var sm = mesh(geo(new THREE.ShapeGeometry(s, 12)), sailMat, m[0] - w * 0.2, 2.2, 0.15, junkT); sm.rotation.y = 0.25;
      // battens: a pole across the sail at every panel, proud of the cloth on both faces
      for (var by = 0.96; by < h * 0.92; by += 0.96) { var f = by / h, x0 = -w * 0.15 + (-w * 0.05 + w * 0.15) * f, x1 = w * 0.85 + (w * 0.92 - w * 0.85) * Math.sin(f * PI * 0.9);
        var bt = mesh(geo(new THREE.CylinderGeometry(0.035, 0.035, x1 - x0, 5).rotateZ(PI / 2)), ropeM, 0, 0, 0, sm); bt.position.set((x0 + x1) / 2, by, 0); }
      // halyard and sheets
      var top = V3(m[0], m[1] + 0.9, 0);
      [[m[0] + w * 0.6, 2.2, 1.2], [m[0] - w * 0.5, 2.3, -1.2]].forEach(function (q) { var A = top, B = V3(q[0], q[1], q[2]), d = B.clone().sub(A), L2 = d.length(); var ln = mesh(geo(new THREE.CylinderGeometry(0.015, 0.015, L2, 3)), ropeM, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2, junkT); ln.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); });
    });
    // the rudder astern
    mesh(geo(new THREE.BoxGeometry(0.9, 2.4, 0.16)), hullMat, -7.6, 1.2, 0, junkT);
    [[-6.6, 3.6], [6.6, 2.6]].forEach(function (p) { mesh(geo(new THREE.SphereGeometry(0.22, 10, 8)), hot(0xff7a30, 4), p[0], p[1], 1.0, junkT); });
  })();
  // Check's lookout: the fleet riding at anchor in the harbour, each with its lanterns lit
  var LOOK = o.mode === "lookout", FLEET = [];
  if (LOOK) [[58, -66, 0.5], [22, -112, -0.6], [-84, -146, 0.9], [72, -168, 2.6], [-6, -214, -0.2], [128, -236, 0.3], [-150, -258, 1.2], [44, -300, 2.2]].forEach(function (a, i) {
    var j = junkT.clone(); j.position.set(a[0], 0, a[1]); j.rotation.y = a[2]; j.scale.setScalar(1.3); scene.add(j); FLEET.push({ g: j, ph: i * 1.7, y: a[2] });
  });
  var shipLight = new THREE.PointLight(0xff8a40, 0, 30, 2); shipLight.position.set(0, 4, 2); ship.add(shipLight);
  ship.scale.setScalar(1.3);
  var SHIP = { t0: 0, dur: 46, x0: -170, x1: 190, z: -78 };

  /* ================= the sea ================= */
  var seaMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMoon: { value: MOON }, uFog: { value: FOG }, uDay: UDAY, uL: { value: [V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0)] }, uLC: { value: [V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0)] }, uBeam: { value: 0 }, uBeamDir: { value: new THREE.Vector2(1, 0) } },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: "uniform float uTime; uniform vec3 uMoon; uniform vec3 uFog; uniform vec3 uL[6]; uniform vec3 uLC[6]; uniform float uBeam; uniform vec2 uBeamDir; varying vec3 vW;\n" + SKYF +
      "vec3 waves(vec2 p, float fade){ vec2 g = vec2(0.); float t = uTime;\n" +
      " for (int i = 0; i < 9; i++){ float fi = float(i); float an = fi*2.39 + .4; vec2 dir = vec2(cos(an), sin(an)); float k = .22*pow(1.42, fi); float a = .1/pow(1.5, fi);\n" +
      "  float ph = dot(dir, p)*k + t*sqrt(9.8*k)*.55; g += dir * (a*k*cos(ph)); }\n" +
      " float e = .35; g += (vec2(n2(p*1.7 + t*.6), n2(p*1.7 - t*.5 + 7.)) - .5) * e * (1. - fade);\n" +
      " g *= 1. - fade*.8; return normalize(vec3(-g.x, 1., -g.y)); }\n" +
      "void main(){ vec3 p = vW; vec3 V = cameraPosition - p; float dist = length(V); V /= dist;\n" +
      " float fade = smoothstep(30., 420., dist); vec3 n = waves(p.xz, fade);\n" +
      " vec3 R = reflect(-V, n); R.y = abs(R.y);\n" +
      " float fr = .02 + .98*pow(1. - max(dot(n, V), 0.), 5.);\n" +
      " vec3 col = mix(vec3(.003,.009,.014), vec3(.012,.055,.075), uDay);\n" +
      " col = mix(col, skyBase(R, uMoon)*1.1, fr);\n" +
      " float mr = max(dot(R, uMoon), 0.); col += mix(vec3(.85,.88,1.), vec3(1.,.95,.85)*.45, uDay) * (pow(mr, 900.)*6. + pow(mr, 90.)*.35 + pow(mr, 12.)*.02);\n" +
      " for (int i = 0; i < 6; i++){ vec3 Ld = uL[i] - p; float ld = length(Ld); Ld /= ld; float s = max(dot(R, Ld), 0.);\n" +
      "  col += uLC[i] * (pow(s, 420.)*2.2 + pow(s, 40.)*.18 + pow(s, 6.)*.01) * (60./(ld + 30.)); }\n" +
      " vec2 q = p.xz; float rq = length(q); vec2 dq = q/max(rq, 1e-3); float al = abs(dot(dq, uBeamDir)); float side = sqrt(max(1. - al*al, 0.))*rq;\n" +
      " col += vec3(1.,.8,.5) * uBeam * (1. - uDay*.8) * smoothstep(9. + rq*.06, 0., side) * exp(-rq*.018) * smoothstep(4., 14., rq) * (.35 + .65*fr) * .55;\n" +
      " float f = 1. - exp(-dist*.0042); col = mix(col, uFog*.8, f*.9);\n" +
      " gl_FragColor = vec4(col, 1.); }",
    fog: false,
  }));
  var sea = new THREE.Mesh(geo(new THREE.PlaneGeometry(3000, 3000)), seaMat); sea.rotation.x = -PI / 2; sea.renderOrder = -5; scene.add(sea);
  // foam where the sea meets the rocks
  var foamMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDay: UDAY },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform float uTime; varying vec2 vUv;\n" + SKYF + "void main(){ vec2 c = vUv - .5; float r = length(c)*2.; float an = atan(c.y, c.x);\n" +
      " float edge = .62 + .1*sin(an*5. + 1.3) + .06*sin(an*11.); float w = smoothstep(.16, .0, abs(r - edge - .03*sin(uTime*1.1 + an*3.)));\n" +
      " float n = n2(vec2(an*12., r*20. - uTime*.8)); float a = w * smoothstep(.45, .8, n) * .5; gl_FragColor = vec4(vec3(.55,.62,.68)*a, a); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  var foam = new THREE.Mesh(geo(new THREE.PlaneGeometry(34, 30)), foamMat); foam.rotation.x = -PI / 2; foam.position.y = 0.05; scene.add(foam);

  /* ================= lights ================= */
  var hemi = new THREE.HemisphereLight(0x2a3e5c, 0x07090c, 0.55); scene.add(hemi);
  var moonLight = new THREE.DirectionalLight(0xa8bce0, 0.9); moonLight.position.copy(MOON).multiplyScalar(100); scene.add(moonLight);
  var fill = new THREE.DirectionalLight(0xffb070, 0.12); fill.position.set(40, 10, 60); scene.add(fill);
  // the night on the seaward face: a cool wash from where we stand, so the tower reads against the sky
  var front = new THREE.DirectionalLight(0x8fa6cc, 0.45); front.position.set(18, 26, 80); scene.add(front);

  /* ================= post: bloom, vignette, grain ================= */
  var sceneRT = keep(new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }));
  function mkRT() { return keep(new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false })); }
  var lv = [[mkRT(), mkRT()], [mkRT(), mkRT()], [mkRT(), mkRT()]];
  var postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  var quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), null); quad.frustumCulled = false; postScene.add(quad);
  var PV = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
  function post(frag, u) { return keep(new THREE.ShaderMaterial({ uniforms: u, vertexShader: PV, fragmentShader: frag, depthTest: false, depthWrite: false })); }
  var brightMat = post("uniform sampler2D tSrc; uniform vec2 uTx; uniform float uThr; varying vec2 vUv;\n" +
    "void main(){ vec3 c = (texture2D(tSrc, vUv+uTx*vec2(-1.,-1.)).rgb + texture2D(tSrc, vUv+uTx*vec2(1.,-1.)).rgb + texture2D(tSrc, vUv+uTx*vec2(-1.,1.)).rgb + texture2D(tSrc, vUv+uTx*vec2(1.,1.)).rgb)*0.25;\n" +
    " float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * (max(l-uThr,0.)/max(l,1e-4)), 1.); }",
    { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uThr: { value: 0.9 } });
  var blurMat = post("uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;\n" +
    "void main(){ vec3 s = texture2D(tSrc, vUv).rgb*0.227027;\n" +
    " s += (texture2D(tSrc, vUv+uDir*1.3846).rgb + texture2D(tSrc, vUv-uDir*1.3846).rgb)*0.316216;\n" +
    " s += (texture2D(tSrc, vUv+uDir*3.2308).rgb + texture2D(tSrc, vUv-uDir*3.2308).rgb)*0.070270; gl_FragColor = vec4(s,1.); }",
    { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  var compMat = post("uniform sampler2D tScene; uniform sampler2D tB0; uniform sampler2D tB1; uniform sampler2D tB2; uniform float uBloom; uniform float uTime; uniform vec2 uAsp; uniform float uFade; varying vec2 vUv;\n" +
    "float hh(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }\n" +
    "void main(){ vec3 c = texture2D(tScene, vUv).rgb;\n" +
    " c += (texture2D(tB0, vUv).rgb*0.5 + texture2D(tB1, vUv).rgb*0.75 + texture2D(tB2, vUv).rgb*1.0) * uBloom;\n" +
    " float v = smoothstep(1.3, 0.25, length((vUv-0.5)*uAsp)); c *= mix(0.45, 1.0, v); c *= uFade;\n" +
    " gl_FragColor = vec4(c, 1.);" + OUT + " gl_FragColor.rgb += (hh(vUv*1000.+uTime) - 0.5) * 0.02; }",
    { tScene: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, uBloom: { value: 0.55 }, uTime: { value: 0 }, uAsp: { value: new THREE.Vector2(1.6, 1) }, uFade: { value: 0 } });
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(postScene, postCam); }

  /* ================= day and night: what differs, faded together ================= */
  var _dc = new THREE.Color(), FOG_N = FOG.clone(), FOG_D = new THREE.Color(0.62, 0.72, 0.82);
  function mixHex(c, a, b, k) { return c.setHex(a).lerp(_dc.setHex(b), k); }
  function dnApply(k) {
    UDAY.value = k;
    MOON.copy(MOON_N).lerp(SUN_D, k).normalize();
    FOG.copy(FOG_N).lerp(FOG_D, k);
    renderer.setClearColor(_dc.copy(FOG), 1); renderer.toneMappingExposure = 1.05 - 0.07 * k;
    mixHex(hemi.color, 0x2a3e5c, 0xb4ceee, k); mixHex(hemi.groundColor, 0x07090c, 0x5a5044, k); hemi.intensity = 0.55 + 0.75 * k;
    moonLight.position.copy(MOON).multiplyScalar(100); mixHex(moonLight.color, 0xa8bce0, 0xfff0da, k); moonLight.intensity = 0.9 + 1.9 * k;
    front.intensity = 0.45 - 0.25 * k; fill.intensity = 0.12 + 0.15 * k;
    compMat.uniforms.uBloom.value = 0.55 - 0.3 * k; brightMat.uniforms.uThr.value = 0.9 + 0.9 * k;
  }
  function dnStep(dt) {
    DN.k += (DN.t - DN.k) * (1 - Math.exp(-dt * 2.2));
    if (Math.abs(DN.t - DN.k) < 0.002) DN.k = DN.t;
    if (DN.k !== DN.set) { DN.set = DN.k; dnApply(DN.k); }
  }

  // first visit: every shader is built (on the driver's own threads where it can) before the first real frame
  var WARM = { on: false };
  function warmUp() {
    if (!renderer.compileAsync) return Promise.resolve();
    var calls = [], real = renderer.render, none = new THREE.Scene();
    renderer.render = function (s, c) { calls.push({ s: s, c: c, t: renderer.getRenderTarget(), m: s === postScene ? quad.material : null }); };
    beamG.visible = true; ship.visible = true;
    WARM.on = false;
    try { frame(performance.now()); } catch (e) { if (window.console) console.error(e); } finally { renderer.render = real; WARM.on = true; }
    var jobs = [], seen = {};
    calls.forEach(function (k) {
      var key = k.m ? k.m.uuid : k.s.uuid;
      if (seen[key]) return; seen[key] = 1;
      try { renderer.setRenderTarget(k.t); real.call(renderer, none, k.c); if (k.m) quad.material = k.m; jobs.push(renderer.compileAsync(k.s, k.c).catch(function () {})); } catch (e) { if (window.console) console.error(e); }
    });
    renderer.setRenderTarget(null);
    return Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 15000); })]).then(function () { beamG.visible = ACT.beam > 0.001; ship.visible = !!SHIP.t0; });
  }

  /* ================= environment for the brass and the glass ================= */
  (function () {
    var W = 1024, H = 512, c = mkCanvas(W, H), g = c.getContext("2d");
    var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#03050b"); bg.addColorStop(0.48, "#13202e"); bg.addColorStop(0.52, "#0a1016"); bg.addColorStop(1, "#030507"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    function glow(u, v, r, col, a) { var x = u * W, y = v * H; [x - W, x, x + W].forEach(function (xx) { var gr = g.createRadialGradient(xx, y, 0, xx, y, r); gr.addColorStop(0, col.replace("A", a)); gr.addColorStop(1, col.replace("A", 0)); g.fillStyle = gr; g.fillRect(xx - r, y - r, 2 * r, 2 * r); }); }
    var mu = Math.atan2(MOON.z, MOON.x) / (2 * PI) + 0.5, mv = 0.5 - Math.asin(MOON.y) / PI;
    glow(mu, mv, 80, "rgba(170,190,230,A)", 0.8); glow(0.5, 0.49, 300, "rgba(255,150,80,A)", 0.12);
    var t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
    var pm = new THREE.PMREMGenerator(renderer), envRT = pm.fromEquirectangular(t);
    scene.environment = envRT.texture; keep(envRT); pm.dispose(); t.dispose();
  })();

  /* ================= camera ================= */
  // p: camera, l: look-at, f: vertical fov, s/v: lens shift (+s puts the subject right of centre, +v above it)
  // one pose for each step: the harbour mouth, the keeper's window, the gallery, the three lamps, the great lamp, the beam over the harbour
  var PAGES = [
    { p: [9, 6.5, 46], l: [0, 10.5, 0], f: 40, s: 0.06, v: -0.16 },
    { p: [3, 5.2, 36], l: [-2.6, 8.5, 0], f: 38, s: 0.06, v: -0.16 },
    { p: [5, 12, 36], l: [0, 13.6, 0], f: 34, s: 0.06, v: -0.2 },
    { p: [2.6, 14.2, 30], l: [0, 15.4, 0], f: 32, s: 0.06, v: -0.24 },
    { p: [7, 12, 40], l: [0, 15, 0], f: 38, s: 0.06, v: -0.18 },
    { p: [16, 8, 60], l: [-3, 11.5, -6], f: 42, s: 0.06, v: -0.16 },
  ];
  // tall screens: farther back and wider than the wide poses, the light high in the frame over the copy
  var PORT = [
    { p: [10.2, 6, 81.9], l: [0, 10.5, 0], f: 54, s: 0, v: 0.5 },
    { p: [3.3, 5.4, 64], l: [-2.6, 8, 0], f: 52, s: 0, v: 0.5 },
    { p: [3.8, 12.7, 53.8], l: [0, 14, 0], f: 50, s: 0, v: 0.5 },
    { p: [2.6, 14.6, 41], l: [0, 16.4, 0], f: 48, s: 0, v: 0.5 },
    { p: [7.7, 11.2, 69.1], l: [0, 15, 0], f: 52, s: 0, v: 0.5 },
    { p: [18.8, 8.4, 101.5], l: [-3, 11, -6], f: 56, s: 0, v: 0.5 },
  ];
  // the lookout has one view: from the gallery, out over the anchored fleet, with the beam passing overhead
  if (LOOK) {
    // the lantern stands behind the camera, so the copy column looks over open water, not over the roof and the lens
    PAGES = [{ p: [2.9, 19.6, -1.2], l: [10, 3, -120], f: 46, s: 0.12, v: -0.06 }];
    PORT = [{ p: [3.4, 21, 9], l: [2, 4, -120], f: 66, s: 0, v: 0.44 }];
  }
  var size = { w: 1, h: 1 }, portrait = false, mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  var CAMS = { from: 0, to: 0, t0: 0, dur: 1, k: 0 }, cur = { p: V3(0, 0, 0), l: V3(0, 0, 0), f: 40, s: 0, v: 0 };
  function poseOf(i) { return (portrait ? PORT : PAGES)[i]; }
  function lerpPose(a, b, t, out) {
    out.p.set(a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t + Math.sin(t * PI) * 1.2, a.p[2] + (b.p[2] - a.p[2]) * t);
    out.l.set(a.l[0] + (b.l[0] - a.l[0]) * t, a.l[1] + (b.l[1] - a.l[1]) * t, a.l[2] + (b.l[2] - a.l[2]) * t);
    out.f = a.f + (b.f - a.f) * t; out.s = a.s + (b.s - a.s) * t; out.v = a.v + (b.v - a.v) * t; return out;
  }
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  var INTRO = { t0: 0, dur: reduce ? 1 : 3200 };

  function resize() {
    var w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    size.w = w; size.h = h; portrait = w / h < 0.9;
    renderer.setSize(w, h, false);
    var pw = Math.floor(w * PR), ph = Math.floor(h * PR);
    sceneRT.setSize(pw, ph);
    for (var i = 0; i < 3; i++) { var d = Math.pow(2, i + 1); lv[i][0].setSize(Math.max(1, Math.floor(pw / d)), Math.max(1, Math.floor(ph / d))); lv[i][1].setSize(Math.max(1, Math.floor(pw / d)), Math.max(1, Math.floor(ph / d))); }
    compMat.uniforms.uAsp.value.set(w / h, 1); townMat.uniforms.uPx.value = ph / 900;
    camera.aspect = w / h;
    kick();
  }

  /* ================= the acting ================= */
  var ACT = { win: 0, winT: 0, glow: 0, glowT: 0, beam: 0, beamT: 0, ang: 0.9, spin: 0 };
  function damp(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }
  var _v = V3(0, 0, 0), _w = V3(0, 0, 0), _c = new THREE.Color();
  function frameAct(now, dt, T) {
    LAMPS.forEach(function (l, i) {
      var e = (now - l.t0) / 1000, k = 0.09, col = C_OFF, lit = 0.5;
      if (l.st === "ask") { k = 0.5 + 0.25 * Math.sin(T * 9 + i * 2) * Math.sin(T * 5.3 + i); col = C_ASK; lit = 1; }
      else if (l.st === "ok") { k = e < 0.25 ? 2.4 : 1.0 + 1.4 * Math.exp(-(e - 0.25) * 2.2); col = C_OK; lit = 1; }
      else if (l.st === "bad") { k = 0.22; col = C_BAD; lit = 0.6; }
      l.k = damp(l.k, k, l.st === "ok" && e < 0.3 ? 24 : 7, dt); l.col.lerp(col, 1 - Math.exp(-6 * dt));
      var kk = Math.max(0, l.k);
      l.cm.color.copy(l.col).multiplyScalar(0.25 + kk * 7 * lit);
      l.gm.emissive.copy(l.col); l.gm.emissiveIntensity = kk * 1.6;
      l.sp.material.color.copy(l.col); l.sp.scale.setScalar(0.001 + kk * 2.4); l.sp.material.opacity = Math.min(1, kk * 1.2);
      l.L.color.copy(l.col); l.L.intensity = kk * 3.2;
      l.g.getWorldPosition(l.w); l.w.y += 0.36;
    });
    ACT.win = damp(ACT.win, ACT.winT, 2.5, dt);
    winMat.color.setHex(0xffa850).multiplyScalar(0.05 + ACT.win * 3.2 * (0.92 + 0.08 * Math.sin(T * 7) * Math.sin(T * 3.1))); winLight.intensity = ACT.win * 4;
    var gT = Math.max(ACT.glowT * 0.35, ACT.beamT);
    ACT.glow = damp(ACT.glow, gT, 1.6, dt); ACT.beam = damp(ACT.beam, ACT.beamT, 0.9, dt);
    var g = ACT.glow;
    var nt = 1 - DN.k;   // by day the lamp is out and the beam does not turn: a lighthouse rests in sunlight
    g *= nt;
    coreMat.color.setHex(0xffd08a).multiplyScalar(0.2 * nt + g * 12); glassMat.emissiveIntensity = g * 0.9; lens.material.emissiveIntensity = g * 1.8;
    mainLight.intensity = g * 22;
    // the beam turns: it gathers speed as it comes up
    ACT.spin = damp(ACT.spin, ACT.beamT ? (LOOK ? 0.3 : 0.42) : 0, 0.6, dt); ACT.ang += ACT.spin * dt;
    beamG.rotation.y = ACT.ang; beamMat.uniforms.uI.value = ACT.beam * 1.6 * nt; beamG.visible = ACT.beam * nt > 0.002;
    seaMat.uniforms.uBeam.value = ACT.beam * nt; seaMat.uniforms.uBeamDir.value.set(Math.cos(ACT.ang), -Math.sin(ACT.ang));
    // when a beam swings toward the camera, the lamp flares
    _v.set(camera.position.x - LAMP.x, 0, camera.position.z - LAMP.z).normalize();
    var face = Math.abs(Math.cos(ACT.ang) * _v.x - Math.sin(ACT.ang) * _v.z);
    flare.scale.setScalar(0.001 + g * 1.4 + ACT.beam * nt * Math.pow(face, 40) * 10); flare.material.opacity = Math.min(1, g * 0.55 + ACT.beam * nt * Math.pow(face, 40) * 0.8); flare.visible = nt > 0.01;
    // the junk
    if (SHIP.t0) {
      var st = (now - SHIP.t0) / 1000 / SHIP.dur; if (reduce) st = 0.45;
      ship.visible = st < 1;
      ship.position.set(SHIP.x0 + (SHIP.x1 - SHIP.x0) * st, Math.sin(T * 0.9) * 0.25, SHIP.z + Math.sin(st * PI) * 8);
      ship.rotation.set(Math.sin(T * 0.7) * 0.03, -0.08 + Math.cos(st * PI) * 0.06, Math.sin(T * 0.9 + 1) * 0.04);
      shipLight.intensity = 30;
    }
    FLEET.forEach(function (f) { f.g.position.y = Math.sin(T * 0.8 + f.ph) * 0.22; f.g.rotation.set(Math.sin(T * 0.6 + f.ph) * 0.025, f.y, Math.sin(T * 0.8 + f.ph + 1) * 0.035); });
    // what the sea reflects
    var U = seaMat.uniforms.uL.value, C = seaMat.uniforms.uLC.value;
    LAMPS.forEach(function (l, i) { U[i].copy(l.w); _c.copy(l.col).multiplyScalar(Math.max(0, l.k) * 1.4); C[i].set(_c.r, _c.g, _c.b); });
    U[3].copy(LAMP); C[3].set(1.0, 0.78, 0.48).multiplyScalar(g * 3.2);
    house.localToWorld(U[4].set(0.6, 1.45, 1.6)); C[4].set(1.0, 0.6, 0.28).multiplyScalar(ACT.win * 1.6);
    if (ship.visible) { ship.localToWorld(U[5].set(-6.6, 3.6, 1.0)); C[5].set(1.0, 0.5, 0.2).multiplyScalar(2.4); } else C[5].set(0, 0, 0);
    if (LOOK) { FLEET[0].g.localToWorld(U[4].set(-6.6, 3.6, 1.0)); C[4].set(1.0, 0.5, 0.2).multiplyScalar(2.4); FLEET[1].g.localToWorld(U[5].set(6.6, 2.6, 1.0)); C[5].set(1.0, 0.5, 0.2).multiplyScalar(2.4); }
  }

  /* ================= frame ================= */
  var raf = 0, running = false, last = 0, T0 = performance.now(), visible = true;
  function frame(now) {
    if (WARM.on) return;
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = Math.max(last, now);
    var T = (now - T0) / 1000;
    mouse.x = damp(mouse.x, mouse.tx, 2.2, dt); mouse.y = damp(mouse.y, mouse.ty, 2.2, dt);
    var kx = CAMS.t0 ? Math.min(1, (now - CAMS.t0) / CAMS.dur) : 1; if (kx >= 1 && CAMS.t0) { CAMS.t0 = 0; CAMS.from = CAMS.to; }
    lerpPose(poseOf(CAMS.from), poseOf(CAMS.to), ease(kx), cur);
    var ik = INTRO.t0 ? Math.min(1, (now - INTRO.t0) / INTRO.dur) : 1, ie = 1 - Math.pow(1 - ik, 3);
    camera.position.copy(cur.p).add(_w.set(-6, 3, 22).multiplyScalar(1 - ie));
    camera.position.x += mouse.x * 1.2; camera.position.y -= mouse.y * 0.5;
    camera.position.y += Math.sin(T * 0.35) * 0.15;
    camera.lookAt(cur.l); camera.fov = cur.f + (1 - ie) * 5; camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -cur.s; camera.projectionMatrix.elements[9] = -cur.v; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    compMat.uniforms.uFade.value = Math.min(1, ik * 2.2);
    camera.updateMatrixWorld();
    frameAct(now, dt, T);
    dnStep(dt);
    skyMat.uniforms.uTime.value = T; seaMat.uniforms.uTime.value = T; foamMat.uniforms.uTime.value = T; townMat.uniforms.uTime.value = T; compMat.uniforms.uTime.value = T % 10;
    renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
    brightMat.uniforms.tSrc.value = sceneRT.texture; brightMat.uniforms.uTx.value.set(0.5 / size.w, 0.5 / size.h); pass(brightMat, lv[0][0]);
    for (var l = 0; l < 3; l++) {
      var A = lv[l][0], Bt = lv[l][1];
      blurMat.uniforms.tSrc.value = l > 0 ? lv[l - 1][0].texture : A.texture; blurMat.uniforms.uDir.value.set(1 / A.width, 0); pass(blurMat, Bt);
      blurMat.uniforms.tSrc.value = Bt.texture; blurMat.uniforms.uDir.value.set(0, 1 / A.height); pass(blurMat, A);
    }
    compMat.uniforms.tScene.value = sceneRT.texture; compMat.uniforms.tB0.value = lv[0][0].texture; compMat.uniforms.tB1.value = lv[1][0].texture; compMat.uniforms.tB2.value = lv[2][0].texture;
    pass(compMat, null);
  }
  function loop(now) { raf = requestAnimationFrame(loop); if (Q.skip(now)) return; frame(now); Q.tick(now); }
  function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function kick() { if (!running) frame(performance.now()); }
  function onMove(e) { mouse.tx = (e.clientX / window.innerWidth) * 2 - 1; mouse.ty = (e.clientY / window.innerHeight) * 2 - 1; }
  function onVis() { if (document.hidden) stop(); else if (visible) start(); }
  var ro = new ResizeObserver(resize); ro.observe(canvas);
  var offQ = Q.on(function () { PR = Q.pr(); renderer.setPixelRatio(PR); resize(); });
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  WARM.on = true;
  resize();
  if (LOOK) { ACT.glowT = 1; ACT.beamT = 1; ACT.glow = 1; ACT.beam = 1; ACT.spin = 0.3; }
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
    // which step of the flow is showing: the camera goes to the part of the light it is about
    step: function (i, instant) {
      i = Math.max(0, Math.min(PAGES.length - 1, i | 0));
      if (i === CAMS.to && !CAMS.t0) return 0;
      if (instant || reduce) { CAMS.from = CAMS.to = i; CAMS.t0 = 0; kick(); return 0; }
      var nowp = performance.now(), k = CAMS.t0 ? ease(Math.min(1, (nowp - CAMS.t0) / CAMS.dur)) : 1;
      CAMS.from = CAMS.t0 && k < 0.5 ? CAMS.from : CAMS.to; CAMS.to = i; CAMS.t0 = nowp; CAMS.dur = 2200; kick(); return 2200;
    },
    // the keeper's window lights when the ME ID is found
    ledger: function (entry, found) { ACT.winT = found ? 1 : 0; kick(); },
    // the certificate lives on the page; the light has nothing to draw for it
    cert: function () {},
    // a signer's lamp: "idle" (dark), "ask" (being lit), "ok" (burning) or "bad" (cold)
    seal: function (i, st) { var l = LAMPS[i]; if (!l || l.st === st) return; l.st = st; l.t0 = performance.now(); if (reduce) { l.t0 -= 5000; frameAct(performance.now(), 1, 0); } kick(); },
    // the proof is recorded: the great lamp comes up, the beam sweeps, a junk comes in by its light
    stamp: function () { if (ACT.beamT || LOOK) return; ACT.beamT = 1; if (!SHIP.t0) SHIP.t0 = performance.now(); if (reduce) { ACT.beam = ACT.glow = 1; } kick(); },
    // the lamp is warm (a proof exists): the beam stands still and low
    glow: function (on) { ACT.glowT = on ? 1 : 0; kick(); },
    reset: function () { LAMPS.forEach(function (l) { l.st = "idle"; }); ACT.winT = 0; ACT.glowT = 0; ACT.beamT = 0; SHIP.t0 = 0; ship.visible = false; kick(); },
    fadeIn: function () { compMat.uniforms.uFade.value = 1; kick(); },
    fadeOut: function (ms) { var t0 = performance.now(); return new Promise(function (res) { (function f() { var k = Math.min(1, (performance.now() - t0) / ms); compMat.uniforms.uFade.value = 1 - k; if (!running) kick(); if (k < 1) requestAnimationFrame(f); else res(); })(); }); },
    start: start, stop: stop, kick: kick,
    setVisible: function (v) { visible = v; if (v && !document.hidden && !reduce) start(); else stop(); },
    dispose: function () { offQ(); dnObs.disconnect(); disposed = true; stop(); ro.disconnect(); window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", onVis); bin.forEach(function (x) { if (x && x.dispose) x.dispose(); }); renderer.dispose(); },
  };
  
  return api;
}

/** Build the harbour light on a canvas; the page never touches three itself. */
export function startLighthouse(canvas, opts) {
  return mountLighthouse(THREE, canvas, opts);
}
