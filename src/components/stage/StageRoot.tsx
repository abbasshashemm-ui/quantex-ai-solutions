"use client";

import { useEffect } from "react";
import { SERVICE_OBJECT } from "./objects-map";
import { prefersCalm, setIncoming, stageAllowed } from "./travel";

const SERVICE_PATH = /^\/(?:ar\/|fr\/)?services\/([a-z-]+)\/?$/;

/**
 * Lets an object travel with the visitor: following a link to a service page
 * lifts that service's chrome object off the link and flies it to the page's
 * hero. Three.js loads only when that happens.
 */
export function StageRoot() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      const slug = SERVICE_PATH.exec(url.pathname)?.[1];
      const kind = slug ? SERVICE_OBJECT[slug] : undefined;
      if (!kind || prefersCalm() || !stageAllowed()) return;
      // From the element the link stands for, when it says so, else the link itself.
      const from = (link.closest("[data-travel-from]") ?? link).getBoundingClientRect();
      setIncoming(kind);
      void import("./stage").then(({ getStage }) => {
        const stage = getStage();
        if (stage) stage.fly(kind, from);
        else setIncoming(null);
      });
    };
    document.addEventListener("click", onClick);

    // Chrome words marked data-glint catch a highlight where the pointer is.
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
      document.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
