"use client";

import { useEffect } from "react";
import { routeObject } from "./objects-map";
import { prefersCalm, setIncoming, stageAllowed } from "./travel";

/**
 * Lets an object travel with the visitor: following a link to a page that has
 * a chrome object waiting (a guide, contact, pricing, the AI pages, the case
 * study) lifts that object off the link and flies it to where it stands on
 * the next page. Three.js loads only when that happens. The services' pages
 * take no object (see routeObject).
 */
export function StageRoot() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      const kind = routeObject(url.pathname);
      if (!kind || prefersCalm() || !stageAllowed()) return;
      // From the element the link stands for, when it says so, else the link itself.
      const from = (link.closest("[data-travel-from]") ?? link).getBoundingClientRect();
      // A link that is not on screen has nowhere to lift from.
      if (from.width < 2 || from.height < 2) return;
      // The page being left: by the time the stage has loaded, the router has moved on.
      const path = window.location.pathname;
      setIncoming(kind);
      void import("./stage").then(({ getStage }) => {
        const stage = getStage();
        if (stage) stage.fly(kind, from, path);
        else setIncoming(null);
      });
    };
    // In the capture phase: a menu closes on the same click and takes its link off the page,
    // and the link has to be measured before that.
    document.addEventListener("click", onClick, true);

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
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
