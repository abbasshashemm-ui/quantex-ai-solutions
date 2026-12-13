"use client";

import { useEffect, useRef } from "react";
import { BEAT } from "@/components/stage/line-constants";
import { lineBeat } from "./line-state";

/**
 * "What you get" as the stations of the line: the section holds still while
 * the camera moves from gate to gate, and the words beside it are what the
 * gate on screen delivers. Where the scene cannot run it is a plain list.
 */
export function LineStations({
  id,
  title,
  code,
  station,
  items,
}: {
  id: string;
  title: string;
  code: string;
  station: string;
  items: string[];
}) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const cells = [...el.querySelectorAll<HTMLElement>("[data-station]")];
    const ticks = [...el.querySelectorAll<HTMLElement>("[data-tick]")];
    const count = el.querySelector<HTMLElement>("[data-count]")!;
    let on = -1;
    return lineBeat.follow((beat) => {
      const at = Math.min(items.length - 1, Math.max(0, Math.round(beat - BEAT.stations)));
      if (at === on) return;
      on = at;
      cells.forEach((cell, n) => {
        cell.toggleAttribute("data-on", n === at);
        cell.toggleAttribute("data-past", n < at);
      });
      ticks.forEach((tick, n) => tick.toggleAttribute("data-on", n <= at));
      count.textContent = String(at + 1).padStart(2, "0");
    });
  }, [items.length]);

  return (
    <section
      ref={root}
      className="line-stations"
      aria-labelledby={id}
      data-line-section="2"
      data-beat={`${BEAT.stations} ${BEAT.stations + items.length - 1}`}
      style={{ "--count": items.length } as React.CSSProperties}
    >
      <div className="line-stations__pin">
        <div className="line-col">
          <header>
            <p className="line-code">{code}</p>
            <h2 id={id} className="alu-display line-h2">
              {title}
            </h2>
          </header>
          <p className="line-stations__count" aria-hidden>
            <span className="alu-display" data-count>
              01
            </span>
            <span className="line-code">/ {String(items.length).padStart(2, "0")}</span>
          </p>
          <ol className="line-stations__list">
            {items.map((item, i) => (
              <li key={item} className="line-stations__station" data-station data-on={i === 0 || undefined}>
                <span className="line-stations__id">
                  {station}-{String(i + 1).padStart(2, "0")}
                </span>
                <p className="line-stations__text">{item}</p>
              </li>
            ))}
          </ol>
          <div className="line-stations__ticks" aria-hidden>
            {items.map((item, i) => (
              <span key={item} data-tick data-on={i === 0 || undefined} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
