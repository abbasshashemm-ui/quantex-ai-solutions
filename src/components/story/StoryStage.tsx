"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { PyramidScene } from "./pyramid-scene";
import { CHAPTERS, HEADER, type Room, chapterOpacity, clamp, placeIn, railStep } from "./story-script";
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
  /** The still picture's own description. The sculpture's label speaks for both to a screen reader. */
  markAlt: string;
  /** Shown while the sculpture can be turned by hand, and read out for the keyboard. */
  turnHint: string;
  turnKeys: string;
  /** The copy, labels and rail, rendered on the server. */
  children: ReactNode;
};

/** When the sculpture stands above the copy instead of beside it. The same query is in story.css. */
const STACKED = "(max-aspect-ratio: 4/5)";
/** The still image's triangle is 71.3% of the image's height. */
const POSTER_MARK = 0.713;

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
export function StoryStage({ rtl, sculptureLabel, markAlt, turnHint, turnKeys, children }: Props) {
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
    const copy = el.querySelector<HTMLElement>(".story__copy");
    const above = window.matchMedia(STACKED);
    // What the scene needs from the page's layout: each label's width, to keep
    // it on the stage, and the room the copy leaves for the sculpture.
    let spans: number[] = [];
    let room: Room = { left: 0, top: HEADER, right: 1, bottom: 1 };
    /** Where each chapter's top edge is on the stage. */
    let tops: number[] = [];
    let scrimTop = "";
    /** Where the copy on screen starts, and whether the lock's brackets would reach into it. */
    let copyFrom = Infinity;
    let crowded = false;
    const range = document.createRange();
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      // The label's text, its gap and its leader line at full length (3.5rem).
      spans = labels.map((label) => {
        const inner = label.firstElementChild;
        if (!inner) return 220;
        range.selectNodeContents(inner);
        const text = range.getBoundingClientRect().width;
        return text ? text + 4.1 * rem : 220;
      });

      const width = stage.clientWidth;
      const height = stage.clientHeight;
      const box = stage.getBoundingClientRect();
      const column = copy?.getBoundingClientRect() ?? box;
      // Every chapter stands on the copy's bottom edge. The sculpture keeps
      // clear of the tallest; the scrim follows the one on screen (see frame).
      tops = chapters.map(({ node }) => column.bottom - box.top - node.offsetHeight);
      const copyTop = Math.min(column.bottom - box.top, ...tops);
      if (above.matches) {
        room = { left: 16, top: HEADER + 20, right: width - 16, bottom: copyTop - 20 };
      } else {
        // Beside the copy, short of the rail on the far edge.
        const top = HEADER + 16;
        const bottom = height - 16;
        room = rtl
          ? { left: 56, top, right: column.left - box.left - 16, bottom }
          : { left: column.right - box.left + 16, top, right: width - 56, bottom };
      }
      // The still image goes where the scene draws the flat mark, whose apex
      // stands two thirds of its height above the point the camera looks at.
      const place = placeIn(width, height, room, above.matches, rtl);
      stage.style.setProperty("--story-size", `${(place.mark / POSTER_MARK).toFixed(1)}px`);
      stage.style.setProperty("--story-cx", `${place.cx.toFixed(1)}px`);
      stage.style.setProperty("--story-cy", `${(place.cy - place.mark / 6).toFixed(1)}px`);
      measured = null;
    };
    // The scene the measurements were last given to: a new scene needs them again.
    let measured: PyramidScene | null = null;
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(stage);
    if (copy) sizes.observe(copy);
    // A chapter can grow after the first paint (its live evidence line): its top moves with it.
    for (const { node } of chapters) sizes.observe(node);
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

    // The sculpture can be turned by hand: dragged (a sideways drag on a touch
    // screen, so the page still scrolls), flung, or turned with the arrow keys.
    // Let go, it keeps turning, slows, and after a moment settles back into the
    // story's own pose.
    const visual = el.querySelector<HTMLElement>(".story__visual");
    const hint = el.querySelector<HTMLElement>("[data-hint]");
    const spin = { yaw: 0, pitch: 0, speed: 0, rest: 0 };
    let grab: { id: number; x: number; y: number; at: number; decided: boolean } | null = null;
    let turned = false;
    const YAW_PER_PX = 0.45;
    const PITCH_PER_PX = 0.12;
    const onDown = (event: PointerEvent) => {
      if (!scene.current || event.button !== 0) return;
      if ((event.target as HTMLElement).closest("a, button")) return;
      grab = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, decided: event.pointerType !== "touch" };
      spin.speed = 0;
      if (grab.decided) {
        visual?.setPointerCapture(event.pointerId);
        stage.classList.add("is-turning");
      }
    };
    const onMove = (event: PointerEvent) => {
      if (!grab || event.pointerId !== grab.id) return;
      const dx = event.clientX - grab.x;
      const dy = event.clientY - grab.y;
      if (!grab.decided) {
        // A touch decides after a few pixels: sideways turns, up or down scrolls the page.
        if (Math.hypot(dx, dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          grab = null;
          return;
        }
        grab.decided = true;
        visual?.setPointerCapture(event.pointerId);
        stage.classList.add("is-turning");
      }
      // Event times, not handler times: a busy page delivers moves late, but stamps them when they happened.
      const now = event.timeStamp;
      const step = dx * YAW_PER_PX;
      spin.yaw += step;
      spin.pitch = clamp(spin.pitch + dy * PITCH_PER_PX, -20, 20);
      spin.speed = step / Math.max(0.008, (now - grab.at) / 1000);
      spin.rest = 0;
      grab.x = event.clientX;
      grab.y = event.clientY;
      grab.at = now;
      if (!turned) {
        turned = true;
        hint?.classList.add("is-done");
      }
      wake();
    };
    const onUp = (event: PointerEvent) => {
      if (!grab || event.pointerId !== grab.id) return;
      // A pause before letting go is not a fling.
      if (reduce || event.timeStamp - grab.at > 80) spin.speed = 0;
      grab = null;
      stage.classList.remove("is-turning");
      wake();
    };
    const onKey = (event: KeyboardEvent) => {
      if (!scene.current || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
      event.preventDefault();
      const way = event.key === "ArrowRight" ? 1 : -1;
      if (reduce) spin.yaw += way * 15;
      else spin.speed += way * 90;
      spin.rest = 0;
      turned = true;
      hint?.classList.add("is-done");
      wake();
    };
    visual?.addEventListener("pointerdown", onDown);
    visual?.addEventListener("pointermove", onMove);
    visual?.addEventListener("pointerup", onUp);
    visual?.addEventListener("pointercancel", onUp);
    visual?.addEventListener("keydown", onKey);
    /** Advance the hand-given turn by dt seconds. */
    const turn = (dt: number) => {
      if (grab?.decided) return;
      if (Math.abs(spin.speed) > 4) {
        spin.yaw += spin.speed * dt;
        spin.speed *= Math.exp(-2.2 * dt);
        spin.rest = 0;
        return;
      }
      spin.speed = 0;
      // Held a moment where it stopped, then back to the story's pose by the shortest way round.
      spin.rest += dt;
      if (spin.rest < 1.6) return;
      const home = Math.round(spin.yaw / 360) * 360;
      const k = reduce ? 1 : 1 - Math.exp(-2.4 * dt);
      spin.yaw += (home - spin.yaw) * k;
      spin.pitch += (0 - spin.pitch) * k;
      if (Math.abs(home - spin.yaw) < 0.05 && Math.abs(spin.pitch) < 0.05) {
        spin.yaw = 0;
        spin.pitch = 0;
      }
    };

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

      let weight = 0;
      let top = 0;
      chapters.forEach(({ node, window: w }, n) => {
        const o = chapterOpacity(p, w);
        weight += o;
        top += o * (tops[n] ?? 0);
        const opacity = o.toFixed(3);
        if (shown[n] === opacity) return;
        shown[n] = opacity;
        node.style.opacity = opacity;
        node.style.transform = `translateY(${((1 - o) * 18).toFixed(1)}px)`;
        node.style.visibility = o < 0.01 ? "hidden" : "visible";
      });
      // The scrim behind the copy starts at the top of the chapter on screen.
      if (weight > 0.01) {
        copyFrom = top / weight;
        const at = `${copyFrom.toFixed(0)}px`;
        if (at !== scrimTop) {
          scrimTop = at;
          stage.style.setProperty("--story-copy-top", at);
        }
      }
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
          s.setRoom(room, above.matches);
        }
        aim.x += (aim.gx - aim.x) * (1 - Math.exp(-3 * dt));
        aim.y += (aim.gy - aim.y) * (1 - Math.exp(-3 * dt));
        s.setPointer(reduce ? 0 : aim.x, reduce ? 0 : aim.y);
        turn(dt);
        s.setSpin(spin.yaw, spin.pitch);
        if (hint) hint.classList.toggle("is-on", !turned && chapterOpacity(p, CHAPTERS.turn) > 0.6);
        const out = s.render(p, time);
        // Above the copy on a short phone, the sculpture's foot runs down
        // behind the copy: the brackets go rather than cross the text. They
        // come back only once well clear, so a swaying layer cannot flicker them.
        const foot = above.matches ? Math.max(...out.lock.bounds.map((b) => b[1])) + 14 : -Infinity;
        crowded = foot > copyFrom - (crowded ? 16 : 0);
        if (crowded) overlay.hide();
        else overlay.update(out.lock, dt, time, { reduce });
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
      visual?.removeEventListener("pointerdown", onDown);
      visual?.removeEventListener("pointermove", onMove);
      visual?.removeEventListener("pointerup", onUp);
      visual?.removeEventListener("pointercancel", onUp);
      visual?.removeEventListener("keydown", onKey);
      sizes.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [rtl]);

  return (
    <section
      ref={root}
      className={`story${ready ? " is-3d" : ""}${still ? " is-still" : ""}`}
      data-story
      data-force-dark
    >
      <div className="story__stage">
        <div
          className="story__visual"
          role="img"
          aria-label={ready ? `${sculptureLabel} ${turnKeys}` : sculptureLabel}
          tabIndex={ready ? 0 : undefined}
        >
          <Image
            src="/hero/chrome-mark.webp"
            alt={markAlt}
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
        <p className="story__hint" aria-hidden data-hint>
          {turnHint} <span>← →</span>
        </p>
        {children}
      </div>
    </section>
  );
}
