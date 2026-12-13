// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
import * as THREE from "three";
import { mountDoctor } from "./doctor-scene";

/* Doctor page: the consult (paste an error or code, Doctor's rules answer) and the cabinet (the 21 rules), as two pages
   that the camera moves between. Every answer comes from DOCTOR, the rules layer of packages/doctor, run here. */
export function startDoctorPage(DOCTOR) {
  var __L = [], __T = [];
  function __on(t, n, f, o) { t.addEventListener(n, f, o); __L.push([t, n, f, o]); }
  function __later(f, ms) { var id = window.setTimeout(f, ms); __T.push(id); return id; }
  function __cleanup() { __L.forEach(function (x) { x[0].removeEventListener(x[1], x[2], x[3]); }); __T.forEach(function (id) { clearTimeout(id); }); __L = []; __T = []; }

  var D = DOCTOR, root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var $ = function (id) { return document.getElementById(id); };
  var NUM = "一二三四五六七八九十";
  function cn(n) { return n <= 10 ? NUM[n - 1] : n < 20 ? "十" + NUM[n - 11] : NUM[Math.floor(n / 10) - 1] + "十" + (n % 10 ? NUM[n % 10 - 1] : ""); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // inline code in rule text: `x`, quoted strings and anything that looks like a path, URL or command stays readable
  function rich(s) { return esc(s).replace(/(https?:\/\/[^\s,;)]+)/g, '<code>$1</code>'); }
  var TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  var GH = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.2a6.8 6.8 0 0 0-2.15 13.25c.34.06.47-.15.47-.33v-1.2c-1.9.41-2.3-.8-2.3-.8-.31-.79-.76-1-.76-1-.62-.42.05-.41.05-.41.69.05 1.05.7 1.05.7.61 1.05 1.6.75 1.99.57.06-.44.24-.75.43-.92-1.51-.17-3.1-.76-3.1-3.37 0-.74.27-1.35.7-1.83-.07-.17-.3-.87.07-1.8 0 0 .57-.18 1.87.7a6.5 6.5 0 0 1 3.4 0c1.3-.88 1.87-.7 1.87-.7.37.93.14 1.63.07 1.8.44.48.7 1.09.7 1.83 0 2.62-1.6 3.2-3.11 3.37.24.21.46.62.46 1.25v1.85c0 .18.12.4.47.33A6.8 6.8 0 0 0 8 1.2Z" fill="currentColor"/></svg>';
  var DOC_I = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1.8h5.5L12.5 5v9.2H4z M9.5 1.8V5h3M6 8h4.5M6 10.5h4.5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';
  function srcLabel(u) {
    var m = /github\.com\/([^/]+\/[^/]+)(?:\/(?:blob|tree)\/[^/]+\/(.+))?/.exec(u);
    if (m) return { icon: GH, text: m[1] + (m[2] ? " / " + m[2].split("/").pop() : "") };
    return { icon: DOC_I, text: u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") };
  }
  var ruleIndex = {}; D.RULES.forEach(function (r, i) { ruleIndex[r.id] = i; });

  /* ---------------- the room ---------------- */
  // the room is built after the page has painted; until then (or without WebGL) calls wait in a queue
  var scene = null, queue = [], S = {};
  ["page", "diagnose", "listen", "nod", "hover", "clear", "fadeIn", "fadeOut", "pick"].forEach(function (k) {
    S[k] = function () {
      if (scene) return scene[k].apply(scene, arguments);
      if (queue) queue.push([k, arguments]);
      return k === "fadeOut" ? Promise.resolve() : k === "pick" ? -1 : 0;
    };
  });
  function mount() {
    try { scene = mountDoctor(THREE, $("doc-canvas"), { rules: D.RULES }); } catch (e) { root.classList.add("no-3d"); if (window.console) console.error(e); }
    var q = queue; queue = null;
    if (scene) q.forEach(function (c) { if (c[0] !== "fadeOut" && c[0] !== "pick") scene[c[0]].apply(scene, c[1]); });
  }

  /* ---------------- the consult ---------------- */
  var form = $("dd-form"), input = $("dd-in"), ask = $("dd-ask"), answer = $("dd-answer"), reading = $("dd-reading"), err = $("dd-err"), count = $("dd-count"), chips = $("dd-chips");
  var col = form.closest(".dd-col"), tabs = [].slice.call(document.querySelectorAll(".dd-tab")), mode = "error", drafts = { error: "", code: "" }, timer = 0;
  var CODE_EX = [
    { label: "Solidity asks for ME ID", code: "// SPDX-License-Identifier: MIT\npragma solidity ^0.8.24;\n\ninterface IDid {\n    function kycLevel(address who) external view returns (uint8);\n}\n\ncontract Poll {\n    IDid constant DID = IDid(0x0000000000000000000000000000000000000801);\n\n    function vote(uint256 option) external {\n        require(DID.kycLevel(msg.sender) >= 1, \"no ME ID\");\n    }\n}" },
    { label: "A CosmJS client", code: "import { SigningStargateClient, GasPrice } from \"@cosmjs/stargate\";\n\nconst REST = \"http://118.175.0.247:1317\";\nconst RPC = \"http://118.175.0.247:26657\";\nconst amount = BigInt(1.5 * 1e18); // 1.5 MEC in umec\n\nconst client = await SigningStargateClient.connectWithSigner(RPC, signer, {\n  gasPrice: GasPrice.fromString(\"0.0025umec\"),\n});" },
    { label: "Cargo.toml", code: "[package]\nname = \"poll\"\nversion = \"0.1.0\"\nedition = \"2021\"\n\n[dependencies]\ncosmwasm-std = \"2.1\"\ncosmwasm-me = \"0.1\"\ncw-storage-plus = \"2.0\"" },
  ];
  var ERR_EX = [
    { label: "Mainnet port 1317", ex: D.EXAMPLES[0] }, { label: "18 decimals, not 8", ex: D.EXAMPLES[1] }, { label: "No ME ID, code 111", ex: D.EXAMPLES[2] },
    { label: "Solidity reads ME ID", ex: D.EXAMPLES[3] }, { label: "Not an ME trap", ex: D.EXAMPLES[4] },
  ];
  function drawChips() {
    var list = mode === "code" ? CODE_EX : ERR_EX;
    $("dd-ex-t").textContent = mode === "code" ? "Or try code that hits a trap" : "Or try a real one, captured on ME";
    chips.innerHTML = list.map(function (c, i) { return '<button type="button" class="dd-chip-b" data-ex="' + i + '"><i aria-hidden="true">' + cn(i + 1) + "</i>" + esc(c.label) + "</button>"; }).join("");
  }
  function setMode(m, focus) {
    if (m === mode) return;
    drafts[mode] = input.value; mode = m;
    tabs.forEach(function (t) { var on = t.getAttribute("data-mode") === m; t.setAttribute("aria-selected", on ? "true" : "false"); t.tabIndex = on ? 0 : -1; });
    input.value = drafts[m]; input.placeholder = m === "code" ? "Paste a contract, a config or the code that calls ME." : "Paste the whole error. Doctor reads all of it.";
    $("dd-in-label").textContent = m === "code" ? "Code" : "Error message";
    count.textContent = fmt(input.value.length) + " / " + (m === "code" ? "32,000" : "8,000");
    err.textContent = ""; drawChips(); if (focus) input.focus();
  }
  function fmt(n) { return n.toLocaleString("en-US"); }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { setMode(t.getAttribute("data-mode"), true); });
    t.addEventListener("keydown", function (e) { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { var n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; setMode(n.getAttribute("data-mode")); n.focus(); e.preventDefault(); } });
  });
  var lastNod = 0;
  input.addEventListener("input", function () {
    count.textContent = fmt(input.value.length) + " / " + (mode === "code" ? "32,000" : "8,000"); err.textContent = "";
    var n = performance.now(); if (n - lastNod > 900) { lastNod = n; S.nod(); }
  });
  input.addEventListener("focus", function () { S.listen(true); });
  input.addEventListener("blur", function () { S.listen(false); });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } });
  form.addEventListener("submit", function (e) { e.preventDefault(); submit(); });
  chips.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ex]"); if (!b) return;
    var i = +b.getAttribute("data-ex");
    input.value = mode === "code" ? CODE_EX[i].code : ERR_EX[i].ex.error;
    count.textContent = fmt(input.value.length) + " / " + (mode === "code" ? "32,000" : "8,000");
    submit();
  });

  function submit() {
    var text = input.value;
    var res = mode === "code" ? D.ask("", text) : D.ask(text, "");
    if (res.state === "invalid") {
      err.textContent = mode === "code" ? "Paste some code first." : "Paste an error message first.";
      form.classList.remove("is-shake"); void form.offsetWidth; form.classList.add("is-shake"); input.focus(); return;
    }
    clearTimeout(timer);
    input.blur(); S.listen(false);
    ask.hidden = true; err.textContent = ""; reading.hidden = false; col.classList.add("is-answered");
    answer.hidden = true; answer.classList.remove("is-shown");
    var known = res.state === "answered", idx = known ? ruleIndex[res.diagnosis.rule] : -1;
    answer.innerHTML = render(res, text, idx);
    S.diagnose(idx, text.slice(0, 900), "方");
    timer = __later(function () {
      reading.hidden = true; answer.hidden = false;
      requestAnimationFrame(function () { requestAnimationFrame(function () { answer.classList.add("is-shown"); }); });
      var again = answer.querySelector(".dd-again"); if (again) again.focus({ preventScroll: true });
    }, reduce ? 0 : known ? 1250 : 2300);
  }
  function render(res, text, idx) {
    var one = text.replace(/\s+/g, " ").trim();
    var h = '<div class="dd-case" data-a style="--a:0"><span class="dd-case-l">The case</span><code>' + esc(one.slice(0, 400)) + '</code><button type="button" class="dd-again">Ask again</button></div>';
    if (res.state !== "answered") {
      return h + '<div class="dd-rx dd-panel dd-unknown" data-a style="--a:1"><div class="dd-rx-top"><span class="dd-chip is-mute">unknown</span><span>no rule matched</span></div>' +
        '<h2>No drawer holds this one.</h2><p>Doctor does not guess. This is not one of the 21 ME traps it knows, so the rules have no answer.</p>' +
        "<p>On the live site Doctor then searches ME's own repositories and answers with the sources, or tells you it does not know.</p></div>";
    }
    var d = res.diagnosis, ev = d.evidence && d.evidence[0], findings = res.findings || [];
    h += '<article class="dd-rx dd-panel" data-a style="--a:1"><span class="dd-seal" aria-hidden="true">方</span>' +
      '<div class="dd-rx-top"><span class="dd-chip">' + esc(d.rule) + "</span><span>Drawer " + pad(idx + 1) + ", matched by rule</span></div>" +
      "<h2>" + esc(d.title) + '</h2><p class="dd-rx-cause">' + rich(d.cause) + "</p>" +
      '<h3 class="dd-rx-h">The fix</h3><ul class="dd-fix">' + d.fix.map(function (f) { return "<li>" + TICK + "<span>" + rich(f) + "</span></li>"; }).join("") + "</ul>";
    if (ev) h += '<p class="dd-ev"><b>' + (ev.file ? esc(ev.file) + (ev.line ? ":" + ev.line : "") : "Doctor matched") + "</b> " + esc(ev.text) + "</p>";
    if (d.sources && d.sources.length) h += '<ul class="dd-srcs">' + d.sources.map(function (u) { var s = srcLabel(u); return '<li><a class="dd-src" href="' + esc(u) + '" target="_blank" rel="noreferrer">' + s.icon + "<span>" + esc(s.text) + "</span></a></li>"; }).join("") + "</ul>";
    var also = (d.also || []).filter(function (x) { return x !== d.rule; });
    if (also.length) h += '<p class="dd-also">Also found: ' + also.map(function (x) { return "<b>" + esc(x) + "</b>"; }).join(", ") + (findings.length > 1 ? ". Fix this one first, then ask again." : ".") + "</p>";
    return h + "</article>";
  }
  answer.addEventListener("click", function (e) {
    if (!e.target.closest(".dd-again")) return;
    clearTimeout(timer); answer.hidden = true; answer.classList.remove("is-shown"); reading.hidden = true; ask.hidden = false; col.classList.remove("is-answered"); S.clear(); input.focus(); input.select();
  });
  drawChips();

  /* ---------------- the cabinet ---------------- */
  var list = $("dd-rules"), card = $("dd-card"), picked = -1;
  list.innerHTML = D.RULES.map(function (r, i) { return '<li><button type="button" class="dd-rule" data-rule="' + i + '" aria-pressed="false" aria-describedby="dd-card"><span class="dd-rn" aria-hidden="true">' + cn(i + 1) + '</span><span class="dd-rid">' + esc(r.id) + "</span></button></li>"; }).join("");
  function showRule(i) {
    card.classList.toggle("is-empty", i < 0);
    if (i < 0) { card.innerHTML = '<p class="dd-card-empty">Point at a drawer or a rule to read it.</p>'; return; }
    var r = D.RULES[i];
    card.innerHTML = '<div class="dd-rx-top"><span class="dd-chip">' + esc(r.id) + "</span><span>Drawer " + pad(i + 1) + (r.scan ? ", reads errors and code" : ", reads errors") + "</span></div><h3>" + esc(r.title) + '</h3><p class="dd-card-cause">' + rich(r.cause) + '</p><ul class="dd-fix">' + r.fix.slice(0, 2).map(function (f) { return "<li>" + TICK + "<span>" + rich(f) + "</span></li>"; }).join("") + "</ul>";
  }
  function point(i) { S.hover(i < 0 ? (picked >= 0 ? picked : null) : i); showRule(i < 0 ? picked : i); }
  list.addEventListener("pointerover", function (e) { var b = e.target.closest("[data-rule]"); if (b) point(+b.getAttribute("data-rule")); });
  list.addEventListener("pointerleave", function () { point(-1); });
  list.addEventListener("focusin", function (e) { var b = e.target.closest("[data-rule]"); if (b) point(+b.getAttribute("data-rule")); });
  function toggle(i) {
    picked = picked === i ? -1 : i;
    [].forEach.call(list.querySelectorAll("[data-rule]"), function (x) { x.setAttribute("aria-pressed", +x.getAttribute("data-rule") === picked ? "true" : "false"); });
    point(picked);
  }
  list.addEventListener("click", function (e) { var b = e.target.closest("[data-rule]"); if (b) toggle(+b.getAttribute("data-rule")); });
  // the drawers themselves answer the pointer too
  var cabEl = $("cabinet"), over3d = -1, rq = 0, lastPt = null;
  function pick3d() {
    rq = 0; if (!lastPt || !S.pick) return;
    var i = S.pick(lastPt.x, lastPt.y); cabEl.classList.toggle("is-pointing", i >= 0);
    if (i !== over3d) { over3d = i; point(i); }
  }
  function leave3d() { lastPt = null; cabEl.classList.remove("is-pointing"); if (over3d >= 0) { over3d = -1; point(-1); } }
  cabEl.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    if (e.target.closest(".dd-col")) { if (over3d >= 0) leave3d(); return; }
    lastPt = { x: e.clientX, y: e.clientY }; if (!rq) rq = requestAnimationFrame(pick3d);
  });
  cabEl.addEventListener("pointerleave", leave3d);
  cabEl.addEventListener("click", function (e) {
    if (e.target.closest(".dd-col") || !S.pick) return;
    var i = S.pick(e.clientX, e.clientY); if (i >= 0) toggle(i);
  });

  /* ---------------- the two pages ---------------- */
  var pages = [$("consult"), $("cabinet")], NAMES = ["The consult", "The cabinet"], cur = -1, lock = 0, rail = $("dd-rail");
  rail.innerHTML = pages.map(function (p, i) { return '<button type="button" class="dd-tick" data-go="' + i + '" aria-label="' + NAMES[i] + '"><span class="dd-tick-l">' + NAMES[i] + '</span><i aria-hidden="true"></i></button>'; }).join("");
  rail.addEventListener("click", function (e) { var b = e.target.closest("[data-go]"); if (b) go(+b.getAttribute("data-go")); });
  function inert(el, on) { if (on) el.setAttribute("inert", ""); else el.removeAttribute("inert"); }
  function go(i, instant) {
    i = Math.max(0, Math.min(pages.length - 1, i));
    if (i === cur || (lock > performance.now() && !instant)) return;
    var prev = cur; cur = i;
    var dur = S.page(i, instant || prev < 0) || 0;
    pages.forEach(function (p, k) { inert(p, k !== i); if (k !== i) { p.classList.remove("is-in"); p.classList.remove("is-on"); } });
    var P = pages[i]; P.classList.add("is-on"); P.scrollTop = 0;
    __later(function () { P.classList.add("is-in"); }, instant || prev < 0 || reduce ? 30 : Math.max(200, dur * 0.5));
    lock = performance.now() + (instant || reduce ? 0 : Math.max(700, dur * 0.8));
    [].forEach.call(rail.children, function (b, k) { if (k === i) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    if (i !== 1) { picked = -1; S.hover(null); }
    try { history.replaceState(null, "", i ? "#cabinet" : location.pathname + location.search); } catch (e) {}
  }
  function canScroll(dir) { var P = pages[cur]; return dir > 0 ? P.scrollTop + P.clientHeight < P.scrollHeight - 2 : P.scrollTop > 2; }
  var wheelT = 0, wheelAcc = 0, gestureUsed = false, gestureInner = false;
  __on(window, "wheel", function (e) {
    if (e.ctrlKey) return;
    var now = performance.now(), dir = e.deltaY > 0 ? 1 : -1;
    if (now - wheelT > 170) { wheelAcc = 0; gestureUsed = false; gestureInner = canScroll(dir) || !!e.target.closest(".dd-in"); }
    wheelT = now;
    if (gestureInner || gestureUsed) return;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) > 20) { gestureUsed = true; go(cur + dir); }
  }, { passive: true });
  var ty = null, tInner = false;
  __on(window, "touchstart", function (e) { ty = e.touches[0].clientY; tInner = false; }, { passive: true });
  __on(window, "touchmove", function (e) { if (ty == null) return; var dy = ty - e.touches[0].clientY; if (Math.abs(dy) > 6 && canScroll(dy > 0 ? 1 : -1)) tInner = true; }, { passive: true });
  __on(window, "touchend", function (e) { if (ty == null) return; var dy = ty - e.changedTouches[0].clientY; ty = null; if (!tInner && Math.abs(dy) > 44 && !e.target.closest(".dd-in")) go(cur + (dy > 0 ? 1 : -1)); }, { passive: true });
  __on(window, "keydown", function (e) {
    if (e.target.closest && e.target.closest("textarea, input, [role=tab]")) return;
    var k = e.key;
    if (k === "ArrowDown" || k === "PageDown" || (k === " " && !e.shiftKey)) { if (canScroll(1)) return; e.preventDefault(); go(cur + 1); }
    else if (k === "ArrowUp" || k === "PageUp" || (k === " " && e.shiftKey)) { if (canScroll(-1)) return; e.preventDefault(); go(cur - 1); }
    else if (k === "Home") { e.preventDefault(); go(0); } else if (k === "End") { e.preventDefault(); go(pages.length - 1); }
  });
  __on(window, "hashchange", function () { go(location.hash === "#cabinet" ? 1 : 0); });

  /* ---------------- arriving and leaving ---------------- */
  root.classList.add("dd-deck");
  go(location.hash === "#cabinet" ? 1 : 0, true);
  // the page shows once its fonts are in (or after a moment), then the room is built behind it
  var sheets = [].slice.call(document.querySelectorAll("link[data-font]"));
  function sheetsIn() { return Promise.all(sheets.map(function (l) { return l.media === "all" ? 0 : new Promise(function (r) { l.addEventListener("load", r); l.addEventListener("error", r); }); })); }
  function fontsIn() {
    if (!document.fonts || !document.fonts.load) return 0;
    return Promise.all(['400 52px Archivo', '400 15px Onest', '400 12px "JetBrains Mono"', '600 13px "EB Garamond"', '42px "Ma Shan Zheng"'].map(function (f) { return document.fonts.load(f, /Shan/.test(f) ? "一二三" : "A"); })).catch(function () {});
  }
  var shown = false;
  function show() { if (shown) return; shown = true; requestAnimationFrame(function () { root.classList.add("is-ready"); __later(mount, 60); }); }
  sheetsIn().then(fontsIn).then(show); __later(show, 1600);
  __on(document, "click", function (e) {
    var a = e.target.closest && e.target.closest("a[href='/'], a[href^='/#']");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); root.classList.add("is-leaving");
    S.fadeOut(reduce ? 1 : 420).then(function () { location.href = a.getAttribute("href"); });
  });
  __on(window, "pageshow", function (e) { if (e.persisted) { root.classList.remove("is-leaving"); if (scene) scene.fadeIn(); } });
  window.__doctorPage = { go: go, submit: submit, setMode: setMode, input: input };

  return function () { __cleanup(); if (scene) scene.dispose(); delete window.__doctorPage; document.documentElement.classList.remove("dd-deck", "is-ready", "is-leaving", "no-3d"); };
}
