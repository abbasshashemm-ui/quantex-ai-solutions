"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import type { GimbalLayout, GimbalLevel, GimbalMarks, GimbalMove, GimbalPart, GimbalView } from "@/components/stage/gimbal-view";

/**
 * Where the gimbal has a column of its own beside the page (a wide screen, or a phone on its side);
 * elsewhere it is a band along the foot of the screen. The same test as the wide layout in gimbal.css.
 */
const WIDE = "(min-width: 1024px), (min-width: 640px) and (max-height: 520px)";

/**
 * How far the gimbal has got at each of the page's stations: the opening, the
 * summary, what you get, the four steps (review, test, plan, agree), the price
 * and the close.
 */
const LEVEL_AT: GimbalLevel[] = [0, 0, 0, 1, 2, 3, 4, 5, 5];
/** The station from which the gimbal's parts carry their names: the first step, the review. */
const NAMED_FROM = 3;

/** Under this many pixels to one unit of the gimbal, its names would run into each other. */
const SMALL = 78;

/** The plan's three phases, in order, and the move that carries each out. */
const PHASES: [GimbalPart, GimbalMove][] = [
  ["first", "first"],
  ["second", "second"],
  ["dish", "more"],
];
const PARTS: GimbalPart[] = ["ball", "joint", "first", "second", "dish", "trial"];

export type GimbalLabels = Record<GimbalPart, string>;

/**
 * The System Design page's gimbal, held beside the page (or along the foot of
 * a narrow screen), and the names of its parts. Nothing on it moves until the
 * page does. The review names its parts; the test hangs a trial weight on it;
 * the plan frees its two rings one after the other and then loads it; the
 * agreement hangs the weight on it again; and at the close its yoke moves with
 * the pointer or the page while the dish stays level. The plan's three phases
 * in the page light as the gimbal carries each out.
 *
 * The site's stage draws over the page, so the names are in a layer of their
 * own above the stage.
 */
export function GimbalWorld({ rtl, labels }: { rtl: boolean; labels: GimbalLabels }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<GimbalView | null>(null);
  const layer = useRef<HTMLOListElement>(null);
  const names = useRef<Partial<Record<GimbalPart, HTMLLIElement | null>>>({});
  const [live, setLive] = useState(false);
  // What the page last asked for, and what the gimbal has done, for a scene or a label that arrives after it.
  const asked = useRef({ layout: "band" as GimbalLayout, level: 0 as GimbalLevel, named: false, away: false, done: new Set<GimbalMove>() });

  const place = useCallback((marks: GimbalMarks) => {
    layer.current?.style.setProperty("--unit", `${marks.unit.toFixed(2)}px`);
    // Too small for its names to stand apart (a phone on its side): it goes without them.
    layer.current?.toggleAttribute("data-small", marks.unit < SMALL);
    for (const name of PARTS) {
      const el = names.current[name];
      if (el) el.style.transform = `translate3d(${marks.at[name].x.toFixed(1)}px, ${marks.at[name].y.toFixed(1)}px, 0)`;
    }
    const trial = names.current.trial;
    if (trial) trial.style.opacity = marks.trial.toFixed(2);
  }, []);
  /** What the names and the page's phases show: whether the parts are named yet, and which phases are done. */
  const dress = useCallback(() => {
    const now = asked.current;
    layer.current?.toggleAttribute("data-named", now.named);
    layer.current?.toggleAttribute("data-away", now.away);
    layer.current?.toggleAttribute("data-band", now.layout === "band");
    const page = root.current?.closest("article");
    for (const [part, move] of PHASES) {
      const done = now.done.has(move);
      names.current[part]?.toggleAttribute("data-done", done);
      page?.querySelector(`[data-gim-phase="${part}"]`)?.toggleAttribute("data-done", done);
    }
  }, []);
  const onDone = useCallback(
    (move: GimbalMove, done: boolean) => {
      if (done) asked.current.done.add(move);
      else asked.current.done.delete(move);
      dress();
    },
    [dress],
  );

  const load = useCallback(() => import("@/components/stage/gimbal-view").then((m) => m.gimbalView({ rtl })), [rtl]);
  const onView = useCallback(
    (next: View | null) => {
      const gimbal = next as GimbalView | null;
      view.current = gimbal;
      setLive(!!gimbal);
      if (!gimbal) return;
      gimbal.setLayout(asked.current.layout);
      gimbal.onDone(onDone);
      // Where the page already is when the gimbal arrives, it simply is: nothing moves on load.
      gimbal.setLevel(asked.current.level, true);
    },
    [onDone],
  );
  // The names are on the page once the gimbal is: from then they follow it.
  useEffect(() => {
    if (!live) return;
    const gimbal = view.current;
    gimbal?.onMarks(place);
    dress();
    return () => gimbal?.onMarks(null);
  }, [live, place, dress]);

  useEffect(() => {
    const page = root.current?.closest<HTMLElement>("article");
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!page || !root.current) return;
    const world = root.current;
    const wide = window.matchMedia(WIDE);
    const stations = [...page.querySelectorAll<HTMLElement>("[data-gim-station]")].map((el) => ({
      el,
      key: Math.min(LEVEL_AT.length - 1, Number(el.dataset.gimStation) || 0),
    }));
    const steps = [...page.querySelectorAll<HTMLElement>("[data-gim-step]")];
    let raf = 0;

    const layout = () => {
      page.style.setProperty("--head", `${Math.round(header?.getBoundingClientRect().bottom ?? 72)}px`);
      queue();
    };

    /** Which station is being read, and so how far the gimbal has got. */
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
      now.named = station >= NAMED_FROM;
      // The names belong to the gimbal: they go when it has left the screen.
      now.away = box.bottom < 80 || box.top > screen - 80;
      view.current?.setLayout(now.layout);
      view.current?.setLevel(now.level);
      view.current?.setDrift(window.scrollY / Math.max(1, screen));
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
    <div ref={root} className="gim-world" aria-hidden>
      <span className="gim-world__curtain" />
      <StageView className="gim-world__stage" load={load} onView={onView} poster={<GimbalPoster rtl={rtl} labels={labels} />} />
      {live
        ? createPortal(
            <ol ref={layer} className={`gim-labels${rtl ? " gim-labels--rtl" : ""}`} dir={rtl ? "rtl" : "ltr"} aria-hidden>
              {PARTS.map((name) => {
                const phase = PHASES.findIndex(([part]) => part === name);
                return (
                  <li
                    key={name}
                    ref={(node) => {
                      names.current[name] = node;
                    }}
                  >
                    {phase >= 0 ? <b>{phase + 1}</b> : null}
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

/** The gimbal drawn flat, as it is before the plan: shown until the scene runs, and where it cannot. */
function GimbalPoster({ rtl, labels }: { rtl: boolean; labels: GimbalLabels }) {
  const way = rtl ? -1 : 1;
  // The yoke leans to the side a line starts from.
  const lean = -15 * way;
  return (
    <svg viewBox="-130 -210 260 222" className="gim-world__poster" fill="none" stroke="currentColor" strokeWidth="0.9">
      <path d="M-54 6H54M-46 0H46L7 -10V-56H-7V-10z" strokeOpacity="0.85" />
      <circle cx="0" cy="-62" r="7" fill="currentColor" fillOpacity="0.5" stroke="none" />
      <text x={-34 * way} y="-59" className="gim-world__poster-name">
        {labels.joint}
      </text>
      <g transform={`rotate(${lean} 0 -62)`}>
        <path d="M0 -68V-82M-92 -174A92 92 0 0 0 92 -174" strokeOpacity="0.9" strokeWidth="1.3" />
        <ellipse cx="0" cy="-174" rx="80" ry="15" strokeOpacity="0.75" />
        <ellipse cx="0" cy="-174" rx="64" ry="11" strokeOpacity="0.75" />
        <path d="M-47 -174Q0 -158 47 -174" strokeOpacity="0.55" />
        <path d="M0 -164V-140M-7 -140H7V-128L0 -119L-7 -128z" strokeOpacity="0.6" />
        <circle cx={-33 * way} cy="-180" r="11" strokeOpacity="1" strokeWidth="1.2" />
        <circle cx={-98} cy="-174" r="4" fill="currentColor" stroke="none" />
        <circle cx={98} cy="-174" r="4" fill="currentColor" stroke="none" />
        <circle cx="0" cy="-158" r="3.4" fill="currentColor" stroke="none" />
      </g>
      <text x={-58 * way} y="-204" className="gim-world__poster-name">
        {labels.ball}
      </text>
    </svg>
  );
}
