"use client";

import { useEffect } from "react";
import { prefersCalm } from "./travel";

/** What the stage does on every page without three.js: chrome words marked data-glint catch a highlight where the pointer is. */
export function StageRoot() {
  useEffect(() => {
    let raf = 0;
    let at = { x: 0, y: 0 };
    const glint = () => {
      raf = 0;
      document.querySelectorAll<HTMLElement>("[data-glint]").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        el.style.setProperty("--gx", `${((at.x - r.left) / r.width) * 100}%`);
        el.style.setProperty("--gy", `${((at.y - r.top) / r.height) * 100}%`);
      });
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      at = { x: event.clientX, y: event.clientY };
      if (!raf) raf = requestAnimationFrame(glint);
    };
    if (!prefersCalm()) window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
