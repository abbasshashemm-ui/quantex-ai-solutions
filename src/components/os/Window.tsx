"use client";

import { useEffect, useRef, useState, type ReactNode, type PointerEvent } from "react";
import { Glyph } from "./Glyph";
import type { AppGlyph } from "./apps";

/**
 * A pane of glass with a title bar. On a desktop with a mouse it can be
 * dragged by its title bar and filled to the screen; on touch screens it is a
 * full-height sheet and stays put, because dragging is a desktop habit.
 */
export function Window({
  title,
  location,
  glyph,
  kind,
  close,
  labels,
  children,
}: {
  title: string;
  /** Shown beside the title, like an address: where in the site this is. */
  location?: string;
  glyph: AppGlyph;
  kind: "route" | "floating";
  /** A link or button that closes the window, built by the caller. */
  close: ReactNode;
  labels: { maximize: string; restore: string };
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [maximized, setMaximized] = useState(false);

  // A new page in the same window starts where it was, not where it was dragged.
  useEffect(() => {
    const reset = () => {
      if (window.matchMedia("(max-width: 1023px)").matches) setOffset({ x: 0, y: 0 });
    };
    window.addEventListener("resize", reset);
    return () => window.removeEventListener("resize", reset);
  }, []);

  const canDrag = () =>
    !maximized && window.matchMedia("(pointer: fine) and (min-width: 1024px)").matches;

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !canDrag()) return;
    if ((event.target as HTMLElement).closest("a, button, input")) return;
    drag.current = { x: offset.x, y: offset.y, startX: event.clientX, startY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    ref.current?.setAttribute("data-dragging", "true");
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const state = drag.current;
    const node = ref.current;
    if (!state || !node) return;
    const rect = node.getBoundingClientRect();
    const baseLeft = rect.left - offset.x;
    const baseTop = rect.top - offset.y;
    // Keep the title bar on screen so the window can always be grabbed again.
    const x = Math.min(
      Math.max(state.x + event.clientX - state.startX, 80 - baseLeft - rect.width),
      window.innerWidth - 80 - baseLeft,
    );
    const y = Math.min(
      Math.max(state.y + event.clientY - state.startY, 40 - baseTop),
      window.innerHeight - 120 - baseTop,
    );
    setOffset({ x, y });
  };

  const onPointerUp = () => {
    drag.current = null;
    ref.current?.removeAttribute("data-dragging");
  };

  return (
    <section
      ref={ref}
      className={`os-window os-window--${kind}`}
      data-maximized={maximized ? "true" : undefined}
      style={offset.x || offset.y ? { translate: `${offset.x}px ${offset.y}px` } : undefined}
      aria-label={title}
    >
      <header
        className="os-window__bar"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => kind === "route" && setMaximized((value) => !value)}
      >
        <span className="os-window__glyph">
          <Glyph name={glyph} />
        </span>
        <p className="os-window__title">
          {title}
          {location ? <span className="os-window__location" dir="ltr">{location}</span> : null}
        </p>
        <div className="os-window__controls">
          {kind === "route" ? (
            <button
              type="button"
              className="os-window__control os-window__control--size"
              aria-label={maximized ? labels.restore : labels.maximize}
              aria-pressed={maximized}
              onClick={() => {
                setMaximized((value) => !value);
                setOffset({ x: 0, y: 0 });
              }}
            >
              <Glyph name={maximized ? "shrink" : "expand"} />
            </button>
          ) : null}
          {close}
        </div>
      </header>
      {children}
    </section>
  );
}
