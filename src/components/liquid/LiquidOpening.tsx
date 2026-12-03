"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LiquidInput, LiquidScene } from "./liquid-scene";
import "./liquid.css";

type Status = "loading" | "live" | "fallback";

/**
 * The home page's opening: a sea of liquid metal that stays on screen while
 * the story's chapters scroll over it. Each child marked [data-chapter] is
 * one chapter; the mark's pose follows whichever chapter is in view, and
 * elements marked .lq-surface rise out of the liquid as their chapter arrives.
 *
 * The scene only runs while the opening is on screen and the tab is visible.
 * Without WebGL, the still chrome mark stands in for it.
 */
export function LiquidOpening({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const input = useRef<LiquidInput>({ chapter: 0, calm: false });
  const [status, setStatus] = useState<Status>("loading");

  // The story: which chapter we are in, and how far each one has surfaced.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const chapters = Array.from(
      root.querySelectorAll<HTMLElement>("[data-chapter]"),
    );
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      input.current.calm = motion.matches;
    };
    syncMotion();
    motion.addEventListener("change", syncMotion);

    let frame = 0;
    const update = () => {
      frame = 0;
      const viewport = window.innerHeight;
      const middle = viewport / 2;
      const centers = chapters.map((element) => {
        const rect = element.getBoundingClientRect();
        const center = rect.top + rect.height / 2;
        // 1 while the chapter is centred, falling to 0 as it leaves. Tall
        // chapters stay surfaced for as long as they fill the screen.
        const spare = Math.max(0, rect.height - viewport) / 2 / viewport;
        const offset = Math.max(0, Math.abs(center - middle) / viewport - spare);
        const surfaced = 1 - Math.min(1, Math.max(0, (offset - 0.08) / 0.5));
        element.style.setProperty("--lq-in", surfaced.toFixed(3));
        return center;
      });
      // A continuous position: 1.5 is halfway from chapter 2 to chapter 3.
      let chapter = 0;
      for (let index = 0; index < centers.length - 1; index += 1) {
        if (centers[index] > middle) break;
        const span = centers[index + 1] - centers[index];
        chapter = index + Math.min(1, (middle - centers[index]) / span);
      }
      input.current.chapter = chapter;
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(update);
    };
    update();
    // Content can change height (the question's answer is longer than the
    // question), which moves every chapter below it.
    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(root);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      motion.removeEventListener("change", syncMotion);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  // The world itself, loaded only in the browser and only if WebGL works.
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    let scene: LiquidScene | null = null;
    let cancelled = false;
    let onScreen = true;

    const sync = () => {
      if (onScreen && !document.hidden) scene?.start();
      else scene?.stop();
    };
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    visibility.observe(root);
    document.addEventListener("visibilitychange", sync);

    const onContextLost = (event: Event) => {
      event.preventDefault();
      scene?.dispose();
      scene = null;
      setStatus("fallback");
    };
    canvas.addEventListener("webglcontextlost", onContextLost);

    import("./liquid-scene")
      .then(({ createLiquidScene }) => {
        if (cancelled) return;
        scene = createLiquidScene(canvas, input, () => setStatus("live"));
        sync();
      })
      .catch(() => {
        if (!cancelled) setStatus("fallback");
      });

    return () => {
      cancelled = true;
      visibility.disconnect();
      document.removeEventListener("visibilitychange", sync);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      scene?.dispose();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="lq"
      data-status={status}
      data-force-dark
      data-dark-zone
    >
      <div className="lq-stage" aria-hidden>
        <div className="lq-aurora" />
        <canvas ref={canvasRef} className="lq-canvas" />
        {status === "fallback" ? (
          <div className="lq-fallback">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hero/chrome-mark.webp" alt="" width={560} height={560} />
          </div>
        ) : null}
        <div className="lq-scrim" />
      </div>
      <div className="lq-story">{children}</div>
    </div>
  );
}
