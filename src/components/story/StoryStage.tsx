"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { PyramidScene } from "./pyramid-scene";
import { CHAPTERS, chapterOpacity, clamp, railStep } from "./story-script";
import { canAffordDepthOfField, canRunScene } from "./gpu";
import { createLockOverlay } from "@/components/hud/lock-overlay";

const PyramidCanvas = dynamic(() => import("./PyramidCanvas"), { ssr: false });

/** A failed scene should fall back to the still image, never break the page. */
class SceneBoundary extends Component<{ onError: (e: unknown) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

type Props = {
  rtl: boolean;
  sculptureLabel: string;
  /** The copy, labels and rail, rendered on the server. */
  children: ReactNode;
};

const CHAPTER_WINDOWS: Record<string, readonly number[]> = {
  intro: CHAPTERS.intro,
  turn: CHAPTERS.turn,
  stack: CHAPTERS.stack,
  start: CHAPTERS.start,
  ...Object.fromEntries(CHAPTERS.layers.map((w, k) => [`layer-${k}`, w])),
};

/**
 * The pinned home page story. Scroll progress through the section drives the
 * camera, the copy and the labels from one animation loop. Without JavaScript
 * the same copy reads as an ordinary page (see the .js rules in story.css).
 */
export function StoryStage({ rtl, sculptureLabel, children }: Props) {
  const root = useRef<HTMLElement>(null);
  const scene = useRef<PyramidScene | null>(null);
  const [mode, setMode] = useState<"poster" | "webgl">("poster");
  const [ready, setReady] = useState(false);
  // The still mark shows only where the 3D can't run (or failed), so the hero
  // never flashes a flat triangle before the real one.
  const [still, setStill] = useState(false);
  const [calm, setCalm] = useState(false);
  const [depthOfField, setDepthOfField] = useState(true);

  const onScene = useCallback((s: PyramidScene | null) => {
    scene.current = s;
  }, []);
  const onFail = useCallback(() => {
    scene.current = null;
    setReady(false);
    setMode("poster");
    setStill(true);
  }, []);

  // Decide after the first paint, so the page shows before three.js is fetched.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = () => {
      setCalm(reduce);
      setDepthOfField(canAffordDepthOfField());
      if (canRunScene()) setMode("webgl");
      else setStill(true);
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const id = globalThis.setTimeout(start, 300);
    return () => globalThis.clearTimeout(id);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const chapters = [...el.querySelectorAll<HTMLElement>("[data-chapter]")].map((node) => ({
      node,
      window: CHAPTER_WINDOWS[node.dataset.chapter ?? ""] ?? [0, 0],
    }));
    const labels = [...el.querySelectorAll<HTMLElement>("[data-layer-label]")];
    const rail = [...el.querySelectorAll<HTMLElement>("[data-rail] i")];
    const readout = el.querySelector<HTMLElement>("[data-readout]");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const blur = labels.map(() => -1);

    let visible = true;
    let raf = 0;
    let last = 0;
    let time = 0;
    let current = -1;
    let drewScene = false;
    const stage = el.querySelector<HTMLElement>(".story__stage")!;
    const overlay = createLockOverlay(stage, { coordsFrom: 260 });
    // Each label's width, for the scene to keep it on the stage. The leader
    // line grows by 1.4rem on the label in focus.
    let spans: number[] = [];
    const measure = () => {
      const grow = 1.4 * parseFloat(getComputedStyle(document.documentElement).fontSize);
      spans = labels.map((label) => (label.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0).map((w) => (w ? w + grow : 220));
      measured = null;
    };
    // The scene the widths were last given to: a new scene needs them again.
    let measured: PyramidScene | null = null;
    measure();
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure).catch(() => {});
    const shown = chapters.map(() => "");
    let lastReadout = "";
    // The pointer, eased, so the sculpture leans rather than jumps.
    const aim = { x: 0, y: 0, gx: 0, gy: 0 };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      aim.gx = (event.clientX / window.innerWidth) * 2 - 1;
      aim.gy = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    let lastSheen = "";

    const progress = () => {
      const r = el.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1);
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += dt;
      const goal = progress();
      current = current < 0 || reduce ? goal : current + (goal - current) * (1 - Math.exp(-7 * dt));
      if (Math.abs(current - goal) < 1e-4) current = goal;
      const p = current;

      chapters.forEach(({ node, window: w }, n) => {
        const o = chapterOpacity(p, w);
        const opacity = o.toFixed(3);
        if (shown[n] === opacity) return;
        shown[n] = opacity;
        node.style.opacity = opacity;
        node.style.transform = `translateY(${((1 - o) * 18).toFixed(1)}px)`;
        node.style.visibility = o < 0.01 ? "hidden" : "visible";
      });
      // The story's type sits still on a pinned stage, so its chrome follows
      // the story instead of the page (see the moving chrome in globals.css).
      const sheen = (50 + Math.sin(p * Math.PI * 10) * 30).toFixed(1);
      if (sheen !== lastSheen) {
        lastSheen = sheen;
        el.style.setProperty("--sheen", `${sheen}%`);
      }
      const step = railStep(p);
      rail.forEach((mark, k) => mark.classList.toggle("is-on", k === step));

      const s = scene.current;
      if (s) {
        if (measured !== s) {
          measured = s;
          s.setLabelWidths(spans);
        }
        aim.x += (aim.gx - aim.x) * (1 - Math.exp(-3 * dt));
        aim.y += (aim.gy - aim.y) * (1 - Math.exp(-3 * dt));
        s.setPointer(reduce ? 0 : aim.x, reduce ? 0 : aim.y);
        const out = s.render(p, time);
        overlay.update(out.lock, dt, time, { reduce });
        out.labels.forEach((slot, k) => {
          const label = labels[k];
          if (!label) return;
          label.style.transform = `translate(${slot.x.toFixed(1)}px, ${slot.y.toFixed(1)}px)`;
          label.style.opacity = slot.opacity.toFixed(2);
          if (blur[k] !== slot.blur) {
            blur[k] = slot.blur;
            label.style.filter = slot.blur ? `blur(${slot.blur}px)` : "none";
          }
          label.classList.toggle("is-on", slot.active);
        });
        if (readout && out.readout !== lastReadout) {
          lastReadout = out.readout;
          readout.textContent = out.readout;
        }
        if (!drewScene) {
          drewScene = true;
          setReady(true);
        }
      } else if (drewScene) {
        // The scene is gone (a lost graphics context): nothing it drew over
        // the stage may stay on the still image.
        drewScene = false;
        overlay.hide();
        for (const label of labels) {
          label.style.opacity = "0";
          label.classList.remove("is-on");
        }
        lastReadout = "";
        if (readout) readout.textContent = "";
      }
      // Keep drawing while the stage is on screen; the idle sway needs it.
      if (visible) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (!raf && visible) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    io.observe(el);
    window.addEventListener("scroll", wake, { passive: true });
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else wake();
    };
    document.addEventListener("visibilitychange", onVisibility);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      overlay.destroy();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("resize", measure);
      io.disconnect();
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <section
      ref={root}
      className={`story${ready ? " is-3d" : ""}${still ? " is-still" : ""}`}
      data-story
      data-force-dark
    >
      <div className="story__stage">
        <div className="story__visual" role="img" aria-label={sculptureLabel}>
          <Image
            src="/hero/chrome-mark.webp"
            alt=""
            width={1000}
            height={1000}
            sizes="(max-width: 700px) 72vw, 44vw"
            className="story__poster"
            // The page's largest paint until the 3D is up: load it first, not lazily.
            loading="eager"
            fetchPriority="high"
          />
          {mode === "webgl" && (
            <SceneBoundary onError={onFail}>
              <PyramidCanvas rtl={rtl} calm={calm} depthOfField={depthOfField} onScene={onScene} onFail={onFail} />
            </SceneBoundary>
          )}
        </div>
        {children}
      </div>
    </section>
  );
}
