"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import { AHEAD, angleOf, CARD, COUNT, DRUM, TALLER } from "@/components/stage/card-index-parts";
import type { CardIndexMarks, CardIndexState, CardIndexView } from "@/components/stage/card-index-view";

/** From this width the wheel has a column of its own beside the page; under it, a band along the foot of the screen. */
const WIDE = "(min-width: 1024px)";

/**
 * How many cards are still ahead of the page's own at each of the page's
 * stations: the opening, the summary, what you get, the four steps, the
 * prices and the close. The last step brings it to the top.
 */
const AHEAD_AT = [AHEAD, 40, 33, 25, 19, 12, 5, 0, 0];

type Labels = {
  /** The page's number, and what the wheel is. */
  system: string;
  name: string;
  /** What the count counts, and what the page's card is called. */
  ahead: string;
  own: string;
};

/**
 * The SEO page's card index: the wheel, held beside the page (or along the
 * foot of a narrow screen), and what the page hangs on it. Reading down the
 * page turns the wheel, a card at a time; a rule counts the cards still ahead
 * of the page's own, and a mark follows that card wherever it can be seen.
 */
export function IndexWorld({ rtl, labels }: { rtl: boolean; labels: Labels }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<CardIndexView | null>(null);
  const own = useRef<HTMLSpanElement>(null);
  const counts = useRef<(HTMLElement | null)[]>([]);
  const counted = useRef(-1);
  // What the page last asked for, for a scene that arrives after it.
  const asked = useRef<CardIndexState>({ station: 0, ahead: AHEAD, band: false, drift: 0 });
  // The mark is drawn over the stage, which is over the page: it hangs from the document's body while the scene runs.
  const [live, setLive] = useState(false);

  const draw = useCallback((marks: CardIndexMarks) => {
    const el = own.current;
    if (!el) return;
    // Near the right edge of the screen its name stands on the other side of the mark.
    el.toggleAttribute("data-flip", marks.x > window.innerWidth - 150);
    el.style.transform = `translate3d(${marks.x.toFixed(1)}px, ${marks.y.toFixed(1)}px, 0)`;
    el.style.opacity = marks.shown.toFixed(2);
  }, []);

  const load = useCallback(() => import("@/components/stage/card-index-view").then((m) => m.cardIndexView({ rtl })), [rtl]);
  const onView = useCallback(
    (next: View | null) => {
      const wheel = next as CardIndexView | null;
      view.current = wheel;
      setLive(!!wheel);
      if (!wheel) return;
      wheel.set(asked.current);
      wheel.onMarks(draw);
    },
    [draw],
  );

  useEffect(() => {
    const page = root.current?.closest<HTMLElement>("article");
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!page || !root.current) return;
    const world = root.current;
    const wide = window.matchMedia(WIDE);
    const stations = [...page.querySelectorAll<HTMLElement>("[data-ndx-station]")].map((el) => ({
      el,
      key: Math.min(AHEAD_AT.length - 1, Number(el.dataset.ndxStation) || 0),
    }));
    const steps = [...page.querySelectorAll<HTMLElement>("[data-ndx-step]")];
    let raf = 0;

    const layout = () => {
      page.style.setProperty("--head", `${Math.round(header?.getBoundingClientRect().bottom ?? 72)}px`);
      queue();
    };

    /** Which station is being read, how far the next one is, and so how far the wheel has turned. */
    const measure = () => {
      raf = 0;
      const screen = window.innerHeight;
      // The page is read a little above the middle of the room it has: the whole screen, or what is above the band.
      const line = wide.matches ? screen * 0.56 : world.getBoundingClientRect().top * 0.66;
      let station = 0;
      let ahead = AHEAD_AT[0];
      stations.forEach(({ el, key }, i) => {
        const top = el.getBoundingClientRect().top;
        if (i > 0 && top >= line) return;
        const next = stations[i + 1];
        const gap = next ? next.el.getBoundingClientRect().top - top : 0;
        // The opening is at the top of the page, above the line it would be read on: its way to the next station is the scroll itself.
        const gone = i === 0 ? window.scrollY / Math.max(1, gap - line + top + window.scrollY) : (line - top) / Math.max(1, gap);
        const through = next ? Math.min(1, Math.max(0, gone)) : 0;
        const to = next?.key ?? key;
        station = key + (to - key) * through;
        ahead = AHEAD_AT[key] + (AHEAD_AT[to] - AHEAD_AT[key]) * through;
      });
      let step = -1;
      steps.forEach((el, i) => {
        if (el.getBoundingClientRect().top < line) step = i;
      });
      const reading = station >= 3 && station < 7;
      steps.forEach((el, i) => el.toggleAttribute("data-active", reading && step === i));

      // The mark belongs to the wheel: it goes when the wheel has left the screen.
      const box = world.getBoundingClientRect();
      own.current?.toggleAttribute("data-away", box.bottom < 80 || box.top > screen - 80);

      asked.current = { station, ahead, band: !wide.matches, drift: window.scrollY / Math.max(1, screen) };
      view.current?.set(asked.current);
      world.style.setProperty("--at", (1 - ahead / AHEAD).toFixed(4));
      const whole = Math.round(ahead);
      if (whole !== counted.current) {
        counted.current = whole;
        for (const el of counts.current) if (el) el.textContent = String(whole).padStart(2, "0");
      }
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
  }, []);

  const count = (i: number) => (
    <b
      ref={(node) => {
        counts.current[i] = node;
      }}
    >
      {AHEAD}
    </b>
  );

  return (
    <div ref={root} className="ndx-world" aria-hidden>
      <span className="ndx-world__curtain" />
      <StageView className="ndx-world__stage" load={load} onView={onView} poster={<WheelPoster rtl={rtl} />} />
      {live
        ? createPortal(
            <span ref={own} className="ndx-code ndx-mark" aria-hidden data-rtl={rtl || undefined}>
              <i />
              <b>{labels.own}</b>
            </span>,
            document.body,
          )
        : null}
      <p className="ndx-code ndx-world__system">
        {labels.system} / {labels.name}
      </p>
      <p className="ndx-code ndx-world__count">
        {labels.ahead} {count(0)}
      </p>
      {/* The rule: one tick a card, and a pointer that travels along it as the cards ahead run out. */}
      <div className="ndx-world__rule">
        <span className="ndx-code ndx-world__pointer">{count(1)}</span>
      </div>
    </div>
  );
}

/** The wheel from its end, drawn flat: shown until the scene runs, and where it cannot. */
function WheelPoster({ rtl }: { rtl: boolean }) {
  const scale = 100;
  const size = 420;
  const centre = size / 2;
  const spoke = (degrees: number, from: number, to: number) => {
    // Upright is up the page; a card leans towards the reader, who is on the side the page's words are.
    const a = (degrees * Math.PI) / 180;
    const [x, y] = [Math.sin(a), -Math.cos(a)];
    // Rounded: the server and the browser do not agree on the last digits of a sine.
    const at = (along: number, reach: number) => (centre + along * reach * scale).toFixed(1);
    return { x1: at(x, from), y1: at(y, from), x2: at(x, to), y2: at(y, to) };
  };
  const reach = DRUM + CARD.height + CARD.tab;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="ndx-world__poster"
      fill="none"
      stroke="currentColor"
      style={rtl ? undefined : { transform: "scaleX(-1)" }}
    >
      <circle cx={centre} cy={centre} r={DRUM * scale} strokeOpacity="0.7" />
      <circle cx={centre} cy={centre} r={0.3 * scale} strokeOpacity="0.4" />
      {Array.from({ length: COUNT }, (_, i) =>
        i === AHEAD ? (
          <line key={i} {...spoke(angleOf(i), DRUM, reach + TALLER)} strokeWidth="2.4" />
        ) : (
          <line key={i} {...spoke(angleOf(i), DRUM, reach - (i % 5 ? CARD.tab : 0))} strokeOpacity="0.42" />
        ),
      )}
      <path d={`M${centre - 85} ${size - 8}L${centre - 14} ${centre}M${centre + 85} ${size - 8}L${centre + 14} ${centre}M${centre - 110} ${size - 8}H${centre + 110}`} strokeOpacity="0.55" />
    </svg>
  );
}
