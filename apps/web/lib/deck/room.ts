/** What the Verify and Check pages share around their 3D scene: the faces the pages are set in, and the wait for smooth frames. */

export const ROOM_FONTS = [
  "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Onest:wght@300..700&display=swap",
  "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=EB+Garamond:ital,wght@0,400;0,600;1,400;1,600&display=swap",
  `https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&text=${encodeURIComponent("一二三四五六")}&display=swap`,
];

/** After the first frame the driver may still finish shaders on first draw: wait for three quick frames in a row. */
export function settle(cb: () => void) {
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
