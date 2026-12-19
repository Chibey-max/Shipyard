// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
import * as THREE from "three";
import { mountDoctor } from "./doctor-scene";
import { dayNight } from "./daynight";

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
  var TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  var GH = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.2a6.8 6.8 0 0 0-2.15 13.25c.34.06.47-.15.47-.33v-1.2c-1.9.41-2.3-.8-2.3-.8-.31-.79-.76-1-.76-1-.62-.42.05-.41.05-.41.69.05 1.05.7 1.05.7.61 1.05 1.6.75 1.99.57.06-.44.24-.75.43-.92-1.51-.17-3.1-.76-3.1-3.37 0-.74.27-1.35.7-1.83-.07-.17-.3-.87.07-1.8 0 0 .57-.18 1.87.7a6.5 6.5 0 0 1 3.4 0c1.3-.88 1.87-.7 1.87-.7.37.93.14 1.63.07 1.8.44.48.7 1.09.7 1.83 0 2.62-1.6 3.2-3.11 3.37.24.21.46.62.46 1.25v1.85c0 .18.12.4.47.33A6.8 6.8 0 0 0 8 1.2Z" fill="currentColor"/></svg>';
  var DOC_I = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1.8h5.5L12.5 5v9.2H4z M9.5 1.8V5h3M6 8h4.5M6 10.5h4.5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';
  function srcLabel(u) {
    var m = /github\.com\/([^/]+\/[^/]+)(?:\/(?:blob|tree)\/[^/]+\/(.+))?/.exec(u);
    if (m) return { icon: GH, text: m[1] + (m[2] ? " / " + m[2].split("/").pop().replace(/#L(\d+)(?:-L(\d+))?$/, function (_, a, b) { return ":" + a + (b ? "-" + b : ""); }) : "") };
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
  if (typeof dayNight === "function") dayNight(); // the sun and moon switch in the top bar
  function mount() {
    try { scene = mountDoctor(THREE, $("doc-canvas"), { rules: D.RULES, onReady: function () { settle(lift); } }); } catch (e) { root.classList.add("no-3d"); if (window.console) console.error(e); }
    var q = queue; queue = null;
    if (scene) q.forEach(function (c) { if (c[0] !== "fadeOut" && c[0] !== "pick") scene[c[0]].apply(scene, c[1]); });
  }

  /* ---------------- the consult ---------------- */
  // Three ways in, as on the CLI: an error, a transaction hash, or code. Every answer comes from D.consult, which on the
  // site is POST /api/diagnose (the same Doctor API as the CLI, the MCP tool and the bot). If that cannot be reached,
  // Doctor's 21 rules answer here in the browser and the answer says so.
  var form = $("dd-form"), input = $("dd-in"), ask = $("dd-ask"), answer = $("dd-answer"), reading = $("dd-reading"), stepsEl = $("dd-steps"), err = $("dd-err"), count = $("dd-count"), chips = $("dd-chips");
  var col = form.closest(".dd-col"), tabs = [].slice.call(document.querySelectorAll(".dd-tab")), mode = "error", drafts = { error: "", tx: "", code: "" }, timer = 0, seq = 0;
  var LIMIT = { error: 8000, tx: 66, code: 32000 };
  var CODE_EX = [
    { label: "Solidity asks for ME ID", code: "// SPDX-License-Identifier: MIT\npragma solidity ^0.8.24;\n\ninterface IDid {\n    function kycLevel(address who) external view returns (uint8);\n}\n\ncontract Poll {\n    IDid constant DID = IDid(0x0000000000000000000000000000000000000801);\n\n    function vote(uint256 option) external {\n        require(DID.kycLevel(msg.sender) >= 1, \"no ME ID\");\n    }\n}" },
    { label: "A CosmJS client", code: "import { SigningStargateClient, GasPrice } from \"@cosmjs/stargate\";\n\nconst REST = \"http://118.175.0.247:1317\";\nconst RPC = \"http://118.175.0.247:26657\";\nconst amount = BigInt(1.5 * 1e18); // 1.5 MEC in umec\n\nconst client = await SigningStargateClient.connectWithSigner(RPC, signer, {\n  gasPrice: GasPrice.fromString(\"0.0025umec\"),\n});" },
    { label: "Cargo.toml", code: "[package]\nname = \"poll\"\nversion = \"0.1.0\"\nedition = \"2021\"\n\n[dependencies]\ncosmwasm-std = \"2.1\"\ncosmwasm-me = \"0.1\"\ncw-storage-plus = \"2.0\"" },
  ];
  var ERR_EX = [
    { label: "Mainnet port 1317", ex: D.EXAMPLES[0] }, { label: "18 decimals, not 8", ex: D.EXAMPLES[1] }, { label: "No ME ID, code 111", ex: D.EXAMPLES[2] },
    { label: "Solidity reads ME ID", ex: D.EXAMPLES[3] }, { label: "Not one of the 21 rules", ex: D.EXAMPLES[4] },
  ];
  // transactions from Shipyard's own testnet runs (evidence/second-wallet-dec12.md), and one hash ME never saw
  var TX_EX = [
    { label: "A refused join, code 5", tx: "8DE10B81725E8C41AB1DDB886F35224CB8F0A12C8FF75D58F9BF18A4F6E06894" },
    { label: "A vote that went through", tx: "D2FE053C76F29E5B50F420164C28ED2D0C40467DB9C5BC77937A04200131528C" },
    { label: "A hash ME never saw", tx: "0x5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed" },
  ];
  var MODES = {
    error: { label: "Error message", ph: "Paste the whole error. Doctor reads all of it.", ex: "Or try a real one, captured on ME", list: ERR_EX },
    tx: { label: "Transaction hash", ph: "Paste a transaction hash from ME testnet, with or without 0x.", ex: "Or try a transaction from our testnet runs", list: TX_EX },
    code: { label: "Code", ph: "Paste a contract, a config or the code that calls ME.", ex: "Or try code that hits a trap", list: CODE_EX },
  };
  var PLAN = {
    error: ["Rules checked", "ME testnet read", "ME repositories searched", "Answer written"],
    code: ["Rules checked", "ME testnet read", "ME repositories searched", "Answer written"],
    tx: ["Transaction read from ME testnet", "Rules checked", "ME repositories searched", "Answer written"],
  };
  function fmt(n) { return n.toLocaleString("en-US"); }
  function counter() { count.textContent = fmt(input.value.length) + " / " + fmt(LIMIT[mode]); }
  function drawChips() {
    var M = MODES[mode];
    $("dd-ex-t").textContent = M.ex;
    chips.innerHTML = M.list.map(function (c, i) { return '<button type="button" class="dd-chip-b" data-ex="' + i + '"><i aria-hidden="true">' + cn(i + 1) + "</i>" + esc(c.label) + "</button>"; }).join("");
  }
  function setMode(m, focus) {
    if (m === mode || !MODES[m]) return;
    drafts[mode] = input.value; mode = m;
    tabs.forEach(function (t) { var on = t.getAttribute("data-mode") === m; t.setAttribute("aria-selected", on ? "true" : "false"); t.tabIndex = on ? 0 : -1; });
    var M = MODES[m];
    input.value = drafts[m]; input.placeholder = M.ph; input.maxLength = LIMIT[m]; input.classList.toggle("is-tx", m === "tx");
    $("dd-in-label").textContent = M.label;
    counter(); err.textContent = ""; drawChips(); if (focus) input.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { setMode(t.getAttribute("data-mode"), true); });
    t.addEventListener("keydown", function (e) { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { var n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; setMode(n.getAttribute("data-mode")); n.focus(); e.preventDefault(); } });
  });
  var lastNod = 0;
  input.maxLength = LIMIT.error;
  input.addEventListener("input", function () {
    counter(); err.textContent = "";
    var n = performance.now(); if (n - lastNod > 900) { lastNod = n; S.nod(); }
  });
  input.addEventListener("focus", function () { S.listen(true); });
  input.addEventListener("blur", function () { S.listen(false); });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey || mode === "tx")) { e.preventDefault(); submit(); } });
  form.addEventListener("submit", function (e) { e.preventDefault(); submit(); });
  chips.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ex]"); if (!b) return;
    var c = MODES[mode].list[+b.getAttribute("data-ex")];
    input.value = mode === "code" ? c.code : mode === "tx" ? c.tx : c.ex.error;
    counter(); submit();
  });

  // the mock's stand-in for POST /diagnose, and the site's fallback: the rules alone, in the API's shape
  function local(req) {
    if (req.mode === "tx") return { state: "invalid", message: D.consult ? "Doctor could not reach ME testnet to read this hash. Try again in a minute." : "Transaction hashes are read from ME testnet by the live Doctor." };
    var r = D.ask(req.error || "", req.code || ""), input0 = req.error || (req.code || "").slice(0, 400);
    if (r.state === "invalid") return { state: "invalid", message: "Paste an error message first." };
    var steps = [{ label: "Rules checked", status: "done", note: r.state === "answered" ? "matched " + r.diagnosis.rule : "no rule matched" }];
    if (D.consult) steps.push({ label: "ME testnet read", status: "failed", note: "the Doctor API did not answer" }, { label: "ME repositories searched", status: "skipped", note: "with the Doctor API" });
    return r.state === "answered" ? { state: "answered", diagnosis: r.diagnosis, findings: r.findings, facts: [], steps: steps, input: input0, via: "rules" } : { state: "unknown", facts: [], steps: steps, input: input0, via: "rules" };
  }
  function consult(req) {
    if (!D.consult) return Promise.resolve(local(req));
    return D.consult(req).then(null, function () { var r = local(req); r.offline = true; return r; });
  }
  function check(req) {
    if (req.mode === "tx") { var h = req.tx.replace(/^0x/i, ""); return /^[0-9a-fA-F]{64}$/.test(h) ? "" : h ? "A transaction hash is 64 hex characters, with or without 0x." : "Paste a transaction hash first."; }
    if (req.mode === "code") return req.code.trim() ? "" : "Paste some code first.";
    return req.error.trim() ? "" : "Paste an error message first.";
  }
  function shake(msg) { err.textContent = msg; form.classList.remove("is-shake"); void form.offsetWidth; form.classList.add("is-shake"); input.focus(); }
  var MARK = { done: TICK, failed: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>', skipped: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>' };
  function stepsHtml(list) {
    return list.map(function (s) {
      return '<li class="dd-step is-' + s.status + '"><span class="dd-step-m">' + (MARK[s.status] || "<i></i>") + "</span><span>" + esc(s.label) + (s.note ? '<em>' + esc(s.note) + "</em>" : "") + "</span></li>";
    }).join("");
  }
  function back() {
    seq++; clearTimeout(timer); answer.hidden = true; answer.classList.remove("is-shown"); reading.hidden = true; ask.hidden = false; col.classList.remove("is-answered"); S.listen(false); S.clear();
  }

  function submit() {
    var text = input.value, m = mode;
    var req = m === "tx" ? { mode: "tx", tx: text.trim() } : m === "code" ? { mode: "code", code: text } : { mode: "error", error: text };
    var bad = check(req);
    if (bad) { shake(bad); return; }
    var my = ++seq, waiting = true;
    clearTimeout(timer);
    input.blur();
    ask.hidden = true; err.textContent = ""; answer.hidden = true; answer.classList.remove("is-shown"); answer.innerHTML = "";
    $("dd-reading-t").textContent = "Doctor is reading the case";
    stepsEl.innerHTML = stepsHtml(PLAN[m].map(function (l, i) { return { label: l, status: i ? "wait" : "now" }; }));
    reading.hidden = false; col.classList.add("is-answered");
    // while the answer is on its way he listens over the case and nods now and then
    S.clear(); S.listen(true);
    (function nod() { if (!waiting || my !== seq) return; S.nod(); __later(nod, 1100); })();
    consult(req).then(function (res) {
      if (my !== seq) return;
      waiting = false; S.listen(false);
      if (!res || res.state === "invalid") { back(); shake((res && res.message) || "Doctor could not read that."); return; }
      var d = res.diagnosis, known = res.state === "answered" && d && d.rule != null && ruleIndex[d.rule] != null, idx = known ? ruleIndex[d.rule] : -1;
      if (res.steps) { stepsEl.innerHTML = stepsHtml(res.steps); $("dd-reading-t").textContent = known ? "Matched by rule" : res.state === "answered" ? "Answered from ME's code and docs" : "Doctor has read the case"; }
      answer.innerHTML = render(res, text, idx, m);
      S.diagnose(idx, String(res.input || text).slice(0, 900), known ? "方" : "");
      timer = __later(function () {
        reading.hidden = true; answer.hidden = false;
        requestAnimationFrame(function () { requestAnimationFrame(function () { answer.classList.add("is-shown"); }); });
        var again = answer.querySelector(".dd-again"); if (again) again.focus({ preventScroll: true });
      }, reduce ? 0 : known ? 1250 : res.steps ? 2300 : 1400);
    });
  }

  // text from the rules and the API: `code` spans, and URLs, stay readable
  function rich(s) {
    return String(s).split("`").map(function (p, i) { return i % 2 ? "<code>" + esc(p) + "</code>" : esc(p).replace(/(https?:\/\/[^\s,;)]+)/g, "<code>$1</code>"); }).join("");
  }
  function cliLine(m, text, res) {
    if (m === "tx") return "shipyard doctor --tx " + String(res.input && /^[0-9A-F]{64}$/i.test(res.input) ? res.input : text.trim().replace(/^0x/i, ""));
    if (m === "code") return "shipyard doctor .";
    var one = text.replace(/\s+/g, " ").trim();
    return 'shipyard doctor "' + (one.length > 90 ? one.slice(0, 90) + "..." : one).replace(/(["\\$`])/g, "\\$1") + '"';
  }
  function factsHtml(facts) {
    if (!facts || !facts.length) return "";
    return '<h3 class="dd-rx-h">Chain facts used</h3><dl class="dd-kv">' + facts.map(function (f) { return "<div><dt>" + esc(f.label) + "</dt><dd>" + esc(f.value) + "</dd></div>"; }).join("") + "</dl>";
  }
  function tail(res, m, text, fb) {
    var h = factsHtml(res.facts);
    if (res.steps && res.steps.length) h += '<details class="dd-how"><summary>How Doctor answered</summary><ol class="dd-steps">' + stepsHtml(res.steps) + "</ol></details>";
    if (res.offline) h += '<p class="dd-off">The Doctor API did not answer, so this came from the 21 rules running in your browser.</p>';
    var line = cliLine(m, text, res);
    h += '<div class="dd-term"><span aria-hidden="true">$</span><code>' + esc(line) + '</code><button type="button" class="dd-copy" data-copy="' + esc(line) + '">Copy</button></div>';
    if (fb) h += '<div class="dd-fb" data-q="' + esc(text.replace(/\s+/g, " ").trim().slice(0, 600)) + '"><span>Did this fix it?</span><button type="button" data-fb="yes">Yes</button><button type="button" data-fb="no">No</button></div>';
    return h;
  }
  function render(res, text, idx, m) {
    var one = text.replace(/\s+/g, " ").trim();
    var h = '<div class="dd-case" data-a style="--a:0"><span class="dd-case-l">The case</span><code>' + esc(one.slice(0, 400)) + '</code><button type="button" class="dd-again">Ask again</button></div>';
    var open = function (cls, chip, note, mute) { return '<article class="dd-rx dd-panel ' + cls + '" data-a style="--a:1"><div class="dd-rx-top"><span class="dd-chip' + (mute ? " is-mute" : "") + '">' + esc(chip) + "</span><span>" + esc(note) + "</span></div>"; };
    if (res.state === "busy") {
      return h + open("dd-unknown", "busy", "the free AI budget is used up", true) + "<h2>Doctor is busy. Try again in a minute.</h2><p>The rules still answer the 21 known traps at once. This one needs the AI step, and its free allowance for this minute is spent.</p></article>";
    }
    if (res.state === "tx_not_found") {
      return h + open("dd-unknown", "not found", "read from ME testnet", true) + "<h2>ME testnet has no transaction with this hash.</h2><p>Check that it came from ME testnet and not mainnet, and that it was sent: a transaction that failed before broadcast has no hash on chain. Paste the error your app showed instead.</p>" + '<p class="dd-ev"><b>Hash</b> ' + esc(res.input || text.trim()) + "</p></article>";
    }
    if (res.state === "tx_ok") {
      return h + open("", "success", "read from ME testnet") + '<span class="dd-seal is-ok" aria-hidden="true">安</span><h2>This transaction went through.</h2><p class="dd-rx-cause">Nothing to fix on chain. If your app still shows an error, paste that error and Doctor reads it.</p>' + factsHtml(res.facts) +
        (res.explorer ? '<ul class="dd-srcs"><li><a class="dd-src" href="' + esc(res.explorer) + '" target="_blank" rel="noreferrer">' + DOC_I + "<span>Open in the ME explorer</span></a></li></ul>" : "") + tail({ steps: res.steps }, m, text, false) + "</article>";
    }
    if (res.state !== "answered") {
      var api = res.via === "api";
      return h + open("dd-unknown", "not sure", api ? "searched ME's code and docs" : "no rule matched", true) +
        "<h2>Doctor is not sure, so it does not guess.</h2><p>" + (api ? "No rule matched, and ME's own code and docs did not cover this closely enough to answer with sources." : "This is not one of the 21 ME traps Doctor knows, so the rules have no answer.") + "</p>" +
        "<p>What it does know is below. Paste the full error with the lines around it, or open an issue so a rule can be added.</p>" + tail(res, m, text, true) + "</article>";
    }
    var d = res.diagnosis, ev = d.evidence && d.evidence[0], findings = res.findings || [], byRule = idx >= 0;
    h += '<article class="dd-rx dd-panel" data-a style="--a:1">' + (byRule ? '<span class="dd-seal" aria-hidden="true">方</span>' : "") +
      '<div class="dd-rx-top"><span class="dd-chip">' + esc(byRule ? "Rule: " + d.rule : "Sources") + "</span><span>" + (byRule ? "Drawer " + pad(idx + 1) + ", matched by rule" : "Answered from ME's code and docs") + "</span></div>" +
      "<h2>" + esc(d.title || "From ME's code and docs") + '</h2><p class="dd-rx-cause">' + rich(d.cause) + "</p>" +
      '<h3 class="dd-rx-h">The fix</h3><ol class="dd-fix">' + d.fix.map(function (f) { return "<li>" + TICK + "<span>" + rich(f) + "</span></li>"; }).join("") + "</ol>";
    if (ev) h += '<p class="dd-ev"><b>' + (ev.file ? esc(ev.file) + (ev.line ? ":" + ev.line : "") : "Doctor matched") + "</b> " + esc(ev.text) + "</p>";
    if (d.sources && d.sources.length) h += '<h3 class="dd-rx-h">Sources</h3><ul class="dd-srcs">' + d.sources.map(function (u) { var s = srcLabel(u); return '<li><a class="dd-src" href="' + esc(u) + '" target="_blank" rel="noreferrer">' + s.icon + "<span>" + esc(s.text) + "</span></a></li>"; }).join("") + "</ul>";
    var also = (d.also || []).filter(function (x) { return x !== d.rule; });
    if (also.length) h += '<p class="dd-also">Also found: ' + also.map(function (x) { return "<b>" + esc(x) + "</b>"; }).join(", ") + (findings.length > 1 ? ". Fix this one first, then ask again." : ".") + "</p>";
    return h + tail(res, m, text, true) + "</article>";
  }
  var ISSUE = "https://github.com/Chibey-max/Shipyard/issues/new";
  answer.addEventListener("click", function (e) {
    if (e.target.closest(".dd-again")) { back(); input.focus(); input.select(); return; }
    var cp = e.target.closest(".dd-copy");
    if (cp) {
      var done = function () { cp.textContent = "Copied"; __later(function () { cp.textContent = "Copy"; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(cp.getAttribute("data-copy")).then(done, function () {}); return;
    }
    var fb = e.target.closest("[data-fb]");
    if (fb) {
      var box = fb.closest(".dd-fb"), q = box.getAttribute("data-q") || "";
      box.innerHTML = fb.getAttribute("data-fb") === "yes"
        ? "<span>Good. The same answer comes from <code>shipyard doctor</code>, the MCP tool and the bot.</span>"
        : '<span>Then Doctor should learn this one.</span><a href="' + esc(ISSUE + "?title=" + encodeURIComponent("Doctor: a case it missed") + "&body=" + encodeURIComponent("The error:\n\n```\n" + q + "\n```\n\nWhat fixed it, if you found out:\n")) + '" target="_blank" rel="noreferrer">Open an issue with this case</a>';
    }
  });
  drawChips();

  /* ---------------- how Doctor knows ME: the live index ---------------- */
  if (D.health) D.health().then(function (h) {
    if (!h || !h.index || !h.index.files) return;
    var el = $("dd-index"), when = h.index.builtAt ? new Date(h.index.builtAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "";
    el.innerHTML = "Searches <b>" + fmt(h.index.files) + "</b> files of ME&#39;s code and docs: me-hub, ME&#39;s ethermint fork, me-docs, the JS and Python SDKs and openroll" + (when ? ", rebuilt <b>" + esc(when) + "</b>" : "") + ".";
    el.hidden = false;
  }, function () {});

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
  card.addEventListener("click", function (e) { if (picked >= 0 && !e.target.closest("a") && window.matchMedia("(max-width: 63.99rem)").matches) toggle(picked); });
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
    if (typeof marks === "function" && edge) marks();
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
  // on a phone the two pages sit side by side: a swipe left opens the cabinet, a swipe right goes back, and an up or down
  // swipe only scrolls the page it is on
  var sideways = window.matchMedia("(max-width: 63.99rem)"), tx = null;
  __on(window, "touchstart", function (e) { tx = e.touches[0].clientX; }, { passive: true });
  // a sideways move belongs to the page, never to the browser's back gesture
  __on(window, "touchmove", function (e) { if (!sideways.matches || tx == null || ty == null || e.touches.length !== 1) return; var t = e.touches[0]; if (Math.abs(t.clientX - tx) > Math.abs(t.clientY - ty) && e.cancelable) e.preventDefault(); }, { passive: false });
  __on(window, "touchend", function (e) {
    if (ty == null) return; var dy = ty - e.changedTouches[0].clientY, dx = tx - e.changedTouches[0].clientX; ty = null;
    if (sideways.matches) { if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3 && !e.target.closest(".dd-in")) go(cur + (dx > 0 ? 1 : -1)); return; }
    if (!tInner && Math.abs(dy) > 44 && !e.target.closest(".dd-in")) go(cur + (dy > 0 ? 1 : -1));
  }, { passive: true });
  // and they say so: a tab at the edge names the other page, and two dots at the foot show where you are
  var edge = document.createElement("button"), dots = document.createElement("div");
  edge.type = "button"; edge.className = "dd-edge"; edge.innerHTML = '<span class="dd-edge-l"></span><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3l5 5-5 5" stroke="currentColor" stroke-width="1.6"/></svg>';
  edge.addEventListener("click", function () { go(cur ? 0 : 1); });
  dots.className = "dd-dots"; dots.setAttribute("aria-hidden", "true"); dots.innerHTML = "<i></i><i></i><span>Swipe</span>";
  var host = document.querySelector(".dd-root") || document.body; host.appendChild(edge); host.appendChild(dots);
  function marks() {
    edge.setAttribute("data-side", cur ? "l" : "r"); edge.querySelector(".dd-edge-l").textContent = cur ? "The consult" : "The cabinet";
    edge.setAttribute("aria-label", cur ? "Back to the consult" : "Open the cabinet of 21 rules");
    [].forEach.call(dots.querySelectorAll("i"), function (d, k) { d.classList.toggle("is-on", k === cur); });
  }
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
  // the veil stays down until the room has built its shaders and drawn its first frame, so the page and the room arrive together
  var shown = false, lifted = false;
  // after the first frame the driver may still finish shaders on first draw: wait for three quick frames in a row
  function settle(cb) { var t0 = performance.now(), last = t0, good = 0; (function f() { requestAnimationFrame(function () { var n = performance.now(); good = n - last < 100 ? good + 1 : 0; last = n; if (good >= 3 || n - t0 > 9000) cb(); else f(); }); })(); }
  function lift() { if (lifted) return; lifted = true; root.classList.add("is-ready", "deck-ready"); }
  function show() { if (shown) return; shown = true; requestAnimationFrame(function () { __later(function () { mount(); if (!scene) lift(); }, 30); }); }
  sheetsIn().then(fontsIn).then(show); __later(show, 2500); __later(lift, 20000);
  __on(document, "click", function (e) {
    var a = e.target.closest && e.target.closest("a[href='/'], a[href^='/#']");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); root.classList.add("is-leaving");
    S.fadeOut(reduce ? 1 : 420).then(function () { location.href = a.getAttribute("href"); });
  });
  __on(window, "pageshow", function (e) { if (e.persisted) { root.classList.remove("is-leaving"); if (scene) scene.fadeIn(); } });
  // ?q=<error> or ?tx=<hash> (the docs' "Ask Doctor" box, docs search, the CLI's "Stuck?" line) opens with the case read.
  var qs = new URLSearchParams(location.search), qTx = (qs.get("tx") || "").trim(), qErr = qs.get("q") || "";
  if (qTx || qErr.trim()) {
    if (qTx) { setMode("tx"); input.value = qTx.slice(0, LIMIT.tx); } else input.value = qErr.slice(0, LIMIT.error);
    counter();
    __later(submit, 700);
  }
  window.__doctorPage = { go: go, submit: submit, setMode: setMode, input: input };

  return function () { __cleanup(); if (scene) scene.dispose(); delete window.__doctorPage; document.documentElement.classList.remove("dd-deck", "is-ready", "deck-ready", "is-leaving", "no-3d"); };
}
