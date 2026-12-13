"use client";

import { useEffect } from "react";
import { attachRoom, detachRoom } from "@/lib/deck/registry-stage";
import { VERIFY_TOP } from "./verify-markup";

const FONTS = [
  "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Onest:wght@300..700&display=swap",
  "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=EB+Garamond:ital,wght@0,400;0,600;1,400;1,600&display=swap",
  `https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&text=${encodeURIComponent("船舶登記一二三四五六")}&display=swap`,
];

const load = () => import("@/lib/deck/verify-scene");
/** The room's engine starts downloading as soon as this module runs in the browser, not after hydration. */
const engine = typeof window === "undefined" ? null : load();

/** After the first frame the driver may still finish shaders on first draw: wait for three quick frames in a row. */
function settle(cb: () => void) {
  const t0 = performance.now();
  let last = t0;
  let good = 0;
  const f = () =>
    requestAnimationFrame(() => {
      const n = performance.now();
      good = n - last < 100 ? good + 1 : 0;
      last = n;
      if (good >= 3 || n - t0 > 9000) cb();
      else f();
    });
  f();
}

/**
 * Verify as the harbour registry (WEB-03): the flow sits on the left, and the room shows each step on the desk. The
 * register finds the wallet's line, each signer sets a wax seal on the certificate, and the stamp comes down when the
 * proof is recorded. The curtain stays down until the room draws smoothly, as on the landing and the Doctor page.
 */
export function VerifyRoom({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    let gone = false;
    let lifted = false;
    let scene: { dispose: () => void } | null = null;
    root.classList.add("vr-deck");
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
          const api = m.startRegistry(document.getElementById("vr-canvas"), { onReady: () => settle(lift) });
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
      {FONTS.map((href) => (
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
