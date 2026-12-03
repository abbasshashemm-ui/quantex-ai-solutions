"use client";

import { useEffect } from "react";

/**
 * Light that follows the cursor across [data-spotlight] surfaces, like the
 * highlight that slides over the chrome in the hero. It only writes the
 * pointer's position (--mx, --my) on the surface under it; the light itself
 * is drawn in CSS. One listener for the whole page, at most once per frame,
 * and only for a mouse or trackpad with motion allowed.
 */
export function PointerLight() {
  useEffect(() => {
    const query = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    if (!query.matches) return;

    let frame = 0;
    let last: PointerEvent | null = null;

    const update = () => {
      frame = 0;
      if (!last) return;
      const target = last.target;
      if (!(target instanceof Element)) return;
      const surface = target.closest<HTMLElement>("[data-spotlight]");
      if (!surface) return;
      const rect = surface.getBoundingClientRect();
      surface.style.setProperty("--mx", `${last.clientX - rect.left}px`);
      surface.style.setProperty("--my", `${last.clientY - rect.top}px`);
    };

    const onMove = (event: PointerEvent) => {
      last = event;
      if (!frame) frame = requestAnimationFrame(update);
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
