"use client";

import { useEffect, useRef } from "react";
import { BEAT, GATES } from "@/components/stage/line-constants";
import { lineLive } from "./line-state";

/**
 * "How it works" as a timing chart: one bar per phase, each starting as the
 * one before it is under way, and a playhead that the visitor's scroll moves
 * across. The phase under the playhead is the one described, and the line
 * behind is built up with it: dark at the first phase, every gate on by the last.
 */
export function LinePhases({
  id,
  title,
  code,
  phase,
  steps,
}: {
  id: string;
  title: string;
  code: string;
  phase: string;
  steps: { label: string; detail: string }[];
}) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const chart = el.querySelector<HTMLElement>("[data-chart]")!;
    const rows = [...el.querySelectorAll<HTMLElement>("[data-phase-row]")];
    let raf = 0;
    let current = -1;
    const measure = () => {
      raf = 0;
      const screen = window.innerHeight;
      const box = chart.getBoundingClientRect();
      // Across the chart while it rises from the lower quarter of the screen to the upper third.
      const from = screen * 0.8;
      const to = screen * 0.3;
      const p = Math.min(1, Math.max(0, (from - box.top) / Math.max(1, from - to)));
      el.style.setProperty("--play", p.toFixed(4));
      // The latest phase to have started (bars start at 0.85 of the chart, shared evenly; see automation.css).
      let at = 0;
      for (let i = 0; i < steps.length; i += 1) if ((i / steps.length) * 0.85 <= p) at = i;
      if (at !== current) {
        current = at;
        rows.forEach((row, n) => row.toggleAttribute("data-on", n === at));
      }
      // The line is built up only while this part of the page is the one on screen.
      const whole = el.getBoundingClientRect();
      const here = whole.top < screen * 0.75 && whole.bottom > screen * 0.35;
      lineLive.set(here ? Math.round((GATES * at) / Math.max(1, steps.length - 1)) : null);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      lineLive.set(null);
    };
  }, [steps.length]);

  return (
    <section ref={root} className="line-phases" aria-labelledby={id} data-line-section="3" data-beat={BEAT.phases}>
      <div className="line-col">
        <header>
          <p className="line-code">{code}</p>
          <h2 id={id} className="alu-display line-h2">
            {title}
          </h2>
        </header>
        <div className="line-phases__chart" data-chart style={{ "--count": steps.length } as React.CSSProperties}>
          <ol className="line-phases__rows">
            {steps.map((step, i) => (
              <li key={step.label} className="line-phases__row" data-phase-row style={{ "--i": i } as React.CSSProperties}>
                <span className="line-phases__id">
                  {phase} {String(i + 1).padStart(2, "0")}
                </span>
                <span className="line-phases__label">{step.label}</span>
                <span className="line-phases__lane" aria-hidden>
                  <span className="line-phases__bar" />
                </span>
                <p className="line-phases__detail">{step.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
