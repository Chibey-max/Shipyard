"use client";

import { useEffect, useRef } from "react";
import { DOCTOR_HTML } from "./doctor-markup";

const FONTS = [
  "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Onest:wght@300..700&display=swap",
  "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=EB+Garamond:wght@400;600&display=swap",
  `https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&text=${encodeURIComponent("對症下藥方安一二三四五六七八九十")}&display=swap`,
];

const load = () => Promise.all([import("@/lib/deck/doctor-page"), import("@/lib/deck/doctor-rules")]);
/** The room's engine starts downloading as soon as this module runs in the browser, not after hydration. */
const engine = typeof window === "undefined" ? null : load();

/**
 * Doctor as a plague doctor's apothecary: paste an error, a transaction hash or code and the Doctor API answers
 * (POST /api/diagnose, WEB-05), while the doctor reads the case, opens the drawer of the rule that matched, and
 * keeps busy between cases. If the API cannot be reached, the 21 rules answer in the browser and the page says so.
 */
export function DoctorRoom() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    (engine ?? load()).then(([page, rules]) => {
      if (!gone) stop = page.startDoctorPage(rules.DOCTOR);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  return (
    <>
      {FONTS.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
      <div ref={ref} className="dd-root" dangerouslySetInnerHTML={{ __html: DOCTOR_HTML }} />
    </>
  );
}
