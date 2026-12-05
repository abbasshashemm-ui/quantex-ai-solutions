"use client";

import { useCallback, useEffect, useRef } from "react";
import { StageView } from "./StageView";
import type { View } from "./stage";
import type { PlanView } from "./plan-view";

/**
 * A drawing checked as the visitor scrolls past it: grey and slightly off at
 * first, each part straightens into chrome and gets its dimension line.
 */
export function PlanCheck({ caption }: { caption: string }) {
  const box = useRef<HTMLElement>(null);
  const view = useRef<PlanView | null>(null);

  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    // From the drawing entering the screen to it leaving the top third.
    view.current?.setProgress((vh - r.top) / (vh * 0.7 + r.height * 0.6));
  }, []);

  const load = useCallback(() => import("./plan-view").then((m) => m.planView()), []);
  const onView = useCallback(
    (v: View | null) => {
      view.current = v as PlanView | null;
      measure();
    },
    [measure],
  );

  useEffect(() => {
    let raf = 0;
    const on = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          measure();
        });
    };
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [measure]);

  return (
    <figure ref={box} className="plan-check">
      <StageView className="plan-check__stage" load={load} onView={onView} land="layers" />
      <figcaption className="plan-check__caption">{caption}</figcaption>
    </figure>
  );
}
