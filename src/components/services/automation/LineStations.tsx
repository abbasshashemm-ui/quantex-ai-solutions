"use client";

import { useEffect, useRef } from "react";

const WIDE = "(min-width: 900px)";
const CALM = "(prefers-reduced-motion: reduce)";

/**
 * "What you get" as the stations of a line. On wide screens the section holds
 * still while the stations pass under a fixed head, the way work moves past a
 * machine; the station under the head is lit. On narrow screens the line runs
 * down the page and the station in the middle of the screen is lit.
 */
export function LineStations({
  id,
  title,
  code,
  station,
  items,
  rtl,
}: {
  id: string;
  title: string;
  code: string;
  station: string;
  items: string[];
  rtl: boolean;
}) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const track = el.querySelector<HTMLElement>("[data-track]")!;
    const head = el.querySelector<HTMLElement>("[data-head]")!;
    const cells = [...el.querySelectorAll<HTMLElement>("[data-station]")];
    let raf = 0;
    let travel = 0;
    let lit = -1;
    const light = (i: number) => {
      if (i === lit) return;
      lit = i;
      cells.forEach((cell, n) => cell.toggleAttribute("data-lit", n === i));
    };
    const size = () => {
      const pinned = window.matchMedia(WIDE).matches && !window.matchMedia(CALM).matches;
      el.toggleAttribute("data-pinned", pinned);
      travel = pinned ? Math.max(0, track.scrollWidth - el.clientWidth) : 0;
      el.style.setProperty("--travel", `${travel}px`);
      if (!pinned) track.style.transform = "";
    };
    const measure = () => {
      raf = 0;
      const box = el.getBoundingClientRect();
      if (el.hasAttribute("data-pinned")) {
        const room = Math.max(1, box.height - window.innerHeight);
        const p = Math.min(1, Math.max(0, -box.top / room));
        track.style.transform = `translate3d(${(rtl ? 1 : -1) * p * travel}px, 0, 0)`;
        // The station whose middle is nearest the head.
        const at = head.getBoundingClientRect().left;
        let best = 0;
        let gap = Infinity;
        cells.forEach((cell, n) => {
          const r = cell.getBoundingClientRect();
          const d = Math.abs(r.left + r.width / 2 - at);
          if (d < gap) {
            gap = d;
            best = n;
          }
        });
        light(best);
      } else {
        const middle = window.innerHeight * 0.5;
        let best = 0;
        let gap = Infinity;
        cells.forEach((cell, n) => {
          const r = cell.getBoundingClientRect();
          const d = Math.abs(r.top + r.height / 2 - middle);
          if (d < gap) {
            gap = d;
            best = n;
          }
        });
        light(best);
      }
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const resize = () => {
      size();
      queue();
    };
    size();
    measure();
    const sizes = new ResizeObserver(resize);
    sizes.observe(el);
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      window.removeEventListener("scroll", queue);
    };
  }, [rtl]);

  return (
    <section ref={root} className="line-stations" aria-labelledby={id} data-line-section="2">
      <div className="line-stations__pin">
        <header className="line-stations__head">
          <p className="line-code">{code}</p>
          <h2 id={id} className="alu-display line-h2">
            {title}
          </h2>
        </header>
        <div className="line-stations__belt">
          <span className="line-stations__reader" data-head aria-hidden />
          <ol className="line-stations__track" data-track>
            {items.map((item, i) => (
              <li key={item} className="line-stations__station" data-station>
                <span className="line-stations__gate" aria-hidden />
                <span className="line-stations__id">
                  {station}-{String(i + 1).padStart(2, "0")}
                </span>
                <p className="line-stations__text">{item}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
