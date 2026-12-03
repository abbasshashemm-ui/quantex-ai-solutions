"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { LiquidInput, LiquidScene } from "./liquid-scene";
import "./liquid.css";

type Status = "loading" | "live" | "fallback";

const FIGHT = [
  {
    wrong: "All the same",
    answer: "Designed for one business, not generated.",
  },
  {
    wrong: "Slow on phones",
    answer: "Fast on the phone your customer actually has.",
  },
  {
    wrong: "Can't be maintained",
    answer: "Engineered, documented, and yours.",
  },
];

const PROOF = [
  { figure: "92", label: "building rules checked" },
  { figure: "1 mm", label: "measured across 30–50 drawing sheets" },
  { figure: "0", label: "decisions made by the AI" },
];

/** Stagger index for an element that surfaces with its chapter. */
const at = (index: number) => ({ "--i": index }) as CSSProperties;

/**
 * Prototype: the home page as a world of liquid metal. The mark rises out of
 * a mercury sea; each chapter of the story surfaces from it and sinks back.
 */
export function LiquidWorld() {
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
        // 1 while the chapter is centred, falling to 0 as it leaves.
        const offset = Math.abs(center - middle) / viewport;
        const surfaced = 1 - Math.min(1, Math.max(0, (offset - 0.08) / 0.5));
        element.style.setProperty("--lq-in", surfaced.toFixed(3));
        return center;
      });
      // A continuous position: 2.5 is halfway from chapter 3 to chapter 4.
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
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", syncMotion);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  // The world itself, loaded only in the browser and only if WebGL works.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let scene: LiquidScene | null = null;
    let cancelled = false;

    const onVisibility = () => {
      if (document.hidden) scene?.stop();
      else scene?.start();
    };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      scene?.dispose();
      scene = null;
      setStatus("fallback");
    };

    import("./liquid-scene")
      .then(({ createLiquidScene }) => {
        if (cancelled) return;
        scene = createLiquidScene(canvas, input, () => setStatus("live"));
        canvas.addEventListener("webglcontextlost", onContextLost);
        document.addEventListener("visibilitychange", onVisibility);
        if (!document.hidden) scene.start();
      })
      .catch(() => {
        if (!cancelled) setStatus("fallback");
      });

    return () => {
      cancelled = true;
      canvas.removeEventListener("webglcontextlost", onContextLost);
      document.removeEventListener("visibilitychange", onVisibility);
      scene?.dispose();
    };
  }, []);

  return (
    <div ref={rootRef} className="lq" data-status={status}>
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

      <div className="lq-story">
        <section className="lq-chapter lq-chapter--open" data-chapter>
          <div className="lq-copy lq-copy--bottom">
            <p className="lq-eyebrow lq-surface" style={at(0)}>
              Quantex · Beirut
            </p>
            <h1 className="lq-title lq-chrome lq-surface" style={at(1)}>
              Everyone&apos;s selling magic.
            </h1>
            <p className="lq-lede lq-surface" style={at(2)}>
              Keep scrolling. We&apos;ll show you the trick.
            </p>
          </div>
          <p className="lq-hint" aria-hidden>
            Touch the surface
          </p>
        </section>

        <section className="lq-chapter" data-chapter>
          <div className="lq-copy lq-copy--left">
            <p className="lq-eyebrow lq-surface" style={at(0)}>
              The trick
            </p>
            <h2 className="lq-h2 lq-surface" style={at(1)}>
              It isn&apos;t endless. It&apos;s 17 triangles, each placed exactly
              on&nbsp;the&nbsp;last.
            </h2>
            <p className="lq-title lq-title--md lq-chrome lq-surface" style={at(2)}>
              It&apos;s engineering.
            </p>
          </div>
        </section>

        <section className="lq-chapter" data-chapter>
          <div className="lq-copy lq-copy--wide">
            <p className="lq-eyebrow lq-surface" style={at(0)}>
              What we fight
            </p>
            <h2 className="lq-h2 lq-surface" style={at(1)}>
              Anyone can generate a website now. That&apos;s why they all look
              the same.
            </h2>
            <ul className="lq-cards">
              {FIGHT.map((item, index) => (
                <li key={item.wrong} className="lq-card lq-surface" style={at(index + 2)}>
                  <p className="lq-card__wrong">{item.wrong}</p>
                  <p className="lq-card__answer">{item.answer}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lq-chapter" data-chapter>
          <div className="lq-copy lq-copy--wide">
            <p className="lq-eyebrow lq-surface" style={at(0)}>
              Proof · EACML Copilot · in development
            </p>
            <h2 className="lq-h2 lq-surface" style={at(1)}>
              A review that takes months by hand. Built to check in minutes.
            </h2>
            <dl className="lq-figures">
              {PROOF.map((item, index) => (
                <div key={item.label} className="lq-surface" style={at(index + 2)}>
                  <dt>{item.label}</dt>
                  <dd className="lq-chrome">{item.figure}</dd>
                </div>
              ))}
            </dl>
            <p className="lq-note lq-surface" style={at(5)}>
              A rules engine makes every pass or fail. The AI explains it. The
              speed is our estimate until it is measured on real packages.
            </p>
          </div>
        </section>

        <section className="lq-chapter lq-chapter--close" data-chapter>
          <div className="lq-copy lq-copy--bottom">
            <h2 className="lq-title lq-title--md lq-chrome lq-surface" style={at(0)}>
              No hype. Just work that works.
            </h2>
            <p className="lq-lede lq-surface" style={at(1)}>
              Fire us any time. You keep everything.
            </p>
            <div className="lq-actions lq-surface" style={at(2)}>
              <Link href="/contact" className="lq-button lq-button--chrome">
                Start a project
              </Link>
              <Link href="/work" className="lq-button">
                See the work
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
