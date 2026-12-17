// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
/* The shipyard around the junk on the first page. The plain boathouse walls become a working yard: the moon gate set in a
   timber gate hall (vermilion columns on stone drums, painted beams, bracket clusters, a deep tiled porch roof whose
   corners sweep up, an upper roof above it, lattice windows that glow), and an open timber ship shed down each side
   (columns, tie beams, rafters, tiled roofs with a few tiles missing, plank walls, timber racks, barrels, crates, rope).
   By day soft shafts of light fall through the roofs and the gate and dust hangs in them. Built once; update() runs per
   frame and setDay() follows day and night. */
export function buildYard(K) {
  var THREE = K.THREE, world = K.world, keep = K.keep, rnd = K.rnd, V3 = K.V3, mkCanvas = K.mkCanvas, texOf = K.texOf, normalFrom = K.normalFrom;
  var GATE = K.GATE, PI = Math.PI, R = rnd(8080);
  var yard = new THREE.Group(); world.add(yard);
  function rr(a, b) { return a + (b - a) * R(); }

  /* ================= textures ================= */
  // draw a colour canvas and a height canvas together, return the map and its normal map
  function pair(w, h, draw, k) {
    var c = mkCanvas(w, h), hc = mkCanvas(w, h), g = c.getContext("2d"), gh = hc.getContext("2d", { willReadFrequently: true });
    draw(g, gh, w, h);
    var t = texOf(c, true, true), n = normalFrom(hc, k || 3); n.wrapS = n.wrapT = THREE.RepeatWrapping;
    return { map: t, nrm: n };
  }
  // barrel tiles: cover tiles in ridges down the slope, pan tiles in the channels, each course overlapping the next
  var TILE = pair(512, 512, function (g, gh, w, h) {
    var P = 64, rows = 8, r = rnd(11);
    g.fillStyle = "#3b3f45"; g.fillRect(0, 0, w, h); gh.fillStyle = "#000"; gh.fillRect(0, 0, w, h);
    for (var x = 0; x < w; x++) {
      var ph = (x % P) / P, cover = Math.max(0, Math.cos((ph - 0.5) * PI * 2.6)), pan = 0.45 - 0.35 * Math.cos(ph * PI * 2);
      var hgt = Math.max(cover * 0.95, pan * 0.5), v = Math.round(hgt * 200);
      gh.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; gh.fillRect(x, 0, 1, h);
      var l = 46 + cover * 34 - (1 - cover) * 6; g.fillStyle = "rgb(" + (l * 0.92 | 0) + "," + (l * 0.97 | 0) + "," + (l * 1.06 | 0) + ")"; g.fillRect(x, 0, 1, h);
    }
    for (var y = 0; y < h; y += h / rows) {   // course lines: each tile overlaps the one below it
      var gr = g.createLinearGradient(0, y, 0, y + h / rows); gr.addColorStop(0, "rgba(0,0,0,.35)"); gr.addColorStop(0.18, "rgba(0,0,0,0)"); gr.addColorStop(0.9, "rgba(255,255,255,.05)"); gr.addColorStop(1, "rgba(0,0,0,.25)");
      g.fillStyle = gr; g.fillRect(0, y, w, h / rows);
      gh.fillStyle = "rgba(0,0,0,.5)"; gh.fillRect(0, y, w, 3);
    }
    for (var i = 0; i < 260; i++) { g.fillStyle = "rgba(" + (r() < 0.6 ? "70,80,60," : "20,18,16,") + (0.05 + r() * 0.12) + ")"; g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 10, 0, 7); g.fill(); }   // lichen and soot
  }, 4);
  // deck and wall planks: grain, knots, dark gaps between boards
  function planks(seed, base, gap) {
    return pair(512, 512, function (g, gh, w, h) {
      var r = rnd(seed), B = 64;
      gh.fillStyle = "#909090"; gh.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += B) {
        var tone = 0.82 + r() * 0.3; g.fillStyle = "rgb(" + (base[0] * tone | 0) + "," + (base[1] * tone | 0) + "," + (base[2] * tone | 0) + ")"; g.fillRect(0, y, w, B);
        for (var k = 0; k < 40; k++) { g.fillStyle = "rgba(" + (r() < 0.5 ? "0,0,0," : "255,230,200,") + (0.04 + r() * 0.08) + ")"; g.fillRect(0, y + r() * B, w, 1 + r() * 2); }
        var joint = r() * w; g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(joint, y, 3, B); gh.fillStyle = "#303030"; gh.fillRect(joint, y, 3, B);
        if (r() < 0.6) { var kx = r() * w, ky = y + B * (0.3 + r() * 0.4); g.fillStyle = "rgba(40,22,10,.55)"; g.beginPath(); g.ellipse(kx, ky, 6 + r() * 5, 3 + r() * 2, 0, 0, 7); g.fill(); }
        g.fillStyle = "rgba(0,0,0," + gap + ")"; g.fillRect(0, y, w, 4); gh.fillStyle = "#000"; gh.fillRect(0, y, w, 4);
      }
    }, 2.5);
  }
  var DECK = planks(31, [118, 86, 58], 0.75), WALLP = planks(47, [92, 64, 44], 0.9);
  // weathered lime plaster with damp at the foot and soot under the eaves
  var PLAS = pair(512, 512, function (g, gh, w, h) {
    var r = rnd(5); g.fillStyle = "#d6cdbd"; g.fillRect(0, 0, w, h); gh.fillStyle = "#808080"; gh.fillRect(0, 0, w, h);
    for (var i = 0; i < 900; i++) { var x = r() * w, y = r() * h, s = 2 + r() * 26; g.fillStyle = "rgba(" + (r() < 0.6 ? "90,78,62," : "250,246,236,") + (0.03 + r() * 0.06) + ")"; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); gh.fillStyle = "rgba(" + (r() < 0.5 ? "0,0,0," : "255,255,255,") + "0.08)"; gh.beginPath(); gh.arc(x, y, s * 0.6, 0, 7); gh.fill(); }
    var gd = g.createLinearGradient(0, h, 0, h * 0.7); gd.addColorStop(0, "rgba(60,52,40,.45)"); gd.addColorStop(1, "rgba(60,52,40,0)"); g.fillStyle = gd; g.fillRect(0, 0, w, h);
    var gs = g.createLinearGradient(0, 0, 0, h * 0.2); gs.addColorStop(0, "rgba(20,16,12,.4)"); gs.addColorStop(1, "rgba(20,16,12,0)"); g.fillStyle = gs; g.fillRect(0, 0, w, h);
  }, 1.5);
  // vermilion lacquer, worn to the wood at the edges and at hand height
  var LACQ = pair(256, 512, function (g, gh, w, h) {
    var r = rnd(9); g.fillStyle = "#8f2616"; g.fillRect(0, 0, w, h); gh.fillStyle = "#a0a0a0"; gh.fillRect(0, 0, w, h);
    for (var i = 0; i < 70; i++) { g.fillStyle = "rgba(0,0,0," + (0.03 + r() * 0.05) + ")"; g.fillRect(r() * w, 0, 1 + r() * 2, h); }
    for (i = 0; i < 140; i++) { var x = r() * w, y = r() * h, s = 2 + r() * 9; g.fillStyle = "rgba(" + (r() < 0.7 ? "64,34,20," : "180,70,40,") + (0.25 + r() * 0.35) + ")"; g.beginPath(); g.ellipse(x, y, s, s * (1 + r() * 3), 0, 0, 7); g.fill(); gh.fillStyle = "rgba(0,0,0,.3)"; gh.beginPath(); gh.ellipse(x, y, s, s * 2, 0, 0, 7); gh.fill(); }
  }, 1.2);
  // the painted beam band: blue and green with gold lines, the way gate halls are painted under the eaves
  var BAND = pair(1024, 128, function (g, gh, w, h) {
    g.fillStyle = "#1f4a52"; g.fillRect(0, 0, w, h); gh.fillStyle = "#808080"; gh.fillRect(0, 0, w, h);
    g.fillStyle = "#2e6b5a"; g.fillRect(0, h * 0.2, w, h * 0.6);
    for (var x = 0; x < w; x += 128) {
      g.fillStyle = "#d8b25a"; g.fillRect(x, h * 0.18, 128, 4); g.fillRect(x, h * 0.78, 128, 4);
      g.strokeStyle = "#d8b25a"; g.lineWidth = 3; g.beginPath(); g.ellipse(x + 64, h * 0.5, 40, 20, 0, 0, 7); g.stroke();
      g.fillStyle = "#b8361e"; g.beginPath(); g.ellipse(x + 64, h * 0.5, 22, 11, 0, 0, 7); g.fill();
      g.strokeStyle = "#e9e2cf"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 6, h * 0.3); g.lineTo(x + 18, h * 0.5); g.lineTo(x + 6, h * 0.7); g.stroke();
    }
    g.fillStyle = "rgba(0,0,0,.25)"; for (var i = 0; i < 300; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }, 1);
  // lattice windows: timber lattice over paper; the paper is what glows
  var LAT = (function () {
    var c = mkCanvas(256, 256), g = c.getContext("2d"), e = mkCanvas(256, 256), ge = e.getContext("2d");
    g.fillStyle = "#e9dfc6"; g.fillRect(0, 0, 256, 256); ge.fillStyle = "#fff"; ge.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#3a2214"; ge.strokeStyle = "#000"; [g, ge].forEach(function (x) {
      x.lineWidth = 10; x.strokeRect(5, 5, 246, 246); x.lineWidth = 6;
      for (var i = 1; i < 6; i++) { x.beginPath(); x.moveTo(i * 256 / 6, 0); x.lineTo(i * 256 / 6, 256); x.stroke(); x.beginPath(); x.moveTo(0, i * 256 / 6); x.lineTo(256, i * 256 / 6); x.stroke(); }
      x.lineWidth = 4; for (i = 0; i < 6; i++) for (var j = 0; j < 6; j++) if ((i + j) % 2) { x.beginPath(); x.moveTo(i * 256 / 6, j * 256 / 6); x.lineTo((i + 1) * 256 / 6, (j + 1) * 256 / 6); x.stroke(); }
    });
    return { map: texOf(c, true, true), em: texOf(e, true, true) };
  })();

  /* ================= materials ================= */
  function M(o) { return keep(new THREE.MeshStandardMaterial(o)); }
  var mat = {
    tile: M({ map: TILE.map, normalMap: TILE.nrm, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.55, metalness: 0.05 }),
    soffit: M({ map: WALLP.map, color: 0x8a6a50, roughness: 0.85 }),
    deck: M({ map: DECK.map, normalMap: DECK.nrm, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.82 }),
    planks: M({ map: WALLP.map, normalMap: WALLP.nrm, roughness: 0.86 }),
    plaster: M({ map: PLAS.map, normalMap: PLAS.nrm, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.95 }),
    lacq: M({ map: LACQ.map, normalMap: LACQ.nrm, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.42, metalness: 0.02 }),
    band: M({ map: BAND.map, roughness: 0.6 }),
    stone: M({ map: K.stoneTex, color: 0xa09484, roughness: 0.92 }),
    timber: M({ map: K.woodTex, color: 0x9a7a60, roughness: 0.78 }),
    dark: M({ map: K.woodTex, color: 0x4a3426, roughness: 0.8 }),
    iron: M({ color: 0x2a2624, roughness: 0.5, metalness: 0.7 }),
    rope: M({ color: 0x8a7050, roughness: 0.95 }),
    lattice: M({ map: LAT.map, emissive: new THREE.Color(1.0, 0.6, 0.3), emissiveMap: LAT.em, emissiveIntensity: 0.9, roughness: 0.8 }),
  };
  function rep(t, x, y) { var c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; keep(c); return c; }

  /* ================= building helpers ================= */
  function mesh(g, m, x, y, z, parent) { var e = new THREE.Mesh(keep(g), m); e.position.set(x || 0, y || 0, z || 0); (parent || yard).add(e); return e; }
  // a box whose texture keeps its scale whatever its size (1 texture repeat per `s` units)
  function box(w, h, d, m, x, y, z, s, parent) {
    var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], k = 1 / (s || 4);
    for (var f = 0; f < 6; f++) for (var q = 0; q < 4; q++) { var i = f * 4 + q; uv.setXY(i, uv.getX(i) * dims[f][0] * k, uv.getY(i) * dims[f][1] * k); }
    return mesh(g, m, x, y, z, parent);
  }
  function cyl(r1, r2, h, m, x, y, z, seg, parent) { return mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 20), m, x, y, z, parent); }
  // many boxes as one geometry: [w, h, d, x, y, z, rotY]
  function boxes(list, m, parent, s) {
    var P = [], N = [], U = [], I = [], base = 0, k = 1 / (s || 4);
    list.forEach(function (b) {
      var g = new THREE.BoxGeometry(b[0], b[1], b[2]); if (b[6]) g.rotateY(b[6]); g.translate(b[3], b[4], b[5]);
      var p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ix = g.index;
      for (var i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(u.getX(i) * Math.max(b[0], b[2]) * k, u.getY(i) * b[1] * k); }
      for (i = 0; i < ix.count; i++) I.push(ix.getX(i) + base);
      base += p.count; g.dispose();
    });
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    return mesh(g, m, 0, 0, 0, parent);
  }
  /* A curved Chinese roof slope: u runs along the eave (width W), v from the ridge (0) down to the eave (D). The slope is
     hollowed, and toward both ends the eave sweeps up. Tiles on top, a plank soffit underneath, rafters, round tile ends
     along the eave and a ridge beam. Built along +z; turn the group to place it. gaps: [u0, u1, v0, v1] holes (missing
     tiles) the light comes through. */
  function roof(W, D, rise, lift, o) {
    o = o || {};
    var G = new THREE.Group(), nu = 40, nv = 14;
    function y(u, v) { var t = v / D, e = Math.abs(u) / (W / 2); return rise * (1 - t) - 0.18 * rise * Math.sin(PI * t) + lift * Math.pow(e, 5) * (0.35 + 0.65 * t * t); }
    function holed(u, v) { return (o.gaps || []).some(function (q) { return u > q[0] && u < q[1] && v > q[2] && v < q[3]; }); }
    [0, 1].forEach(function (under) {
      var P = [], UV = [], I = [];
      for (var j = 0; j <= nv; j++) for (var i = 0; i <= nu; i++) { var u = -W / 2 + (W * i) / nu, v = (D * j) / nv; P.push(u, y(u, v) - (under ? 0.22 : 0), v); UV.push(u / 4, v / 4); }
      for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) {
        var uc = -W / 2 + (W * (i + 0.5)) / nu, vc = (D * (j + 0.5)) / nv; if (holed(uc, vc)) continue;
        var a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        if (under) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d);
      }
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
      mesh(g, under ? mat.soffit : mat.tile, 0, 0, 0, G);
    });
    // rafters under the soffit, round tile ends along the eave, the ridge beam
    var raft = [], ends = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(0.17, 0.17, 0.28, 10).rotateX(PI / 2)), mat.tile, Math.ceil(W / 0.5) + 1), m4 = new THREE.Matrix4(), n = 0;
    for (var u = -W / 2 + 0.4; u < W / 2; u += 0.9) {
      var y0 = y(u, 0.2), y1 = y(u, D - 0.2), len = Math.hypot(D - 0.4, y1 - y0);
      var gR = new THREE.BoxGeometry(0.16, 0.2, len); gR.rotateX(Math.atan2(y0 - y1, D - 0.4)); gR.translate(u, (y0 + y1) / 2 - 0.34, D / 2); raft.push(gR);
    }
    for (u = -W / 2 + 0.25; u <= W / 2 - 0.2 && n < ends.count; u += 0.5) { m4.makeTranslation(u, y(u, D) - 0.02, D + 0.1); ends.setMatrixAt(n++, m4); }
    ends.count = n; G.add(ends);
    var rp = [], ri = [], ru = [], rn = [], base = 0;
    raft.forEach(function (g) { var p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, ix = g.index; for (var i = 0; i < p.count; i++) { rp.push(p.getX(i), p.getY(i), p.getZ(i)); rn.push(nn.getX(i), nn.getY(i), nn.getZ(i)); ru.push(uv.getX(i), uv.getY(i) * 3); } for (i = 0; i < ix.count; i++) ri.push(ix.getX(i) + base); base += p.count; g.dispose(); });
    var rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute("normal", new THREE.Float32BufferAttribute(rn, 3)); rg.setAttribute("uv", new THREE.Float32BufferAttribute(ru, 2)); rg.setIndex(ri);
    mesh(rg, mat.dark, 0, 0, 0, G);
    box(W, 0.7, 0.7, mat.tile, 0, rise + 0.25, 0.1, 2, G);   // ridge
    G.userData.y = y; return G;
  }
  // a column: a stone drum and a lacquered shaft
  function column(x, z, h, r, y0) { cyl(r * 1.45, r * 1.6, 1.1, mat.stone, x, (y0 || 0) + 0.55, z, 16); cyl(r, r * 1.05, h, mat.lacq, x, (y0 || 0) + 1.1 + h / 2, z, 20); }
  // a cluster of brackets (dougong) as box list entries, centred at x, top at y, sticking out along +z from z
  function bracket(list, x, y, z) {
    list.push([0.8, 0.5, 0.8, x, y - 1.45, z + 0.4], [2.2, 0.32, 0.5, x, y - 1.04, z + 0.5], [0.6, 0.36, 0.6, x - 0.85, y - 0.7, z + 0.5], [0.6, 0.36, 0.6, x + 0.85, y - 0.7, z + 0.5], [0.6, 0.36, 0.6, x, y - 0.7, z + 0.9]);
    list.push([3.0, 0.3, 0.5, x, y - 0.38, z + 0.7], [0.5, 0.3, 1.9, x, y - 0.38, z + 1.2], [3.6, 0.26, 0.4, x, y - 0.1, z + 1.1]);
  }

  /* ================= the gate hall: the inner face of the moon-gate wall ================= */
  var ZF = GATE.z + 0.2;   // the wall's face toward the yard
  // plaster over the stone between the columns, up to the beams; lattice windows in the side bays
  (function () {
    var sh = new THREE.Shape(); sh.moveTo(-56, -1); sh.lineTo(56, -1); sh.lineTo(56, 27.4); sh.lineTo(-56, 27.4); sh.lineTo(-56, -1);
    var ho = new THREE.Path(); ho.absarc(0, GATE.y, GATE.r + 0.3, 0, PI * 2, true); sh.holes.push(ho);
    var m = mat.plaster.clone(); m.map = rep(PLAS.map, 1 / 9, 1 / 9); m.normalMap = rep(PLAS.nrm, 1 / 9, 1 / 9); keep(m);
    mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false, curveSegments: 96 }), m, 0, 0, ZF + 0.05);
  })();
  // the stone surround of the moon gate: a thick carved ring and its voussoirs
  var ringG = new THREE.Group(); ringG.position.set(0, GATE.y, ZF + 0.55); yard.add(ringG);
  mesh(new THREE.TorusGeometry(GATE.r + 0.95, 0.75, 14, 120), mat.stone, 0, 0, 0, ringG);
  // the voussoirs: wedge blocks side by side, a continuous band of stone round the opening with fine joints between
  var vous = []; for (var a = 0; a < 28; a++) { var an = (a / 28) * PI * 2; vous.push([(2 * PI * (GATE.r + 1.75)) / 28 - 0.09, 2.0, 0.8, Math.cos(an) * (GATE.r + 1.75), Math.sin(an) * (GATE.r + 1.75), 0.15, 0]); }
  var vm = boxes(vous, mat.stone, ringG, 2); vm.geometry.attributes.position && (function () {   // turn each block to the centre
    var p = vm.geometry.attributes.position, v = V3(0, 0, 0);
    for (var b = 0; b < 28; b++) { var an2 = (b / 28) * PI * 2, c = Math.cos(an2 - PI / 2), s = Math.sin(an2 - PI / 2), cx = Math.cos(an2) * (GATE.r + 1.55), cy = Math.sin(an2) * (GATE.r + 1.55);
      for (var q = b * 24; q < b * 24 + 24; q++) { v.fromBufferAttribute(p, q); var dx = v.x - cx, dy = v.y - cy; p.setXY(q, cx + dx * c - dy * s, cy + dx * s + dy * c); } }
    p.needsUpdate = true; vm.geometry.computeVertexNormals();
  })();
  // columns: one pair flanking the gate, then two more pairs out to the sheds
  [-16.8, 16.8, -27.5, 27.5, -38.5, 38.5].forEach(function (x) { column(x, ZF + 1.6, x * x > 400 ? 23.9 : 25.0, 0.82, x * x > 400 ? 1.1 : 0); });
  // beams: the painted band, the architrave above it, and a lower tie beam
  box(96, 1.5, 1.2, mat.band, 0, 26.7, ZF + 1.6, 12).material = (function () { var m = mat.band.clone(); m.map = rep(BAND.map, 9, 1); keep(m); return m; })();
  box(98, 0.9, 1.5, mat.lacq, 0, 27.9, ZF + 1.6, 3); box(96, 0.8, 1.0, mat.lacq, 0, 24.9, ZF + 1.4, 3);
  // brackets along the beam, carrying the porch roof
  var br = []; for (var bx = -46; bx <= 46.1; bx += 3.6) bracket(br, bx, 30.3, ZF + 1.2); boxes(br, mat.dark, yard, 1);
  // lattice windows in the bays beside the gate, with their timber frames
  var LWIN = [];
  [[-22.2, 9.5], [22.2, 9.5], [-33, 9.5], [33, 9.5], [-22.2, 16], [22.2, 16]].forEach(function (w) {
    var pw = w[1] > 12 ? 4.6 : 5.6, ph = w[1] > 12 ? 2.6 : 5.6;
    var m = mat.lattice.clone(); m.map = rep(LAT.map, pw / 2.8, ph / 2.8); m.emissiveMap = rep(LAT.em, pw / 2.8, ph / 2.8); keep(m); LWIN.push(m);
    mesh(new THREE.PlaneGeometry(pw, ph), m, w[0], w[1], ZF + 0.5);
    boxes([[pw + 0.8, 0.4, 0.5, w[0], w[1] + ph / 2 + 0.2, ZF + 0.6], [pw + 0.8, 0.4, 0.5, w[0], w[1] - ph / 2 - 0.2, ZF + 0.6], [0.4, ph, 0.5, w[0] - pw / 2 - 0.2, w[1], ZF + 0.6], [0.4, ph, 0.5, w[0] + pw / 2 + 0.2, w[1], ZF + 0.6]], mat.dark, yard, 1);
  });
  // the porch roof, deep and swept up at the corners, and the upper roof of the gate tower above it
  var porch = roof(104, 8.5, 4.2, 3.6, {}); porch.position.set(0, 27.8, ZF + 0.4); yard.add(porch);
  box(110, 7, 0.6, mat.plaster, 0, 34.5, ZF - 0.2, 8);
  var upper = roof(46, 6.5, 3.6, 3.0, {}); upper.position.set(0, 38.0, ZF - 0.4); yard.add(upper);
  box(40, 5, 3.0, mat.lacq, 0, 39.5, ZF - 2.2, 4);
  // a name board over the gate: gold characters on lacquer
  (function () {
    var c = mkCanvas(512, 160), g = c.getContext("2d"); g.fillStyle = "#1c2a32"; g.fillRect(0, 0, 512, 160); g.strokeStyle = "#c9a04a"; g.lineWidth = 10; g.strokeRect(8, 8, 496, 144);
    g.fillStyle = "#e0b85a"; g.font = "bold 104px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("船 塢 門", 256, 86);
    mesh(new THREE.PlaneGeometry(8.6, 2.7), keep(new THREE.MeshStandardMaterial({ map: texOf(c, true, false), roughness: 0.5, metalness: 0.2 })), 0, 26.7, ZF + 2.25);
  })();
  // lanterns under the porch eave
  var LAMPS = [], lampG = new THREE.Group(); yard.add(lampG);
  [-30, -20, 20, 30, -40, 40].forEach(function (x) {
    var ly = 24.6, lz = ZF + 6.6;
    cyl(0.04, 0.04, 2.6, mat.rope, x, ly + 1.7, lz, 4, lampG);
    var l = new THREE.Mesh(K.lanternGeo, K.lanternMat); l.position.set(x, ly, lz); l.scale.setScalar(2.4); lampG.add(l);
    cyl(0.32, 0.4, 0.24, mat.timber, x, ly + 0.86, lz, 12, lampG); cyl(0.4, 0.32, 0.24, mat.timber, x, ly - 0.86, lz, 12, lampG);
    LAMPS.push(K.glow(0xff5a22, 7, x, ly, lz, 0.5, lampG));
  });

  /* ================= the ship sheds down both sides ================= */
  var ZS = [12, 1, -10, -21, -32], SHAFTS = [];   // bays, from the front to the gate; where light comes through the roofs
  [-1, 1].forEach(function (s) {
    var xi = 22.6 * s, xo = 41 * s;
    // decking over the stone quay and under the shed
    var dk = box(22, 0.5, 84, mat.deck, 32 * s, 1.35, -6, 1); dk.material = (function () { var m = mat.deck.clone(); m.map = rep(DECK.map, 5.5, 21); m.normalMap = rep(DECK.nrm, 5.5, 21); keep(m); return m; })();
    box(0.6, 0.7, 84, mat.dark, 21.2 * s, 1.25, -6, 1);   // the fender along the quay edge
    // columns and tie beams
    ZS.forEach(function (z) { column(xi, z, 12.4, 0.62, 1.6); column(xo, z, 16.4, 0.62, 1.6); });
    box(0.9, 0.9, 50, mat.lacq, xi, 15.1, -10, 3); box(0.9, 0.9, 50, mat.lacq, xo, 19.1, -10, 3);
    ZS.forEach(function (z) { var tb = box(Math.hypot(18.4, 4), 0.7, 0.7, mat.dark, (xi + xo) / 2, 17.0, z, 2); tb.rotation.z = s * Math.atan2(4, 18.4); });
    // the plank back wall, with light coming through its joints
    var pw = box(0.3, 18, 50, mat.planks, (Math.abs(xo) + 1.4) * s, 10.6, -10, 2); pw.material = (function () { var m = mat.planks.clone(); m.map = rep(WALLP.map, 12, 4.5); m.normalMap = rep(WALLP.nrm, 12, 4.5); keep(m); return m; })();
    // the shed roof: sloping down toward the water, swept up at the front, a few tiles gone
    var GAPS = [[-8, -5.2, 6, 9.5], [6, 8.6, 9, 12], [16, 18.4, 4, 7], [-19, -16.8, 10, 13]];
    var sr = roof(54, 21, 6.0, 3.2, { gaps: GAPS });
    sr.rotation.y = s > 0 ? -PI / 2 : PI / 2; sr.position.set((Math.abs(xo) + 1.8) * s, 15.4, -10); yard.add(sr);
    GAPS.forEach(function (q) { var uc = (q[0] + q[1]) / 2, vc = (q[2] + q[3]) / 2; SHAFTS.push([V3((Math.abs(xo) + 1.8 - vc) * s, 15.4 + sr.userData.y(uc, vc), -10 + (s > 0 ? uc : -uc)), s]); });
    // inside the shed: timber racks with planks, barrels, crates, coiled rope, a pulley hanging from the beam
    var rack = [];
    [-28, -16, -4].forEach(function (z) {
      rack.push([0.4, 6, 0.4, (Math.abs(xo) - 2.5) * s, 4.6, z - 3], [0.4, 6, 0.4, (Math.abs(xo) - 2.5) * s, 4.6, z + 3]);
      for (var k = 0; k < 4; k++) rack.push([2.6, 0.18, 7.2, (Math.abs(xo) - 3.2) * s, 2.4 + k * 1.3, z]);
      for (k = 0; k < 9; k++) rack.push([2.4, 0.22, rr(5.5, 6.9), (Math.abs(xo) - 3.2) * s, 2.6 + Math.floor(k / 3) * 1.3 + (k % 3) * 0.24, z + rr(-0.3, 0.3)]);
    });
    boxes(rack, mat.timber, yard, 1.5);
    for (var bi = 0; bi < 7; bi++) { var bx2 = (rr(25, 33)) * s, bz = rr(-36, 8); var bar = cyl(0.62, 0.62, 1.5, mat.timber, bx2, 2.35, bz, 14); boxes([[1.3, 0.12, 1.3, bx2, 1.95, bz], [1.3, 0.12, 1.3, bx2, 2.75, bz]], mat.iron, yard, 1); }
    var cr = []; for (var ci = 0; ci < 9; ci++) { var cs = rr(1.0, 1.9); cr.push([cs, cs * rr(0.6, 1), cs, rr(25, 34) * s, 1.6 + cs * 0.4, rr(-38, 10), rr(0, 1)]); } boxes(cr, mat.planks, yard, 1);
    for (var ri = 0; ri < 3; ri++) { var rz = rr(-30, 6); var coil = mesh(new THREE.TorusGeometry(0.75, 0.22, 8, 26), mat.rope, rr(24, 27) * s, 1.75, rz); coil.rotation.x = PI / 2; mesh(new THREE.TorusGeometry(0.55, 0.2, 8, 22), mat.rope, coil.position.x, 2.1, rz).rotation.x = PI / 2; }
    // red lanterns hung from the inner beam, one in each bay
    ZS.forEach(function (z, zi) { if (zi === 0) return; var lx = (Math.abs(xi) + 0.2) * s;
      cyl(0.04, 0.04, 2.0, mat.rope, lx, 13.8, z + 5.5, 4, lampG);
      var l = new THREE.Mesh(K.lanternGeo, K.lanternMat); l.position.set(lx, 12.3, z + 5.5); l.scale.setScalar(1.9); lampG.add(l);
      LAMPS.push(K.glow(0xff5a22, 5.5, lx, 12.3, z + 5.5, 0.5, lampG)); });
    // bollards at the quay edge with mooring lines to the junk
    [-20, -4, 8].forEach(function (z) { cyl(0.42, 0.5, 1.2, mat.iron, 22.4 * s, 2.15, z, 12); cyl(0.62, 0.62, 0.18, mat.iron, 22.4 * s, 2.8, z, 12); });
  });

  /* ================= daylight: shafts through the gaps and the gate, dust in them ================= */
  var shaftMat = keep(new THREE.ShaderMaterial({
    uniforms: { uDay: K.UDAY, uTime: { value: 0 }, uIn: { value: 1 } },
    vertexShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: "uniform float uDay; uniform float uTime; uniform float uIn; varying vec2 vUv; varying vec3 vN; varying vec3 vV;\n" +
      "void main(){ float edge = pow(abs(dot(normalize(vN), vV)), 2.2); float along = smoothstep(1., .82, vUv.y) * smoothstep(0., .35, vUv.y);\n" +
      " float fl = .82 + .18*sin(uTime*.6 + vUv.y*5. + vUv.x*9.); float a = edge * along * fl * uIn;\n" +
      " vec3 col = mix(vec3(.45,.55,.85)*.10, vec3(1.,.84,.56)*.55, uDay); gl_FragColor = vec4(col*a, 1.); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  }));
  var shafts = new THREE.Group(); yard.add(shafts);
  function shaft(p, dir, len, r0, r1) {
    var g = new THREE.CylinderGeometry(r1, r0, len, 20, 1, true); g.translate(0, -len / 2, 0);
    var m = new THREE.Mesh(keep(g), shaftMat); m.position.copy(p); m.quaternion.setFromUnitVectors(V3(0, -1, 0), dir.clone().normalize()); m.frustumCulled = false; m.renderOrder = 3; shafts.add(m); return m;
  }
  // through the missing tiles of both shed roofs, falling in toward the water
  SHAFTS.forEach(function (q) { shaft(q[0], V3(-0.5 * q[1], -1, 0.14), 26, 1.1, 2.8); });
  // the great beam from the moon gate toward us
  var gateBeam = shaft(V3(0, GATE.y, GATE.z - 2), V3(0, -0.06, 1), 86, GATE.r * 0.95, GATE.r * 1.55);
  // dust: drifting motes, seen where the light is
  var DN = 900, dp = new Float32Array(DN * 3), ds = new Float32Array(DN);
  for (var i = 0; i < DN; i++) { dp[i * 3] = rr(-34, 34); dp[i * 3 + 1] = rr(0.5, 28); dp[i * 3 + 2] = rr(-40, 24); ds[i] = R(); }
  var dg = keep(new THREE.BufferGeometry()); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3)); dg.setAttribute("aS", new THREE.BufferAttribute(ds, 1));
  var dustMat = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDay: K.UDAY, uPx: { value: 1 }, uIn: { value: 1 }, uGate: { value: V3(0, GATE.y, GATE.z) } },
    vertexShader: "attribute float aS; uniform float uTime; uniform float uPx; uniform vec3 uGate; varying float vA;\n" +
      "void main(){ vec3 p = position; p.y = .5 + mod(p.y - .5 + uTime*(.12 + aS*.2), 28.); p.x += sin(uTime*.2 + aS*40.)*1.2; p.z += cos(uTime*.15 + aS*25.)*1.2;\n" +
      " float beam = smoothstep(18., 6., length(p.xy - uGate.xy)); vA = (.25 + .75*beam) * (.4 + .6*fract(aS*7.3 + uTime*.1));\n" +
      " vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uPx*(1.4 + aS*2.2)*(30./-mv.z); }",
    fragmentShader: "uniform float uDay; uniform float uIn; varying float vA; void main(){ vec2 c = gl_PointCoord - .5; float a = smoothstep(.5,.05,length(c))*vA*uIn*(.15 + .85*uDay); gl_FragColor = vec4(mix(vec3(.6,.7,1.), vec3(1.,.88,.66), uDay)*1.6*a, a); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  var dust = new THREE.Points(dg, dustMat); dust.frustumCulled = false; dust.renderOrder = 4; dust.layers.set(2); yard.add(dust);

  /* ================= birds by day: gulls over the harbour, swallows under the gate hall's roof =================
     One instanced mesh. Each bird circles its own centre at its own height and speed, banks into the turn, flaps with
     wings that bend at the wrist, and glides for long stretches between bursts of flapping. Gone at night. */
  var BIRD = (function () {
    // the bird, nose to +z, wings along x: [x, y, z, colour index, wing weight (0 body, 1 wrist, 2 tip)]
    var V = [], push = function (x, y, z, c, w) { V.push([x, y, z, c, w]); };
    function tri(a, b, c) { push.apply(null, a); push.apply(null, b); push.apply(null, c); }
    var nose = [0, 0.02, 0.62, 0, 0], tail = [0, 0.02, -0.55, 0, 0], tl = [-0.1, 0.0, -0.62, 0, 0], tr = [0.1, 0.0, -0.62, 0, 0];
    var bl = [-0.11, 0, 0.05, 0, 0], br = [0.11, 0, 0.05, 0, 0], bt = [0, 0.1, 0.05, 0, 0], bb = [0, -0.08, 0.05, 0, 0];
    tri(nose, bl, bt); tri(nose, bt, br); tri(nose, bb, bl); tri(nose, br, bb);
    tri(bl, tail, bt); tri(bt, tail, br); tri(bl, bb, tail); tri(bb, br, tail); tri(tail, tl, tr);
    [-1, 1].forEach(function (sd) {
      var r0 = [0.08 * sd, 0.02, 0.18, 1, 0], r1 = [0.08 * sd, 0.02, -0.14, 1, 0];
      var w0 = [0.62 * sd, 0.03, 0.12, 1, 1], w1 = [0.62 * sd, 0.03, -0.2, 1, 1];
      var t0 = [1.12 * sd, 0.02, -0.02, 2, 2], t1 = [1.2 * sd, 0.02, -0.3, 2, 2];
      tri(r0, w0, r1); tri(r1, w0, w1); tri(w0, t0, w1); tri(w1, t0, t1);
    });
    var g = new THREE.InstancedBufferGeometry(), P = [], C = [], W = [];
    V.forEach(function (v) { P.push(v[0], v[1], v[2]); C.push(v[3]); W.push(v[4]); });
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("aC", new THREE.Float32BufferAttribute(C, 1)); g.setAttribute("aW", new THREE.Float32BufferAttribute(W, 1));
    // flocks: [centre x, centre z, height, radius, count, scale]; one over each station's view, and swallows in the hall
    var FL = [[10, -190, 34, 46, 6, 2.2], [-92, -158, 30, 30, 4, 2.0], [74, -205, 28, 34, 5, 2.0], [-122, -282, 26, 30, 4, 2.0], [132, -330, 32, 34, 5, 2.1], [-200, -420, 30, 32, 4, 2.0],
      [150, -485, 34, 36, 5, 2.1], [-222, -545, 30, 30, 4, 2.0], [190, -625, 30, 36, 5, 2.1], [-282, -625, 32, 30, 4, 2.0], [0, -720, 48, 70, 7, 2.4], [0, -12, 20, 13, 3, 0.75]];
    var n = FL.reduce(function (a, f) { return a + f[4]; }, 0), aC = new Float32Array(n * 4), aP = new Float32Array(n * 4), k = 0, r = rnd(77);
    FL.forEach(function (f) { for (var i = 0; i < f[4]; i++, k++) {
      aC[k * 4] = f[0] + (r() - 0.5) * f[3] * 0.4; aC[k * 4 + 1] = f[2] + (r() - 0.5) * 6; aC[k * 4 + 2] = f[1] + (r() - 0.5) * f[3] * 0.4; aC[k * 4 + 3] = f[5] * (0.85 + r() * 0.3);
      aP[k * 4] = f[3] * (0.55 + r() * 0.6); aP[k * 4 + 1] = (r() < 0.5 ? -1 : 1) * (0.1 + r() * 0.12) * (f[5] < 1 ? 2.2 : 1); aP[k * 4 + 2] = r() * 100; aP[k * 4 + 3] = r();
    } });
    g.setAttribute("iC", new THREE.InstancedBufferAttribute(aC, 4)); g.setAttribute("iP", new THREE.InstancedBufferAttribute(aP, 4)); g.instanceCount = n;
    var m = keep(new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uDay: K.UDAY, uSun: { value: K.SUND } },
      vertexShader: "attribute float aC; attribute float aW; attribute vec4 iC; attribute vec4 iP; uniform float uTime; uniform float uDay; uniform vec3 uSun; varying vec3 vCol; varying float vV;\n" +
        "void main(){ float t = uTime + iP.z; float th = t*iP.y + iP.z*6.2831; float rad = iP.x*(1. + .12*sin(t*.21 + iP.w*9.));\n" +
        " vec3 c = iC.xyz + vec3(cos(th)*rad, sin(t*.5 + iP.w*7.)*1.6, sin(th)*rad);\n" +
        " vec3 fwd = normalize(vec3(-sin(th), .06*cos(t*.5 + iP.w*7.), cos(th))*sign(iP.y));\n" +
        // flap in bursts, glide between them; the wing folds a little at the wrist on the upstroke
        " float glide = smoothstep(.15, .55, sin(t*.33 + iP.w*12.)); float ph = t*(7.5 + iP.w*2.5); float fl = sin(ph)*(1. - glide*.92);\n" +
        " vec3 p = position; float s = sign(p.x), ax = abs(p.x);\n" +
        " float a1 = fl*.62 + glide*.08, a2 = a1 + fl*.45 - max(0., -cos(ph))*.25*(1. - glide);\n" +
        " if (aW > .5) { float ang = a1; vec2 q = vec2(ax*cos(ang), ax*sin(ang)); if (aW > 1.5) { float L1 = .62; vec2 wr = vec2(L1*cos(a1), L1*sin(a1)); float lx = ax - L1; q = wr + vec2(lx*cos(a2), lx*sin(a2)); } p.x = s*q.x; p.y += q.y; }\n" +
        " p *= iC.w;\n" +
        " vec3 up0 = vec3(0., 1., 0.); vec3 rt = normalize(cross(fwd, up0)); float bank = -sign(iP.y)*.35; vec3 up = normalize(up0*cos(bank) + rt*sin(bank)); rt = normalize(cross(fwd, up));\n" +
        " vec3 w = c + rt*(-p.x) + up*p.y + fwd*p.z;\n" +
        " vec3 base = aC < .5 ? vec3(.93,.93,.9) : aC < 1.5 ? vec3(.62,.66,.7) : vec3(.12,.12,.13);\n" +
        " float lit = .55 + .45*clamp(dot(up, normalize(uSun)), 0., 1.); vCol = base*lit*1.15; vV = uDay;\n" +
        " gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); if (uDay < .02) gl_Position = vec4(2., 2., 2., 1.); }",
      fragmentShader: "varying vec3 vCol; varying float vV; void main(){ if (vV < .5) discard; gl_FragColor = vec4(vCol, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      side: THREE.DoubleSide,
    }));
    var b = new THREE.Mesh(g, m); b.frustumCulled = false; b.layers.set(2); world.add(b);
    return m;
  })();

  return {
    /** per frame: T seconds, hk 0 inside the yard to 1 out in the port (the shafts and dust only belong inside) */
    update: function (T, hk, h) {
      shaftMat.uniforms.uTime.value = T; dustMat.uniforms.uTime.value = T; BIRD.uniforms.uTime.value = T;
      var inside = 1 - Math.min(1, Math.max(0, hk * 1.4)); shaftMat.uniforms.uIn.value = inside; dustMat.uniforms.uIn.value = inside;
      shafts.visible = dust.visible = inside > 0.001;
      if (h) dustMat.uniforms.uPx.value = h / 900;
    },
    /** day (1) or night (0): the lattice paper glows warm at night and bright with daylight behind it; the lanterns dim by day */
    setDay: function (k) {
      LWIN.forEach(function (m) { m.emissive.setRGB(1.0, 0.55 + 0.35 * k, 0.25 + 0.6 * k); m.emissiveIntensity = 0.9 + 0.5 * k; });
      LAMPS.forEach(function (s) { s.material.opacity = 0.5 * (1 - 0.75 * k); });
    },
  };
}
