"use client";

import { useCallback, useEffect, useRef } from "react";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import { BEAT, GATES } from "@/components/stage/line-constants";
import type { LineView } from "@/components/stage/line-view";
import { lineBeat, lineLive, useLineStopped } from "./line-state";

/** A gate smaller than this on screen has no label; under the second size it keeps only its number. */
const SMALL = 34;
const NAMED = 96;
/** Two labels closer than this, in pixels, would run into each other. */
const CLEAR = 64;

/**
 * The automation page's line: one scene held behind the whole page. Each part
 * of the page says where along the line it is (`data-beat`, one number to hold
 * there or two to travel between), and the scroll between them moves the
 * camera. The gates carry their numbers, and their tools' names until the page
 * turns to what each station delivers.
 */
export function LineWorld({ rtl, gates }: { rtl: boolean; gates: string[] }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<LineView | null>(null);
  const labels = useRef<(HTMLLIElement | null)[]>([]);
  // What the page last asked for, for a scene that arrives after it.
  const asked = useRef<{ beat: number; live: number | null }>({ beat: 0, live: null });
  const stopped = useLineStopped();

  const load = useCallback(() => import("@/components/stage/line-view").then((m) => m.lineView({ rtl })), [rtl]);
  const onView = useCallback(
    (next: View | null) => {
      const line = next as LineView | null;
      view.current = line;
      if (!line) return;
      line.setRunning(!stopped);
      line.setBeat(asked.current.beat);
      line.setLive(asked.current.live);
      line.onGates((marks) => {
        // Nearest first: where gates crowd together in the distance, the further ones go without.
        const order = marks.map((_, i) => i).sort((x, y) => marks[y].size - marks[x].size);
        const placed: { x: number; y: number }[] = [];
        for (const i of order) {
          const mark = marks[i];
          const el = labels.current[i];
          if (!el) continue;
          const shown = mark.size >= SMALL && !placed.some((at) => Math.abs(at.x - mark.x) < CLEAR && Math.abs(at.y - mark.y) < CLEAR / 2);
          el.style.opacity = shown ? "1" : "0";
          if (!shown) continue;
          placed.push(mark);
          el.style.transform = `translate3d(${mark.x.toFixed(1)}px, ${mark.y.toFixed(1)}px, 0)`;
          el.style.setProperty("--lit", mark.lit.toFixed(2));
          el.toggleAttribute("data-small", mark.size < NAMED);
        }
      });
    },
    // The running state is passed on below as it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    view.current?.setRunning(!stopped);
  }, [stopped]);

  // The scene follows what the page publishes, whenever it arrives.
  useEffect(() => {
    const stops = [
      lineBeat.follow((beat) => {
        asked.current.beat = beat;
        view.current?.setBeat(beat);
        root.current?.toggleAttribute("data-plain", beat > BEAT.words + 0.6);
        root.current?.toggleAttribute("data-centred", beat > BEAT.order + 0.5);
      }),
      lineLive.follow((count) => {
        asked.current.live = count;
        view.current?.setLive(count);
      }),
    ];
    return () => stops.forEach((stop) => stop());
  }, []);

  // Where the page is: between the parts on either side of the middle of the screen.
  useEffect(() => {
    const page = root.current?.closest("article");
    if (!page) return;
    const parts = [...page.querySelectorAll<HTMLElement>("[data-beat]")].map((el) => {
      const [from, to = from] = el.dataset.beat!.split(" ").map(Number);
      return { el, from, to };
    });
    let raf = 0;
    const measure = () => {
      raf = 0;
      const screen = window.innerHeight;
      const middle = screen / 2;
      let beat = parts[0]?.from ?? 0;
      let before: { y: number; beat: number } | null = null;
      for (const part of parts) {
        const box = part.el.getBoundingClientRect();
        // A part holds its place while it fills the screen; one taller than the screen travels across its own beats.
        const half = Math.min(box.height, screen) / 2;
        for (const stop of [
          { y: box.top + half, beat: part.from },
          { y: box.bottom - half, beat: part.to },
        ]) {
          if (stop.y <= middle) beat = stop.beat;
          else if (before && before.y <= middle) {
            beat = before.beat + ((stop.beat - before.beat) * (middle - before.y)) / Math.max(1, stop.y - before.y);
          }
          before = stop;
        }
      }
      lineBeat.set(Math.round(beat * 1000) / 1000);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    const sizes = new ResizeObserver(queue);
    sizes.observe(page);
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      window.removeEventListener("scroll", queue);
    };
  }, []);

  return (
    <div ref={root} className="line-world" aria-hidden>
      <StageView className="line-world__stage" load={load} onView={onView} poster={<LinePoster rtl={rtl} />} />
      <span className="line-world__scrim" />
      <ol className="line-world__gates">
        {gates.map((gate, i) => (
          <li
            key={gate}
            ref={(node) => {
              labels.current[i] = node;
            }}
          >
            <span className="line-world__gate-index">{String(i + 1).padStart(2, "0")}</span>
            <span className="line-world__gate-name">{gate}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The straight line, drawn flat: shown until the scene runs, and where it cannot. */
function LinePoster({ rtl }: { rtl: boolean }) {
  const gates = Array.from({ length: GATES }, (_, i) => 70 + i * 92);
  return (
    <svg viewBox="0 0 600 200" className="line-world__poster" style={rtl ? { transform: "scaleX(-1)" } : undefined}>
      <line x1="0" y1="100" x2="600" y2="100" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1" />
      {gates.map((x, i) => (
        <rect
          key={x}
          x={x - 14 - i * 1.5}
          y={86 - i * 1.5}
          width={28 + i * 3}
          height={28 + i * 3}
          rx="6"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.8"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}
