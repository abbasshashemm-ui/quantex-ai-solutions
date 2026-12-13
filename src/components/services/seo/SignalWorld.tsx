"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import { COUNT, FIELD, MAST, PHONES, reached, reachOf, standing } from "@/components/stage/mast-parts";
import type { MastMarks, MastState, MastView } from "@/components/stage/mast-view";

/**
 * Where the mast has a column of its own beside the page (a wide screen, or a phone on its side);
 * elsewhere it is a band along the foot of the screen. The same test as the wide layout in signal.css.
 */
const WIDE = "(min-width: 1024px), (min-width: 640px) and (max-height: 520px)";

/**
 * How strong the signal is at each of the page's stations: the opening, the
 * summary, what you get, the four steps, the prices and the close. It reaches
 * a few phones to begin with and the whole field once the steps are done.
 */
const SIGNAL_AT = [0.3, 0.33, 0.37, 0.4, 0.55, 0.8, 0.97, 1, 1];

type Labels = {
  /** The page's number, and what the scene is. */
  system: string;
  name: string;
  /** What the count counts, and what the mast is called. */
  reached: string;
  own: string;
};

/**
 * The SEO page's mast: held beside the page (or along the foot of a narrow
 * screen), with what the page hangs on it. Reading down the page strengthens
 * its signal; a scale shows how strong it is, a count says how many phones it
 * has reached, and a mark names the mast.
 */
export function SignalWorld({ rtl, labels }: { rtl: boolean; labels: Labels }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<MastView | null>(null);
  const own = useRef<HTMLSpanElement>(null);
  const counts = useRef<(HTMLElement | null)[]>([]);
  const counted = useRef(-1);
  // What the page last asked for, for a scene that arrives after it.
  const asked = useRef<MastState>({ station: 0, signal: SIGNAL_AT[0], band: false, drift: 0 });
  // The mark is drawn over the stage, which is over the page: it hangs from the document's body while the scene runs.
  const [live, setLive] = useState(false);

  const draw = useCallback((marks: MastMarks) => {
    const el = own.current;
    if (!el) return;
    // Near the right edge of the screen its name stands on the other side of the mark.
    el.toggleAttribute("data-flip", marks.x > window.innerWidth - 150);
    el.style.transform = `translate3d(${marks.x.toFixed(1)}px, ${marks.y.toFixed(1)}px, 0)`;
    el.style.opacity = marks.shown.toFixed(2);
  }, []);

  const load = useCallback(() => import("@/components/stage/mast-view").then((m) => m.mastView({ rtl })), [rtl]);
  const onView = useCallback(
    (next: View | null) => {
      const mast = next as MastView | null;
      view.current = mast;
      setLive(!!mast);
      if (!mast) return;
      mast.set(asked.current);
      mast.onMarks(draw);
    },
    [draw],
  );

  useEffect(() => {
    const page = root.current?.closest<HTMLElement>("article");
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!page || !root.current) return;
    const world = root.current;
    const wide = window.matchMedia(WIDE);
    const stations = [...page.querySelectorAll<HTMLElement>("[data-sig-station]")].map((el) => ({
      el,
      key: Math.min(SIGNAL_AT.length - 1, Number(el.dataset.sigStation) || 0),
    }));
    const steps = [...page.querySelectorAll<HTMLElement>("[data-sig-step]")];
    let raf = 0;

    const layout = () => {
      page.style.setProperty("--head", `${Math.round(header?.getBoundingClientRect().bottom ?? 72)}px`);
      queue();
    };

    /** Which station is being read, how far the next one is, and so how strong the signal is. */
    const measure = () => {
      raf = 0;
      const screen = window.innerHeight;
      // The page is read a little above the middle of the room it has: the whole screen, or what is above the band.
      const line = wide.matches ? screen * 0.56 : world.getBoundingClientRect().top * 0.66;
      let station = 0;
      let signal = SIGNAL_AT[0];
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
        signal = SIGNAL_AT[key] + (SIGNAL_AT[to] - SIGNAL_AT[key]) * through;
      });
      let step = -1;
      steps.forEach((el, i) => {
        if (el.getBoundingClientRect().top < line) step = i;
      });
      const reading = station >= 3 && station < 7;
      steps.forEach((el, i) => el.toggleAttribute("data-active", reading && step === i));

      // The mark belongs to the mast: it goes when the mast has left the screen.
      const box = world.getBoundingClientRect();
      own.current?.toggleAttribute("data-away", box.bottom < 80 || box.top > screen - 80);

      asked.current = { station, signal, band: !wide.matches, drift: window.scrollY / Math.max(1, screen) };
      view.current?.set(asked.current);
      world.style.setProperty("--at", signal.toFixed(4));
      const whole = reached(signal);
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
      {String(reached(SIGNAL_AT[0])).padStart(2, "0")}
    </b>
  );

  return (
    <div ref={root} className="sig-world" aria-hidden>
      <span className="sig-world__curtain" />
      <StageView className="sig-world__stage" load={load} onView={onView} poster={<MastPoster />} />
      {live
        ? createPortal(
            <span ref={own} className="sig-code sig-mark" aria-hidden data-rtl={rtl || undefined}>
              <i />
              <b>{labels.own}</b>
            </span>,
            document.body,
          )
        : null}
      <p className="sig-code sig-world__system">
        {labels.system} / {labels.name}
      </p>
      <p className="sig-code sig-world__count">
        {labels.reached} {count(0)}/{COUNT}
      </p>
      {/* The scale: how strong the signal is, with a pointer that travels along it. */}
      <div className="sig-world__rule">
        <span className="sig-code sig-world__pointer">{count(1)}</span>
      </div>
    </div>
  );
}

/** The mast and its field, drawn flat: shown until the scene runs, and where it cannot. */
function MastPoster() {
  const size = 420;
  const centre = size / 2;
  const ground = 318;
  const scale = 40;
  // The field is seen from a little above: its depth is drawn at a third.
  const squash = 0.32;
  const reach = reachOf(SIGNAL_AT[0]);
  const ring = (radius: number) => ({ cx: centre, cy: ground, rx: (radius * scale).toFixed(1), ry: (radius * scale * squash).toFixed(1) });
  const top = ground - MAST * scale;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="sig-world__poster" fill="none" stroke="currentColor">
      <ellipse {...ring(FIELD + 0.3)} strokeOpacity="0.2" strokeDasharray="2 5" />
      <ellipse {...ring(reach)} strokeOpacity="0.55" strokeDasharray="4 4" />
      <ellipse {...ring(reach * 0.62)} strokeOpacity="0.3" />
      {PHONES.map((phone, i) => {
        // Rounded: the server and the browser do not agree on the last digits of a sine.
        const x = (centre + phone.x * scale).toFixed(1);
        const y = Number((ground + phone.z * scale * squash).toFixed(1));
        return standing(phone, reach) >= 0.5 ? (
          <line key={i} x1={x} y1={y} x2={x} y2={y - 14} strokeWidth="2.4" />
        ) : (
          <line key={i} x1={Number(x) - 5} y1={y} x2={Number(x) + 5} y2={y} strokeOpacity="0.45" />
        );
      })}
      <path
        d={`M${centre} ${ground}V${top}M${centre - 22} ${ground}H${centre + 22}M${centre - 10} ${top + 22}v30M${centre + 10} ${top + 22}v30M${centre - 9} ${top + 58}v22M${centre + 9} ${top + 58}v22`}
        strokeWidth="1.6"
      />
      <circle cx={centre} cy={top - 3} r="3" />
    </svg>
  );
}
