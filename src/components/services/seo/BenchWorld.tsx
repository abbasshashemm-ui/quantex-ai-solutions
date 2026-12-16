"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import type { BenchLayout, BenchLevel, BenchMarks, BenchMove, BenchPart, BenchView } from "@/components/stage/bench-view";

/**
 * Where the bench has a column of its own beside the page (a wide screen, or a phone on its side);
 * elsewhere it is a band along the foot of the screen. The same test as the wide layout in signal.css.
 */
const WIDE = "(min-width: 1024px), (min-width: 640px) and (max-height: 520px)";

/**
 * How far the bench has got at each of the page's stations: the opening, the
 * summary, what you get, the four steps, the prices and the close. The page
 * is read once at the summary, and each step puts one thing right.
 */
const LEVEL_AT: BenchLevel[] = [0, 1, 1, 1, 2, 3, 4, 4, 4];
/** The station from which the three faults carry their place in the list of fixes: the first step, the check. */
const RANKED_FROM = 3;

/** The three faults, in the order they are put right, and the move that puts each right. */
const FAULTS: [BenchPart, BenchMove][] = [
  ["stop", "blade"],
  ["filter", "filter"],
  ["lens", "focus"],
];
const PARTS: BenchPart[] = ["slide", "filter", "lens", "stop", "screen", "base"];

export type BenchLabels = Record<BenchPart, string>;

/**
 * The SEO page's reading bench, held beside the page (or along the foot of a
 * narrow screen), and the names of its parts. Nothing on it moves until the
 * page does. At the summary the page on its screen is read once; at the first
 * step the three faults are numbered in the order they will be fixed; each
 * step after that puts one right, and the last moves the slider off its
 * baseline.
 *
 * The site's stage draws over the page, so the names are in a layer of their
 * own above the stage.
 */
export function BenchWorld({ rtl, labels }: { rtl: boolean; labels: BenchLabels }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<BenchView | null>(null);
  const layer = useRef<HTMLOListElement>(null);
  const names = useRef<Partial<Record<BenchPart, HTMLLIElement | null>>>({});
  const [live, setLive] = useState(false);
  // What the page last asked for, and what the bench has done, for a scene or a label that arrives after it.
  const asked = useRef({ layout: "band" as BenchLayout, level: 0 as BenchLevel, ranked: false, away: false, done: new Set<BenchMove>() });

  const place = useCallback((marks: BenchMarks) => {
    layer.current?.style.setProperty("--unit", `${marks.unit.toFixed(2)}px`);
    for (const name of PARTS) {
      const el = names.current[name];
      if (el) el.style.transform = `translate3d(${marks.at[name].x.toFixed(1)}px, ${marks.at[name].y.toFixed(1)}px, 0)`;
    }
  }, []);
  /** What the names show: the faults' numbers once the check is made, and which of them are fixed. */
  const dress = useCallback(() => {
    const now = asked.current;
    layer.current?.toggleAttribute("data-ranked", now.ranked);
    layer.current?.toggleAttribute("data-away", now.away);
    for (const [part, move] of FAULTS) names.current[part]?.toggleAttribute("data-done", now.done.has(move));
  }, []);
  const onDone = useCallback(
    (move: BenchMove, done: boolean) => {
      if (done) asked.current.done.add(move);
      else asked.current.done.delete(move);
      dress();
    },
    [dress],
  );

  const load = useCallback(() => import("@/components/stage/bench-view").then((m) => m.benchView({ rtl })), [rtl]);
  const onView = useCallback(
    (next: View | null) => {
      const bench = next as BenchView | null;
      view.current = bench;
      setLive(!!bench);
      if (!bench) return;
      bench.setLayout(asked.current.layout);
      bench.onDone(onDone);
      // Where the page already is when the bench arrives, it simply is: nothing moves on load.
      bench.setLevel(asked.current.level, true);
    },
    [onDone],
  );
  // The names are on the page once the bench is: from then they follow it.
  useEffect(() => {
    if (!live) return;
    const bench = view.current;
    bench?.onMarks(place);
    dress();
    return () => bench?.onMarks(null);
  }, [live, place, dress]);

  useEffect(() => {
    const page = root.current?.closest<HTMLElement>("article");
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!page || !root.current) return;
    const world = root.current;
    const wide = window.matchMedia(WIDE);
    const stations = [...page.querySelectorAll<HTMLElement>("[data-sig-station]")].map((el) => ({
      el,
      key: Math.min(LEVEL_AT.length - 1, Number(el.dataset.sigStation) || 0),
    }));
    const steps = [...page.querySelectorAll<HTMLElement>("[data-sig-step]")];
    let raf = 0;

    const layout = () => {
      page.style.setProperty("--head", `${Math.round(header?.getBoundingClientRect().bottom ?? 72)}px`);
      queue();
    };

    /** Which station is being read, and so how far the bench has got. */
    const measure = () => {
      raf = 0;
      const screen = window.innerHeight;
      const box = world.getBoundingClientRect();
      // The page is read a little above the middle of the room it has: the whole screen, or what is above the band.
      const line = wide.matches ? screen * 0.56 : box.top * 0.66;
      let station = 0;
      stations.forEach(({ el, key }, i) => {
        if (i === 0 || el.getBoundingClientRect().top < line) station = key;
      });
      let step = -1;
      steps.forEach((el, i) => {
        if (el.getBoundingClientRect().top < line) step = i;
      });
      const reading = station >= 3 && station < 7;
      steps.forEach((el, i) => el.toggleAttribute("data-active", reading && step === i));

      const now = asked.current;
      now.layout = wide.matches ? "side" : "band";
      now.level = LEVEL_AT[station];
      now.ranked = station >= RANKED_FROM;
      // The names belong to the bench: they go when it has left the screen.
      now.away = box.bottom < 80 || box.top > screen - 80;
      view.current?.setLayout(now.layout);
      view.current?.setLevel(now.level);
      dress();
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };

    layout();
    measure();
    const sizes = new ResizeObserver(layout);
    sizes.observe(page);
    if (header) sizes.observe(header);
    wide.addEventListener("change", layout);
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      wide.removeEventListener("change", layout);
      window.removeEventListener("scroll", queue);
    };
  }, [dress]);

  return (
    <div ref={root} className="sig-world" aria-hidden>
      <span className="sig-world__curtain" />
      <StageView className="sig-world__stage" load={load} onView={onView} poster={<BenchPoster rtl={rtl} labels={labels} />} />
      {live
        ? createPortal(
            <ol ref={layer} className={`sig-labels${rtl ? " sig-labels--rtl" : ""}`} dir={rtl ? "rtl" : "ltr"} aria-hidden>
              {PARTS.map((name) => {
                const rank = FAULTS.findIndex(([part]) => part === name);
                return (
                  <li
                    key={name}
                    ref={(node) => {
                      names.current[name] = node;
                    }}
                  >
                    {rank >= 0 ? <b>{rank + 1}</b> : null}
                    <span>{labels[name]}</span>
                  </li>
                );
              })}
            </ol>,
            document.body,
          )
        : null}
    </div>
  );
}

/** The bench drawn flat from the side, as it is before anything is put right: shown until the scene runs, and where it cannot. */
function BenchPoster({ rtl, labels }: { rtl: boolean; labels: BenchLabels }) {
  const way = rtl ? -1 : 1;
  const x = (at: number) => at * way;
  const axis = -50;
  const name = (at: number, y: number, text: string) => (
    <text x={x(at)} y={y} className="sig-world__poster-name">
      {text}
    </text>
  );
  return (
    <svg viewBox="-200 -118 400 150" className="sig-world__poster" fill="none" stroke="currentColor" strokeWidth="0.7">
      {/* The rail and its scale. */}
      <path d="M-190 0H176v7H-190z" strokeOpacity="0.9" />
      {Array.from({ length: 37 }, (_, i) => (
        <line key={i} x1={-180 + i * 10} y1="0" x2={-180 + i * 10} y2={i % 5 === 0 ? -4 : -2} strokeOpacity="0.4" />
      ))}
      {[-166, -120, -74, -30, 22, 130].map((at) => (
        <g key={at} strokeOpacity="0.7">
          <rect x={x(at) - 9} y="-5" width="18" height="5" />
          <line x1={x(at)} y1="-5" x2={x(at)} y2={at === 130 ? -11 : at === -166 ? -40 : -28} />
        </g>
      ))}
      {/* The lamp, the slide, the smoked plate, the lens, the stop with its blade, and the screen. */}
      <rect x={Math.min(x(-180), x(-155))} y={axis - 11} width="25" height="22" rx="3" strokeOpacity="0.8" />
      <rect x={x(-120) - 1.5} y={axis - 25} width="3" height="50" strokeOpacity="0.9" />
      <rect x={x(-74) - 1} y={axis - 19} width="2" height="38" fill="currentColor" fillOpacity="0.35" strokeOpacity="0.7" />
      <ellipse cx={x(-30)} cy={axis} rx="3.4" ry="23" strokeOpacity="0.9" />
      <rect x={x(22) - 1.2} y={axis - 20} width="2.4" height="40" strokeOpacity="0.9" />
      <rect x={x(22) - 3.4} y={axis - 20} width="2.2" height="20" fill="currentColor" stroke="none" opacity="0.8" />
      <rect x={x(130) - 2} y={axis - 43} width="4" height="86" rx="1.5" strokeOpacity="0.95" strokeWidth="1" />
      {/* The beam: all of it as far as the stop, and what gets past the blade. */}
      <g strokeOpacity="0.4" strokeWidth="0.5">
        <line x1={x(-155)} y1={axis} x2={x(-120)} y2={axis} />
        <path d={`M${x(-120)} ${axis - 22}L${x(-30)} ${axis}L${x(130)} ${axis + 39}`} />
        <path d={`M${x(-120)} ${axis + 22}L${x(-30)} ${axis}L${x(20)} ${axis - 12}`} />
      </g>
      {name(-120, axis - 31, labels.slide)}
      {name(-74, axis - 25, labels.filter)}
      {name(-30, axis - 29, labels.lens)}
      {name(22, axis - 26, labels.stop)}
      {name(130, axis - 49, labels.screen)}
    </svg>
  );
}
