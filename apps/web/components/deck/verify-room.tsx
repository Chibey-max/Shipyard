"use client";

import { useEffect } from "react";
import { attachRoom, detachRoom } from "@/lib/deck/registry-stage";
import { dayNight } from "@/lib/deck/daynight";
import { ROOM_FONTS, settle } from "@/lib/deck/room";
import { VERIFY_TOP } from "./verify-markup";

const load = () => import("@/lib/deck/verify-scene");
/** The room's engine starts downloading as soon as this module runs in the browser, not after hydration. */
const engine = typeof window === "undefined" ? null : load();

/**
 * Verify at the harbour light (WEB-03): the flow on the left, the signers on the right, the lighthouse between them. The
 * keeper's window lights when the ME ID is found, each signer lights its lamp on the gallery, and when two agree and the
 * proof is recorded the great lamp's beam sweeps the harbour. The curtain stays down until the scene draws smoothly.
 */
export function VerifyRoom({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    let gone = false;
    let lifted = false;
    let scene: { dispose: () => void } | null = null;
    root.classList.add("vr-deck");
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
          const api = m.startLighthouse(document.getElementById("vr-canvas"), { onReady: () => settle(lift) });
          scene = api;
          attachRoom(api);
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
      detachRoom();
      scene?.dispose();
      root.classList.remove("vr-deck", "is-ready", "deck-ready", "no-3d", "vr-dev");
    };
  }, []);

  return (
    <>
      {ROOM_FONTS.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
      <div className="dd-root vr-root">
        <div dangerouslySetInnerHTML={{ __html: VERIFY_TOP }} />
        <main id="main" className="vr-main">
          {children}
        </main>
      </div>
    </>
  );
}
