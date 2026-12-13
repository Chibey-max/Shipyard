// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
/* The ME ID carried down the line: a paper lantern stops at each of the five stations as it lights, then hangs at the
   last one. It moves by transform only, so it stays smooth while the scene is busy. */
export function flowLamp() {
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  [].forEach.call(document.querySelectorAll(".yd-flow"), function (ol) {
    if (ol.querySelector(".yd-lamp")) return;
    var lamp = document.createElement("span"); lamp.className = "yd-lamp"; lamp.setAttribute("aria-hidden", "true");
    lamp.innerHTML = "<i></i>"; ol.appendChild(lamp);
    var run = [];
    function stop() { run.forEach(function (a) { a.cancel(); }); run = []; lamp.style.opacity = "0"; }
    function play() {
      stop();
      var marks = [].slice.call(ol.querySelectorAll(".yd-mark")), o = ol.getBoundingClientRect();
      if (!marks.length || !o.width) return;
      var pts = marks.map(function (m) { var r = m.getBoundingClientRect(); return [r.left + r.width / 2 - o.left, r.top + r.height / 2 - o.top]; });
      var at = function (p) { return "translate(" + p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px)"; };
      lamp.style.opacity = "1";
      if (reduce) { lamp.style.transform = at(pts[pts.length - 1]); return; }
      // 650 ms a station, matching the marks: a short hold on each, then on along the line
      var kf = [], n = pts.length;
      pts.forEach(function (p, i) {
        var t = i / (n - 1);
        kf.push({ offset: Math.max(0, t - (i ? 0.04 : 0)), transform: at(p), easing: "cubic-bezier(.45,0,.25,1)" });
        if (i < n - 1) kf.push({ offset: t + 0.06, transform: at(p), easing: "cubic-bezier(.45,0,.25,1)" });
      });
      kf[kf.length - 1].offset = 1;
      run.push(lamp.animate(kf, { duration: (n - 1) * 650, fill: "forwards" }));
      run.push(lamp.firstChild.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { duration: 400, fill: "forwards" }));
      var sway = lamp.firstChild.animate([{ transform: "rotate(-5deg)" }, { transform: "rotate(5deg)" }], { duration: 1600, delay: (n - 1) * 650, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
      run.push(sway);
    }
    new MutationObserver(function () { if (ol.hasAttribute("data-in")) play(); else stop(); }).observe(ol, { attributes: true, attributeFilter: ["data-in"] });
    if (ol.hasAttribute("data-in")) play();
  });
}
