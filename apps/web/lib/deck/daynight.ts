// @ts-nocheck
/* Generated from the Shipyard 3D mock. The engine is kept as written (plain ES5) so the site and the mock stay one design. */
/* The day and night switch in the deck's top bar. Night is the default. The choice is the site's own theme
   (html[data-theme] "dark" or "light", kept in localStorage as shipyard-theme), so the 3D scenes, which watch that
   attribute, fade between night and day, and the rest of the site follows the same setting. Safe to call more than
   once; the switch stops listening by itself once its page is gone. */
export function dayNight() {
  var KEY = "shipyard-theme", d = document.documentElement;
  // the deck bar, not the site-wide nav that the deck pages hide
  var nav = document.querySelector("nav.sy-links") || document.querySelector('header:not(.site-nav) nav[aria-label="Main"]');
  var host = document.querySelector(".dd-top-r") || (nav && nav.nextElementSibling);
  if (!host || host.querySelector(".dn-switch")) return;
  var b = document.createElement("button");
  b.type = "button"; b.className = "dn-switch"; b.setAttribute("role", "switch"); b.setAttribute("aria-label", "Daytime");
  b.innerHTML =
    '<span class="dn-track" aria-hidden="true">' +
    '<svg class="dn-ic dn-sun" viewBox="0 0 20 20"><circle cx="10" cy="10" r="3.6"/><path d="M10 1.8v2.6M10 15.6v2.6M1.8 10h2.6M15.6 10h2.6M4.2 4.2l1.8 1.8M14 14l1.8 1.8M4.2 15.8 6 14M14 6l1.8-1.8"/></svg>' +
    '<svg class="dn-ic dn-moon" viewBox="0 0 20 20"><path d="M13.6 3.4a7 7 0 1 0 3 9.6 5.6 5.6 0 1 1-3-9.6z"/></svg>' +
    '<span class="dn-knob"></span></span>';
  function sync() {
    if (!b.isConnected) { mo.disconnect(); return; }
    var day = d.dataset.theme === "light";
    b.setAttribute("aria-checked", day ? "true" : "false");
    b.title = day ? "Switch to night" : "Switch to day";
    b.classList.toggle("is-day", day);
  }
  b.addEventListener("click", function () {
    var next = d.dataset.theme === "light" ? "dark" : "light";
    // the site's switch opens the new theme as a circle from this button; without it, change in place
    if (window.__shipyardTheme) { var r = b.getBoundingClientRect(); window.__shipyardTheme(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 }); return; }
    d.dataset.theme = next; d.style.colorScheme = next;
    try { localStorage.setItem(KEY, next); } catch (e) {}
  });
  var mo = new MutationObserver(sync);
  host.insertBefore(b, host.firstChild);
  mo.observe(d, { attributes: true, attributeFilter: ["data-theme"] });
  sync();
}
