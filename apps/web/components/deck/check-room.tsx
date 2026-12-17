"use client";

import { useEffect } from "react";
import { dayNight } from "@/lib/deck/daynight";
import { ROOM_FONTS, settle } from "@/lib/deck/room";
import { CHECK_TOP } from "./check-markup";

const load = () => import("@/lib/deck/verify-scene");
/** The scene's engine starts downloading as soon as this module runs in the browser, not after hydration. */
const engine = typeof window === "undefined" ? null : load();

/**
 * Check from the lookout (WEB-04): the page stands over the view from the lighthouse gallery, junks at anchor in the
 * harbour and the beam sweeping over them. The curtain stays down until the scene draws smoothly.
 */
export function CheckRoom({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    let gone = false;
    let lifted = false;
    let scene: { dispose: () => void } | null = null;
    root.classList.add("ck-deck");
    dayNight(); // the sun and moon switch in the top bar
    const lift = () => {
      if (lifted || gone) return;
      lifted = true;
      root.classList.add("is-ready", "deck-ready");
    };
    const safety = window.setTimeout(lift, 20000);
    (engine ?? load()).then((m) => {
      if (gone) return;
      requestAnimationFrame(() => {
        if (gone) return;
        try {
          scene = m.startLighthouse(document.getElementById("ck-canvas"), { mode: "lookout", onReady: () => settle(lift) });
        } catch (e) {
          root.classList.add("no-3d");
          lift();
          console.error(e);
        }
      });
    });
    return () => {
      gone = true;
      clearTimeout(safety);
      scene?.dispose();
      root.classList.remove("ck-deck", "is-ready", "deck-ready", "no-3d");
    };
  }, []);

  return (
    <>
      {ROOM_FONTS.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
      <div className="dd-root ck-root">
        <div dangerouslySetInnerHTML={{ __html: CHECK_TOP }} />
        <main id="main" className="ck-main">
          {children}
        </main>
      </div>
    </>
  );
}
