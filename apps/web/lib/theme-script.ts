export const THEME_KEY = "shipyard-theme";

/**
 * Runs in <head> before first paint. Dark is the default (the brief's night harbor); a saved
 * choice wins, and ?theme=light|dark overrides both (used by screenshots and shared links).
 */
export const THEME_SCRIPT = `(function(){var d=document.documentElement,t="dark";try{var q=new URLSearchParams(location.search).get("theme"),s=localStorage.getItem("${THEME_KEY}");t=q==="light"||q==="dark"?q:s==="light"||s==="dark"?s:"dark";if(q===t)localStorage.setItem("${THEME_KEY}",t)}catch(e){}d.dataset.theme=t;d.style.colorScheme=t;d.dataset.js=""})()`;
