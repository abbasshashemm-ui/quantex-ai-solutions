"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import { FLEX, give, HALF, JOINTS, MEMBERS, SELF, SPAN } from "@/components/stage/span-parts";
import type { SpanMarks, SpanState, SpanView, Spot } from "@/components/stage/span-view";

/**
 * A screen too short to give the bridge a band (a phone on its side): there it has a column of its
 * own beside the page. The same test as that layout in span.css.
 */
const BESIDE = "(min-width: 640px) and (max-height: 520px)";

/** The loads crossing and the sag at the start, before the scene says otherwise. */
const LOADS = 3;
const SAG = Math.round(FLEX * SELF * 100);

type Labels = {
  /** What the two readouts measure. */
  load: string;
  sag: string;
  /** The bridge's states in order: as found, then one for each thing done to it. */
  phases: string[];
};

/** The room over the bridge, in CSS pixels, that the flags at its ends stand in. */
const FLAGS = 44;

/** The station each of the bridge's states begins at: as found, the review, the test, the plan's three phases, the agreement. */
const PHASE_FROM = [0, 3, 4, 5, 6, 7, 8];

/**
 * The System Design page's bridge. It stands at the foot of the screen, in
 * the page itself: the words go down behind it and are lost there, and what
 * is over it is drawn up through them. Reading down the page works on the
 * bridge. What the page says of it stands on it: a flag at each end, one
 * naming the state it is in and one counting the loads crossing, and a mark
 * on its lowest point saying how far it sags.
 */
export function SpanWorld({ rtl, labels }: { rtl: boolean; labels: Labels }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<SpanView | null>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const flags = useRef<(HTMLSpanElement | null)[]>([]);
  const sag = useRef<HTMLElement>(null);
  const load = useRef<HTMLElement>(null);
  const state = useRef<HTMLElement>(null);
  const shown = useRef({ sag: SAG, load: LOADS });
  const phase = useRef(0);
  // What the page last asked for, for a scene that arrives after it.
  const asked = useRef<SpanState>({ station: 0, drift: 0 });
  // The mark and the flags are drawn over the stage, which is over the page: they hang from the document's body while the scene runs.
  const [live, setLive] = useState(false);

  const draw = useCallback((marks: SpanMarks) => {
    /** Puts a label on its point of the bridge. One past `flip` across the screen reads on the point's other side. */
    const place = (el: HTMLElement | null, at: Spot, flip: number) => {
      if (!el) return;
      el.toggleAttribute("data-flip", at.x > flip);
      el.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`;
      el.style.opacity = at.shown.toFixed(2);
    };
    place(mark.current, marks, window.innerWidth - 130);
    marks.ends.forEach((end, i) => {
      place(flags.current[i], end, window.innerWidth / 2);
      // Seen along its length the bridge's far end is behind its middle: a flag that would stand on the mark is not flown.
      const el = flags.current[i];
      if (el && Math.abs(end.x - marks.x) < 110 && Math.abs(end.y - marks.y) < 46) el.style.opacity = "0";
    });
    if (marks.sag !== shown.current.sag) {
      shown.current.sag = marks.sag;
      if (sag.current) sag.current.textContent = String(marks.sag).padStart(2, "0");
    }
    if (marks.load !== shown.current.load) {
      shown.current.load = marks.load;
      if (load.current) load.current.textContent = String(marks.load).padStart(2, "0");
    }
  }, []);

  const factory = useCallback(() => import("@/components/stage/span-view").then((m) => m.spanView({ rtl })), [rtl]);
  const onView = useCallback(
    (next: View | null) => {
      const span = next as SpanView | null;
      view.current = span;
      setLive(!!span);
      if (!span) return;
      span.set(asked.current);
      span.onMarks(draw);
    },
    [draw],
  );

  // The mark and the flags arrive with the scene, after the page has been read some way: they say what is so now.
  useEffect(() => {
    if (!live) return;
    shown.current = { sag: NaN, load: NaN };
    if (state.current) state.current.textContent = labels.phases[phase.current];
  }, [live, labels.phases]);

  useEffect(() => {
    const page = root.current?.closest<HTMLElement>("article");
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!page || !root.current) return;
    const world = root.current;
    const beside = window.matchMedia(BESIDE);
    const stations = [...page.querySelectorAll<HTMLElement>("[data-spn-station]")].map((el) => ({ el, key: Number(el.dataset.spnStation) || 0 }));
    // What is lit while the page is between two stations: a step, a phase of the plan, a state on the strip.
    const lit = [...page.querySelectorAll<HTMLElement>("[data-spn-lit]")].map((el) => {
      const [from, to] = (el.dataset.spnLit ?? "").split(",").map(Number);
      return { el, from, to };
    });
    let raf = 0;

    const layout = () => {
      page.style.setProperty("--head", `${Math.round(header?.getBoundingClientRect().bottom ?? 72)}px`);
      queue();
    };

    /** Which station is being read, and how far the next one is. */
    const measure = () => {
      raf = 0;
      const screen = window.innerHeight;
      const head = header?.getBoundingClientRect().bottom ?? 72;
      const box = world.getBoundingClientRect();
      // The page is read a little below the middle of the room it has: the whole screen, or what is between the header and the band.
      const line = beside.matches ? screen * 0.56 : head + (Math.min(box.top, screen) - head) * 0.62;
      let station = 0;
      stations.forEach(({ el, key }, i) => {
        const top = el.getBoundingClientRect().top;
        if (i > 0 && top >= line) return;
        const next = stations[i + 1];
        const gap = next ? next.el.getBoundingClientRect().top - top : 0;
        // The opening is at the top of the page, above the line it would be read on: its way to the next station is the scroll itself.
        const gone = i === 0 ? window.scrollY / Math.max(1, gap - line + top + window.scrollY) : (line - top) / Math.max(1, gap);
        station = key + ((next?.key ?? key) - key) * (next ? Math.min(1, Math.max(0, gone)) : 0);
      });
      for (const { el, from, to } of lit) el.toggleAttribute("data-active", station >= from && station < to);
      // The state the bridge is in, for the flag that names it.
      phase.current = Math.max(0, PHASE_FROM.findLastIndex((from) => station >= from));
      const name = labels.phases[phase.current];
      if (state.current && state.current.textContent !== name) state.current.textContent = name;

      // What stands on the bridge goes when the bridge has left the screen.
      const away = box.bottom < 80 || box.top > screen - 80;
      for (const el of [mark.current, ...flags.current]) el?.toggleAttribute("data-away", away);

      // The bridge is composed in the room this box gives it, under the heads of its flags.
      const room = box.height - FLAGS;
      asked.current = { station, drift: window.scrollY / Math.max(1, screen), room };
      view.current?.set(asked.current);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };

    layout();
    measure();
    const sizes = new ResizeObserver(layout);
    sizes.observe(page);
    if (header) sizes.observe(header);
    beside.addEventListener("change", layout);
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      beside.removeEventListener("change", layout);
      window.removeEventListener("scroll", queue);
    };
  }, [labels.phases]);

  return (
    <div ref={root} className="spn-world" aria-hidden>
      <span className="spn-world__curtain" />
      <StageView className="spn-world__stage" load={factory} onView={onView} poster={<SpanPoster />} />
      {live
        ? createPortal(
            <div className="spn-code spn-marks" aria-hidden data-rtl={rtl || undefined}>
              <span ref={mark} className="spn-mark">
                <i />
                <span>
                  {labels.sag} <b ref={sag}>{String(SAG).padStart(2, "0")}</b>
                </span>
              </span>
              <span
                ref={(node) => {
                  flags.current[0] = node;
                }}
                className="spn-flag"
              >
                <b ref={state}>{labels.phases[0]}</b>
              </span>
              <span
                ref={(node) => {
                  flags.current[1] = node;
                }}
                className="spn-flag"
              >
                <span>
                  {labels.load} <b ref={load}>{String(LOADS).padStart(2, "0")}</b>
                </span>
              </span>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

/** The bridge drawn flat and square on, sagging as it does at the start: shown until the scene runs, and where it cannot. */
function SpanPoster() {
  const scale = 44;
  const width = 520;
  const height = 190;
  const deck = 128;
  // Rounded: the server and the browser do not agree on the last digits of a sine.
  const px = (x: number) => Number((width / 2 + x * scale).toFixed(1));
  const py = (x: number, y: number) => Number((deck - (y - FLEX * SELF * give(x)) * scale).toFixed(1));
  const front = MEMBERS.filter((m) => JOINTS[m.a].z === HALF && JOINTS[m.b].z === HALF && m.gap === undefined);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="spn-world__poster" fill="none" stroke="currentColor">
      <path d={`M0 ${deck}H${px(-SPAN / 2)}V${height}M${width} ${deck}H${px(SPAN / 2)}V${height}`} strokeOpacity="0.4" />
      <path d={`M${px(-SPAN / 2)} ${deck}H${px(SPAN / 2)}`} strokeOpacity="0.7" strokeDasharray="5 4" />
      {front.map((m, i) => {
        const [a, b] = [JOINTS[m.a], JOINTS[m.b]];
        return (
          <line
            key={i}
            x1={px(a.x)}
            y1={py(a.x, a.y)}
            x2={px(b.x)}
            y2={py(b.x, b.y)}
            strokeWidth={m.role === "chord" ? 2.4 : 1.4}
            strokeOpacity={m.weak === undefined ? 1 : 0.35}
          />
        );
      })}
      {[-2.6, 0.4, 2.9].map((x) => (
        <circle key={x} cx={px(x)} cy={py(x, 0.3)} r={scale * 0.24} strokeWidth="1.6" />
      ))}
    </svg>
  );
}
