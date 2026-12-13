"use client";

import { useCallback, useEffect, useRef } from "react";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import type { CradleLayout, CradleView } from "@/components/stage/cradle-view";
import { talkAsked, talkBusy } from "./talk-state";

/** From this width the cradle's end balls hang either side of the conversation; under it the cradle hangs in a band above. */
const WIDE = "(min-width: 1100px)";
/** A ball smaller than this on screen has no room under it for a middle label. */
const SMALL = 58;

type Labels = {
  /** What each ball stands for, in reading order: the question, three things the business knows, the answer. */
  balls: string[];
  typing: string;
  person: string;
};

/**
 * The assistants page's cradle, held on screen for the whole page, and the
 * labels under its balls. It swings on its own on the opening screen. After
 * that each question that reaches the middle of the screen sets it off once,
 * the visitor's own questions do the same, and the answer's ball stays out
 * while an answer is being written and while the page hands over to a person.
 */
export function TalkWorld({ rtl, labels }: { rtl: boolean; labels: Labels }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<CradleView | null>(null);
  const names = useRef<(HTMLLIElement | null)[]>([]);
  // What the page last asked for, for a scene that arrives after it.
  const asked = useRef({ layout: "band" as CradleLayout, top: 0, ball: 100, beat: 0, swinging: true, person: false, busy: false });

  const load = useCallback(() => import("@/components/stage/cradle-view").then((m) => m.cradleView({ rtl })), [rtl]);
  const onView = useCallback(
    (next: View | null) => {
      const cradle = next as CradleView | null;
      view.current = cradle;
      if (!cradle) return;
      const now = asked.current;
      cradle.setLayout(now.layout, now.top, now.ball);
      cradle.setBeat(now.beat);
      cradle.setSwinging(now.swinging);
      cradle.setHeld(now.person || now.busy);
      cradle.onMarks((marks) => {
        names.current.forEach((el, i) => {
          // The labels are in reading order; the balls from left to right.
          const mark = marks[rtl ? marks.length - 1 - i : i];
          if (!el || !mark) return;
          el.style.transform = `translate3d(${mark.x.toFixed(1)}px, ${mark.y.toFixed(1)}px, 0)`;
          el.toggleAttribute("data-small", mark.size < SMALL);
        });
      });
    },
    [rtl],
  );

  // How the page is laid out round the cradle, where the header ends, and the ball's width the page's own sizes come to.
  useEffect(() => {
    const page = root.current?.closest<HTMLElement>("article");
    const header = document.querySelector<HTMLElement>(".site-header");
    const probe = root.current?.querySelector<HTMLElement>(".talk-world__ball");
    if (!page || !probe) return;
    const wide = window.matchMedia(WIDE);
    const measure = () => {
      const top = Math.round(header?.getBoundingClientRect().bottom ?? 72);
      page.style.setProperty("--head", `${top}px`);
      Object.assign(asked.current, { layout: wide.matches ? "flank" : "band", top, ball: probe.getBoundingClientRect().width });
      view.current?.setLayout(asked.current.layout, top, asked.current.ball);
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(probe);
    if (header) sizes.observe(header);
    wide.addEventListener("change", measure);
    return () => {
      sizes.disconnect();
      wide.removeEventListener("change", measure);
    };
  }, []);

  // Where the page is, and whether it has reached the handover.
  useEffect(() => {
    const page = root.current?.closest<HTMLElement>("article");
    const thread = page?.querySelector<HTMLElement>("[data-talk-thread]");
    const handover = page?.querySelector<HTMLElement>("[data-talk-handover]");
    if (!page || !thread) return;
    let raf = 0;
    const hold = () => view.current?.setHeld(asked.current.person || asked.current.busy);
    const measure = () => {
      raf = 0;
      const screen = window.innerHeight;
      const box = thread.getBoundingClientRect();
      // The conversation opens as its first words come up the screen.
      const open = Math.min(1, Math.max(0, (screen * 0.92 - box.top) / (screen * 0.55)));
      const through = Math.min(1, Math.max(0, (screen / 2 - box.top) / Math.max(1, box.height)));
      const beat = Math.round((open + through * 4) * 1000) / 1000;
      const swinging = open < 0.5;
      const turn = handover?.getBoundingClientRect();
      const person = !!turn && turn.top < screen * 0.5 && turn.bottom > screen * 0.25;
      Object.assign(asked.current, { beat, swinging, person });
      view.current?.setBeat(beat);
      view.current?.setSwinging(swinging);
      hold();
      page.style.setProperty("--open", open.toFixed(3));
      root.current?.toggleAttribute("data-person", person);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    const sizes = new ResizeObserver(queue);
    sizes.observe(page);
    window.addEventListener("scroll", queue, { passive: true });

    // Each question sets the cradle off as it crosses the line the page is read at.
    const questions = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) view.current?.ask();
      },
      { rootMargin: "-58% 0px -41% 0px" },
    );
    page.querySelectorAll("[data-talk-ask]").forEach((el) => questions.observe(el));

    // And so do the visitor's own, with the answer's ball out until the answer is in.
    let sent = talkAsked.get();
    const stops = [
      talkAsked.follow((count) => {
        if (count !== sent) view.current?.ask();
        sent = count;
      }),
      talkBusy.follow((busy) => {
        asked.current.busy = busy;
        hold();
        root.current?.toggleAttribute("data-busy", busy);
      }),
    ];
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      questions.disconnect();
      window.removeEventListener("scroll", queue);
      stops.forEach((stop) => stop());
    };
  }, []);

  return (
    <div ref={root} className="talk-world" aria-hidden>
      <span className="talk-world__curtain" />
      <span className="talk-world__ball" />
      <StageView className="talk-world__stage" load={load} onView={onView} poster={<CradlePoster count={labels.balls.length} />} />
      <span className="talk-world__scrim" />
      <ol className="talk-world__balls">
        {labels.balls.map((name, i) => (
          <li
            key={name}
            ref={(node) => {
              names.current[i] = node;
            }}
            data-end={i === 0 || i === labels.balls.length - 1 || undefined}
          >
            {i === labels.balls.length - 1 ? (
              <>
                <span data-when="rest">{name}</span>
                <span data-when="busy">{labels.typing}</span>
                <span data-when="person">{labels.person}</span>
              </>
            ) : (
              name
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The cradle at rest, drawn flat: shown until the scene runs, and where it cannot. */
function CradlePoster({ count }: { count: number }) {
  const balls = Array.from({ length: count }, (_, i) => 300 + (i - (count - 1) / 2) * 70);
  return (
    <svg viewBox="0 0 600 220" className="talk-world__poster" fill="none" stroke="currentColor">
      <line x1="0" y1="24" x2="600" y2="24" strokeOpacity="0.5" />
      {balls.map((x) => (
        <g key={x}>
          <line x1={x} y1="24" x2={x} y2="130" strokeOpacity="0.4" />
          <circle cx={x} cy="165" r="35" strokeOpacity="0.8" strokeWidth="1.5" />
        </g>
      ))}
    </svg>
  );
}
