"use client";

import { useCallback, useEffect, useRef } from "react";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import { BUILT, HIGH, PARTS, SCREEN, WIDE as ACROSS } from "@/components/stage/drawing-parts";
import type { DrawingMarks, DrawingRoom, DrawingState, DrawingView } from "@/components/stage/drawing-view";

/** From this width the parts list is six columns under the view, each under its own part. */
const WIDE = "(min-width: 1024px)";

/** The sheets, in page order. */
const SHEET = { arrangement: 0, elevation: 1, parts: 2, sequence: 3, built: 4, approval: 5 } as const;

type Labels = {
  /** The drawing's number, and the name of what it draws. */
  system: string;
  name: string;
  scale: string;
  /** Under the elevation: the built half, the half still on the drawing, and the whole. */
  built: string;
  drawn: string;
  whole: string;
  /** Under the finished assembly. */
  finished: string;
};

/** What the assembly shows on each sheet; the sequence's four operations each have their own. */
function stateFor(sheet: number, op: number, through: number, drift: number, pitch = 0, middle = 0): DrawingState {
  const still = { flat: 0, front: 0, pitch: 0, middle: 0, on: false, shows: 0, drift };
  if (sheet === SHEET.arrangement) return { ...still, explode: 0.4, made: BUILT };
  if (sheet === SHEET.elevation) return { ...still, flat: 1, explode: 0.5, made: BUILT };
  if (sheet === SHEET.parts) return { ...still, explode: 1, made: PARTS.length, pitch, middle };
  if (sheet === SHEET.sequence) {
    // Measured: every part back on the drawing. A first part or two built and tried. The rest built, closing up. Then it is switched on.
    if (op <= 0) return { ...still, explode: 1, made: 0 };
    if (op === 1) return { ...still, explode: 0.85, made: 2 };
    if (op === 2) {
      const done = Math.min(1, through * 1.3);
      return { ...still, explode: 0.85 - 0.55 * done, made: 2 + (PARTS.length - 2) * done };
    }
    return { ...still, explode: 0, made: PARTS.length, on: true };
  }
  // Built, it is turned to the reader with recent work on its screen; for approval it is square on, under its dimension line.
  if (sheet === SHEET.built) return { ...still, explode: 0, made: PARTS.length, on: true, front: 0.6, shows: 1 };
  return { ...still, explode: 0, made: PARTS.length, on: true, front: 1 };
}

/**
 * The custom software page's drawing: the assembly in a band held across the
 * top of the page, and what a drawing hangs on it. Which sheet of the page is
 * being read decides how the assembly is shown: partly built, flat as an
 * elevation with its dimension lines, apart with its parts numbered, built
 * step by step, and whole, with `shot` (a picture of recent work) on its
 * screen.
 */
export function DrawingWorld({ rtl, labels, shot }: { rtl: boolean; labels: Labels; shot?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<DrawingView | null>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const dims = useRef<(HTMLSpanElement | null)[]>([]);
  const leaders = useRef<SVGPathElement>(null);
  const lines = useRef<SVGPathElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const counted = useRef(-1);
  // What the page last asked for, for a scene that arrives after it, and what the marks are drawn by.
  const asked = useRef({
    state: stateFor(0, 0, 0, 0),
    room: { top: 40, right: 24, bottom: 28, left: 24 } as DrawingRoom,
    sheet: 0,
    wide: false,
    /** Where each column of the parts list is, across the view. */
    columns: [] as number[],
    /** The view's height. */
    height: 0,
  });

  const draw = useCallback(
    (marks: DrawingMarks) => {
      const { sheet, wide, columns, height } = asked.current;
      const made = Math.floor(marks.made + 0.02);
      if (made !== counted.current && count.current) {
        counted.current = made;
        count.current.textContent = String(made);
      }

      // The parts' numbers: on a wide page along the foot of the view, each over its column and tied to its part; otherwise over the part's free corner.
      const shelf = wide && columns.length === marks.parts.length;
      let ties = "";
      marks.parts.forEach((part, i) => {
        const el = items.current[i];
        if (!el) return;
        const x = shelf ? columns[i] : part.cornerX + (rtl ? -6 : 6);
        const y = shelf ? height - 13 : part.cornerY - 10;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        if (shelf) ties += `M${part.x.toFixed(1)} ${(part.y + part.r * 0.4).toFixed(1)}L${x.toFixed(1)} ${(height - 26).toFixed(1)}`;
      });
      leaders.current?.setAttribute("d", sheet === SHEET.parts ? ties : "");

      // The dimension lines under a view that is square on: two halves and the whole from the side, or the whole alone from the front once it is all built.
      const flat = sheet === SHEET.elevation || sheet === SHEET.approval;
      const spans: [from: number, to: number, tier: number][] =
        sheet === SHEET.elevation
          ? [
              [marks.start, marks.split, 0],
              [marks.split, marks.end, 0],
              [marks.start, marks.end, 1],
            ]
          : [
              [0, 0, 0],
              [0, 0, 0],
              [marks.start, marks.end, 0],
            ];
      let ruled = "";
      spans.forEach(([from, to, tier], i) => {
        const el = dims.current[i];
        const length = Math.abs(to - from);
        if (el) {
          el.style.transform = `translate3d(${((from + to) / 2).toFixed(1)}px, ${(marks.bottom + 14 + tier * 26).toFixed(1)}px, 0)`;
          el.style.width = `${Math.max(0, length - 14).toFixed(0)}px`;
          el.toggleAttribute("data-on", flat && length > 1);
        }
        if (!flat || length <= 1) return;
        const y = marks.bottom + 30 + tier * 26;
        for (const x of [from, to]) {
          // A line down from the part to the dimension, and the stroke that ends the dimension there.
          ruled += `M${x.toFixed(1)} ${(marks.bottom + 6 + tier * 26).toFixed(1)}V${(y + 5).toFixed(1)}M${(x - 3.5).toFixed(1)} ${(y + 3.5).toFixed(1)}l7 -7`;
        }
        ruled += `M${from.toFixed(1)} ${y.toFixed(1)}H${to.toFixed(1)}`;
      });
      lines.current?.setAttribute("d", ruled);
    },
    [rtl],
  );

  const load = useCallback(() => import("@/components/stage/drawing-view").then((m) => m.drawingView({ rtl, shot })), [rtl, shot]);
  const onView = useCallback(
    (next: View | null) => {
      const drawing = next as DrawingView | null;
      view.current = drawing;
      if (!drawing) return;
      drawing.set(asked.current.state);
      drawing.setRoom(asked.current.room);
      drawing.onMarks(draw);
    },
    [draw],
  );

  useEffect(() => {
    const page = root.current?.closest<HTMLElement>("article");
    const stage = root.current?.querySelector<HTMLElement>(".dwg-world__stage");
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!page || !stage || !root.current) return;
    const world = root.current;
    const wide = window.matchMedia(WIDE);
    const sheets = [...page.querySelectorAll<HTMLElement>("[data-dwg-sheet]")];
    const ops = [...page.querySelectorAll<HTMLElement>("[data-dwg-op]")];
    const columns = [...page.querySelectorAll<HTMLElement>("[data-dwg-col]")];
    let raf = 0;

    /** How the page is laid out round the view: where the header ends, and where the parts list's columns stand. */
    const layout = () => {
      const top = Math.round(header?.getBoundingClientRect().bottom ?? 72);
      page.style.setProperty("--head", `${top}px`);
      const box = stage.getBoundingClientRect();
      asked.current.wide = wide.matches;
      asked.current.height = box.height;
      asked.current.columns = wide.matches
        ? columns.map((column) => {
            const at = column.getBoundingClientRect();
            return at.left + at.width / 2 - box.left;
          })
        : [];
      queue();
    };

    /** Which sheet is being read, and what the assembly shows for it. */
    const measure = () => {
      raf = 0;
      const screen = window.innerHeight;
      const foot = world.getBoundingClientRect().bottom;
      // The page is read a little under the view.
      const line = foot + (screen - foot) * 0.4;
      let sheet = 0;
      sheets.forEach((el, i) => {
        if (el.getBoundingClientRect().top < line) sheet = i;
      });
      let op = 0;
      let through = 0;
      ops.forEach((el, i) => {
        const at = el.getBoundingClientRect();
        if (at.top < line) {
          op = i;
          through = Math.min(1, Math.max(0, (line - at.top) / Math.max(1, at.height)));
        }
      });
      ops.forEach((el, i) => el.toggleAttribute("data-active", sheet === SHEET.sequence && op === i));

      const across = asked.current.columns;
      const [first, last] = [across[0], across[across.length - 1]];
      const pitch = across.length > 1 ? Math.abs(last - first) / (across.length - 1) : 0;
      const state = stateFor(sheet, op, through, window.scrollY / Math.max(1, screen), pitch, (first + last) / 2);
      const side = Math.max(20, stage.clientWidth * 0.05);
      const flat = state.flat > 0.5 || state.front > 0.9;
      const room: DrawingRoom = {
        // The parts' numbers stand over them where they are not along the foot of the view.
        top: sheet === SHEET.parts && !asked.current.wide ? 64 : 44,
        right: side,
        // Under a view that is square on its dimension lines; under the parts, on a wide page, their numbers.
        bottom: flat ? (sheet === SHEET.elevation ? 86 : 60) : sheet === SHEET.parts && asked.current.wide ? 46 : 26,
        left: side,
      };
      Object.assign(asked.current, { state, room, sheet });
      view.current?.set(state);
      view.current?.setRoom(room);
      world.dataset.sheet = String(sheet);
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

  return (
    <div ref={root} className="dwg-world" aria-hidden data-sheet="0">
      <span className="dwg-world__curtain" />
      <StageView className="dwg-world__stage" load={load} onView={onView} poster={<DrawingPoster rtl={rtl} />}>
        <svg className="dwg-world__lines">
          <path ref={leaders} className="dwg-world__leaders" />
          <path ref={lines} className="dwg-world__ruled" />
        </svg>
        <ol className="dwg-world__items">
          {PARTS.map((_, i) => (
            <li
              key={i}
              ref={(node) => {
                items.current[i] = node;
              }}
            >
              {String(i + 1).padStart(2, "0")}
            </li>
          ))}
        </ol>
        {[labels.built, labels.drawn, labels.whole].map((label, i) => (
          <span
            key={i}
            ref={(node) => {
              dims.current[i] = node;
            }}
            className="dwg-world__dim"
          >
            {/* The whole's line reads differently once everything is built. */}
            {i === 2 ? (
              <>
                <span data-when="elevation">{label}</span>
                <span data-when="approval">{labels.finished}</span>
              </>
            ) : (
              label
            )}
          </span>
        ))}
      </StageView>
      <p className="dwg-code dwg-world__system">
        {labels.system}
        <span className="dwg-world__name"> / {labels.name}</span>
      </p>
      <p className="dwg-code dwg-world__count">
        {labels.built} <span ref={count}>{BUILT}</span>/{PARTS.length}
      </p>
      <p className="dwg-code dwg-world__scale">{labels.scale}</p>
      <span className="dwg-world__frame" />
    </div>
  );
}

/** The assembly a little apart, drawn flat: shown until the scene runs, and where it cannot. */
function DrawingPoster({ rtl }: { rtl: boolean }) {
  const unit = 150;
  // Each part stands this far behind the one before it, across and up the sheet.
  const step = { x: 54, y: -15 };
  const last = PARTS.length - 1;
  const width = ACROSS * unit + step.x * last + 24;
  const height = HIGH * unit - step.y * last + 24;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="dwg-world__poster"
      fill="var(--ground, #161616)"
      stroke="currentColor"
      style={rtl ? { transform: "scaleX(-1)" } : undefined}
    >
      {/* From the last part forward, so each hides what is behind it. */}
      {PARTS.map((_, at) => {
        const i = last - at;
        const x = 12 + step.x * i;
        const y = height - 12 - HIGH * unit + step.y * i;
        return (
          <g key={i} strokeOpacity={i < BUILT ? 0.9 : 0.5} strokeWidth={i < BUILT ? 1.6 : 1}>
            <rect x={x} y={y} width={ACROSS * unit} height={HIGH * unit} rx={0.085 * unit} />
            {i === 0 ? (
              <g strokeWidth="1" strokeOpacity="0.7">
                <rect x={x + 0.05 * unit} y={y + 0.05 * unit} width={(ACROSS - 0.1) * unit} height={(HIGH - 0.1) * unit} rx={0.04 * unit} />
                {SCREEN.map(([sx, sy, w, h]) => (
                  <rect
                    key={`${sx} ${sy}`}
                    x={x + (ACROSS / 2 + sx - w / 2) * unit}
                    y={y + (HIGH / 2 - sy - h / 2) * unit}
                    width={w * unit}
                    height={h * unit}
                    rx={Math.min(w, h) * (w === h ? 0.5 : 0.3) * unit}
                  />
                ))}
              </g>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
