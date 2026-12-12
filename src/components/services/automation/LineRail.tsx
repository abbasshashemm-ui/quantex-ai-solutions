"use client";

import { useEffect, useRef, useState } from "react";
import { PULSE } from "@/components/stage/line-constants";
import { setLineStopped, useLineStopped } from "./line-state";

export type LineRailLabels = {
  system: string;
  demo: string;
  running: string;
  stopped: string;
  orders: string;
  byHand: string;
  stop: string;
  run: string;
  sections: string[];
};

/**
 * The readout that follows the automation page under the menu: which part of
 * the line is on screen, and the demo line's count of orders through it, none
 * of them typed by hand. A button stops and runs the line.
 */
export function LineRail({ labels }: { labels: LineRailLabels }) {
  const root = useRef<HTMLDivElement>(null);
  const stopped = useLineStopped();
  const [orders, setOrders] = useState(0);
  const [section, setSection] = useState(0);

  // An order through every time the bead in the hero completes the line.
  useEffect(() => {
    if (stopped) return;
    const tick = window.setInterval(() => {
      if (document.visibilityState === "visible") setOrders((n) => n + 1);
    }, PULSE * 1000);
    return () => window.clearInterval(tick);
  }, [stopped]);

  // Sit just under the fixed menu, and name the part of the page at the top of the screen.
  useEffect(() => {
    const el = root.current;
    const page = el?.closest("article");
    if (!el || !page) return;
    const parts = [...page.querySelectorAll<HTMLElement>("[data-line-section]")];
    let raf = 0;
    const measure = () => {
      raf = 0;
      const menu = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
      el.style.setProperty("--below", `${Math.round(menu)}px`);
      const line = window.innerHeight * 0.4;
      let at = 0;
      parts.forEach((part) => {
        if (part.getBoundingClientRect().top <= line) at = Number(part.dataset.lineSection) || 0;
      });
      setSection(at);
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
    };
  }, []);

  return (
    <div ref={root} className="line-rail" data-stopped={stopped || undefined}>
      <p className="line-rail__where">
        <span>{labels.system}</span>
        <span className="line-rail__section">
          {String(section).padStart(2, "0")} {labels.sections[section]}
        </span>
      </p>
      <p className="line-rail__count" aria-live="off">
        <span className="line-rail__lamp" aria-hidden />
        <span>
          {labels.demo} · {stopped ? labels.stopped : labels.running}
        </span>
        <span>
          <span className="line-rail__label">{labels.orders} </span>
          <b>{String(orders).padStart(4, "0")}</b>
        </span>
        <span>
          {labels.byHand} <b>0000</b>
        </span>
      </p>
      <button type="button" className="line-rail__toggle" aria-pressed={stopped} onClick={() => setLineStopped(!stopped)}>
        {stopped ? labels.run : labels.stop}
      </button>
    </div>
  );
}
