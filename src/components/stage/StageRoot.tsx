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
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
