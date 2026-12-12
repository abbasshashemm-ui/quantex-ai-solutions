"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Project } from "@/lib/projects/data";

/**
 * The websites page's reel: screenshots of sites we built on a concave band
 * that drifts past without stopping, like film past a gate. The projects
 * repeat until the band is full. Drag or flick it to look along it; it slows
 * under the pointer, and a button stops it. With reduced motion it starts
 * stopped. Without JavaScript it is a flat row.
 */

const COPY = {
  en: { label: "Websites we built", pause: "Pause", play: "Play", visit: "Visit" },
  ar: { label: "مواقع بنيناها", pause: "إيقاف", play: "تشغيل", visit: "زيارة" },
  fr: { label: "Des sites que nous avons construits", pause: "Pause", play: "Lecture", visit: "Visiter" },
} as const;

/** At least this many panels on the band, so it is always full and loops out of sight. */
const MIN_PANELS = 10;
/** Drift, in CSS pixels a second. */
const SPEED = 42;
/** The band's radius and the viewer's distance, as shares of the band's width, but never
    tighter than these multiples of one panel's step, so narrow screens keep a gentle curve. */
const RADIUS = 0.72;
const PERSPECTIVE = 0.68;
const RADIUS_STEPS = 2.4;
const PERSPECTIVE_STEPS = 2.3;
/** Panels further round than this are out of sight (and would pass the viewer). */
const LIMIT = (58 * Math.PI) / 180;

const CALM = "(prefers-reduced-motion: reduce)";
const watchCalm = (change: () => void) => {
  const query = window.matchMedia(CALM);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const nothing = () => () => {};

export function ProjectReel({ projects, locale = "en" }: { projects: Project[]; locale?: keyof typeof COPY }) {
  const copy = COPY[locale];
  const rtl = locale === "ar";
  const root = useRef<HTMLElement>(null);
  const calm = useSyncExternalStore(watchCalm, () => window.matchMedia(CALM).matches, () => false);
  // True once the page has its script: the band then turns and moves.
  const live = useSyncExternalStore(nothing, () => true, () => false);
  // Stopped by the visitor, or else stopped where motion is reduced.
  const [stopped, setStopped] = useState<boolean | null>(null);
  const paused = stopped ?? calm;
  const pausedRef = useRef(paused);

  const sets = Math.max(1, Math.ceil(MIN_PANELS / Math.max(1, projects.length)));
  const panels = Array.from({ length: sets }, (_, set) => projects.map((project, i) => ({ project, i, copy: set > 0 }))).flat();
  const count = panels.length;

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const stage = section.querySelector<HTMLElement>("[data-reel-stage]")!;
    const items = [...section.querySelectorAll<HTMLElement>("[data-reel-panel]")];
    if (!items.length) return;
    let width = 1;
    let step = 1;
    let span = 1;
    let radius = 1;
    const measure = () => {
      width = Math.max(1, stage.clientWidth);
      const gap = parseFloat(getComputedStyle(section).getPropertyValue("--reel-gap")) || 32;
      step = items[0].offsetWidth + gap;
      span = step * count;
      radius = Math.max(width * RADIUS, step * RADIUS_STEPS);
      stage.style.perspective = `${Math.round(Math.max(width * PERSPECTIVE, step * PERSPECTIVE_STEPS))}px`;
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(stage);

    // Where the band is along its loop, in CSS pixels, and how fast it is going.
    let offset = 0;
    let speed = 0;
    let fling = 0;
    let hover = false;
    const way = rtl ? -1 : 1;

    const place = () => {
      for (let n = 0; n < count; n += 1) {
        const s = ((((n * step - offset + span / 2) % span) + span) % span) - span / 2;
        const angle = s / radius;
        const item = items[n];
        if (Math.abs(angle) > LIMIT) {
          item.style.visibility = "hidden";
          continue;
        }
        item.style.visibility = "";
        const x = Math.sin(angle) * radius;
        const z = (1 - Math.cos(angle)) * radius;
        item.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${(-angle).toFixed(4)}rad)`;
      }
    };

    // Drag: the band follows the pointer, and keeps going after a flick.
    let drag: { id: number; x: number; y: number; last: number; time: number; moved: boolean; decided: boolean } | null = null;
    const onDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button > 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, last: event.clientX, time: event.timeStamp, moved: false, decided: event.pointerType === "mouse" };
      fling = 0;
    };
    const onMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.decided) {
        if (Math.hypot(dx, dy) < 8) return;
        // A touch that runs up or down is a scroll of the page.
        if (Math.abs(dy) > Math.abs(dx)) {
          drag = null;
          return;
        }
        drag.decided = true;
      }
      if (!drag.moved && Math.abs(dx) > 6) {
        drag.moved = true;
        stage.setPointerCapture?.(event.pointerId);
        section.classList.add("is-dragging");
      }
      if (!drag.moved) return;
      const by = event.clientX - drag.last;
      const dt = Math.max(1, event.timeStamp - drag.time) / 1000;
      offset -= by;
      fling = -by / dt;
      drag.last = event.clientX;
      drag.time = event.timeStamp;
      place();
      wake();
    };
    const onUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      // A release well after the last move is a stop, not a flick.
      if (event.timeStamp - drag.time > 80) fling = 0;
      fling = Math.max(-2400, Math.min(2400, fling));
      const moved = drag.moved;
      drag = null;
      section.classList.remove("is-dragging");
      if (moved) {
        // The click that ends a drag does not open the site.
        const swallow = (click: Event) => {
          click.preventDefault();
          click.stopPropagation();
        };
        section.addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => section.removeEventListener("click", swallow, { capture: true }), 0);
      }
      wake();
    };
    const onEnter = (event: PointerEvent) => {
      if (event.pointerType === "mouse") hover = true;
    };
    const onLeave = () => {
      hover = false;
    };
    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);

    let raf = 0;
    let last = -1;
    let seen = false;
    const frame = (now: number) => {
      raf = 0;
      const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      // Slows to a stop under the pointer or while a panel has focus; picks up again after.
      const held = pausedRef.current || hover || stage.contains(document.activeElement);
      speed += ((held ? 0 : SPEED * way) - speed) * (1 - Math.exp(-3 * dt));
      fling *= Math.exp(-3 * dt);
      if (Math.abs(fling) < 2) fling = 0;
      if (!drag?.moved) offset += (speed + fling) * dt;
      place();
      const moving = Math.abs(speed) > 0.5 || fling !== 0 || !!drag;
      if (seen && (moving || !held)) raf = requestAnimationFrame(frame);
      else last = -1;
    };
    const wake = () => {
      if (!raf && seen) raf = requestAnimationFrame(frame);
    };
    const watch = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) wake();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
        last = -1;
      }
    });
    watch.observe(section);
    const onFocus = () => wake();
    section.addEventListener("focusout", onFocus);
    stage.addEventListener("pointerleave", onFocus);
    const unpause = () => wake();
    section.addEventListener("reel:wake", unpause);

    place();

    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      sizes.disconnect();
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointerleave", onFocus);
      section.removeEventListener("focusout", onFocus);
      section.removeEventListener("reel:wake", unpause);
    };
  }, [count, rtl]);

  const toggle = () => {
    const next = !paused;
    pausedRef.current = next;
    setStopped(next);
    root.current?.dispatchEvent(new Event("reel:wake"));
  };

  return (
    <section
      ref={root}
      className={`reel${live ? " is-live" : ""}`}
      aria-label={copy.label}
      data-land="screen"
      data-land-fill="0.4"
    >
      <div className="reel__stage" data-reel-stage>
        <ul className="reel__track">
          {panels.map(({ project, i, copy: repeat }, n) => {
            // Before the script runs the panels stand in a flat row, the first in the middle.
            const k = ((n + Math.floor(count / 2)) % count) - Math.floor(count / 2);
            const shot = (
              <Image
                src={project.imageSrc!}
                alt={repeat ? "" : (project.imageAlt ?? project.title)}
                width={project.imageWidth ?? 1440}
                height={project.imageHeight ?? 900}
                sizes="(max-width: 700px) 72vw, 34vw"
                quality={75}
                loading={repeat ? "lazy" : "eager"}
                draggable={false}
              />
            );
            return (
              <li
                key={`${project.id}-${n}`}
                className="reel__panel"
                data-reel-panel
                aria-hidden={repeat || undefined}
                style={{ transform: `translateX(calc(${k} * (100% + var(--reel-gap))))` }}
              >
                <p className="reel__caption">
                  <span className="reel__index">{String(i + 1).padStart(2, "0")}</span>
                  <span className="reel__title">{project.title}</span>
                  <bdi dir="ltr" className="reel__url">
                    {project.url}
                  </bdi>
                </p>
                {project.href ? (
                  <a
                    className="reel__frame"
                    href={project.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={repeat ? -1 : undefined}
                    aria-label={repeat ? undefined : `${copy.visit} ${project.title}`}
                    draggable={false}
                  >
                    {shot}
                  </a>
                ) : (
                  <div className="reel__frame">{shot}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <button type="button" className="reel__toggle" aria-pressed={paused} onClick={toggle} hidden={!live}>
        <span aria-hidden className={`reel__toggle-icon${paused ? " is-play" : ""}`} />
        {paused ? copy.play : copy.pause}
      </button>
    </section>
  );
}
