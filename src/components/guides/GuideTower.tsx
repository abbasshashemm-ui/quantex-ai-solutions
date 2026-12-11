"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";
import { createLockOverlay } from "@/components/hud/lock-overlay";
import { GL_MEMO } from "@/lib/theme/theme";
import type { TabletSpec, TowerScene } from "./tower-scene";

const TowerCanvas = dynamic(() => import("./TowerCanvas"), { ssr: false });

export type TowerGuide = {
  href: string;
  title: string;
  readingTime: string;
  /** Short name of the guide's group, engraved on the tablet. */
  group: string;
  groupIndex: number;
  /** The metal of the guide's group: 0 polished chrome, 1 brushed steel, 2 black chrome. */
  finish: number;
};

type Props = {
  guides: TowerGuide[];
  rtl: boolean;
  labels: { read: string; skip: string; skipTo: string; index: string };
  /** Scrolling per guide, in viewport heights. */
  pace?: number;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Holds on each tablet, then moves to the next: the scroll settles on a guide. */
const settle = (x: number) => {
  const k = Math.floor(x);
  const t = clamp((x - k - 0.2) / 0.6, 0, 1);
  return k + t * t * (3 - 2 * t);
};

/**
 * Whether this browser gets the tower, decided once per page load. Coming back
 * to the page then builds the tower in the first render, at its full height,
 * so the browser can put the scroll back where it was.
 */
let verdict: { on: boolean; calm: boolean; depthOfField: boolean } | null = null;

/** Remembers across visits whether the tower ran, for the head script that holds its place. */
const remember = (on: boolean) => {
  try {
    if (on) localStorage.setItem(GL_MEMO, "1");
    else localStorage.removeItem(GL_MEMO);
  } catch {
    // Storage is blocked: the place is not held next time.
  }
  // The head script lets go of the held place unless the tower says it is coming.
  if (on) document.documentElement.dataset.tower = "1";
  else document.documentElement.classList.remove("gl");
};

/**
 * The guides as a tower of chrome cartridges, one per guide. Scrolling
 * descends the tower; a tracking overlay locks on to the guide in focus (or
 * the one under the pointer) and names it. Only with hardware WebGL: without
 * it this is an empty, hidden section and the ordinary list below is the page.
 */
export function GuideTower({ guides, rtl, labels, pace = 70 }: Props) {
  const router = useRouter();
  const root = useRef<HTMLElement>(null);
  const scene = useRef<TowerScene | null>(null);
  const [on, setOn] = useState(() => verdict?.on ?? false);
  const [ready, setReady] = useState(false);
  // Reduced motion is read again at every visit: the visitor can change it between two.
  const [calm, setCalm] = useState(() => (verdict ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false));
  const [depthOfField, setDepthOfField] = useState(() => verdict?.depthOfField ?? true);

  const specs = useMemo<TabletSpec[]>(
    () =>
      guides.map((g, i) => ({
        number: String(i + 1).padStart(2, "0"),
        title: g.title,
        readingTime: g.readingTime,
        group: g.group,
        groupIndex: g.groupIndex,
        finish: g.finish,
      })),
    [guides],
  );

  const onScene = useCallback((s: TowerScene | null) => {
    scene.current = s;
  }, []);
  /** Set when the tower fails under a visitor who is inside it. */
  const toList = useRef(false);
  const onFail = useCallback(() => {
    const box = root.current?.getBoundingClientRect();
    toList.current = !!box && box.top <= 0 && box.bottom > 0;
    if (verdict) verdict = { ...verdict, on: false };
    remember(false);
    scene.current = null;
    setReady(false);
    setOn(false);
  }, []);
  // The tower's height goes with it: once it is gone, that visitor is put at the list.
  useLayoutEffect(() => {
    if (on || !toList.current) return;
    toList.current = false;
    document.querySelector(labels.skipTo)?.scrollIntoView({ block: "start" });
  }, [on, labels.skipTo]);

  useEffect(() => {
    if (verdict) {
      if (verdict.on) remember(true);
      return;
    }
    const start = () => {
      verdict = {
        on: canRunScene(),
        calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        depthOfField: canAffordDepthOfField(),
      };
      remember(verdict.on);
      setCalm(verdict.calm);
      setDepthOfField(verdict.depthOfField);
      setOn(verdict.on);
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
    if (!el || !on) return;
    const stage = el.querySelector<HTMLElement>(".tower__stage")!;
    const readout = el.querySelector<HTMLElement>("[data-readout]")!;
    const cards = [...el.querySelectorAll<HTMLElement>("[data-card]")];
    const marks = [...el.querySelectorAll<HTMLElement>("[data-mark]")];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const last = guides.length - 1;

    let visible = false;
    let raf = 0;
    let lastNow = 0;
    let time = 0;
    let focus = -1;
    let hovered = -1;
    let lastGoal = -1;
    let lock = -1;
    let drew = false;
    const overlay = createLockOverlay(stage);

    const progress = () => {
      const r = el.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1);
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
      lastNow = now;
      time += dt;
      const goal = settle(progress() * last);
      // A scroll takes the lock back: the cartridge the pointer was on has moved away.
      if (goal !== lastGoal) {
        if (lastGoal >= 0 && hovered >= 0) {
          hovered = -1;
          stage.style.cursor = "";
        }
        lastGoal = goal;
      }
      focus = focus < 0 || reduce ? goal : focus + (goal - focus) * (1 - Math.exp(-6 * dt));
      const next = hovered >= 0 ? hovered : Math.round(focus);

      if (next !== lock) {
        lock = next;
        cards.forEach((card, i) => card.classList.toggle("is-on", i === lock));
        marks.forEach((mark, i) => mark.classList.toggle("is-on", i === lock));
      }

      const s = scene.current;
      if (s) {
        const out = s.render(focus, time, lock);
        // A leader from the guide's card to the lock.
        const card = cards[lock];
        let leaderFrom: [number, number] | null = null;
        if (card) {
          const cr = card.getBoundingClientRect();
          const sr = stage.getBoundingClientRect();
          const stacked = sr.width <= 700 || sr.width / sr.height <= 1;
          leaderFrom = stacked
            ? [rtl ? cr.right - sr.left - 24 : cr.left - sr.left + 24, cr.top - sr.top]
            : [rtl ? cr.left - sr.left : cr.right - sr.left, cr.top - sr.top + 18];
        }
        const corners = out.corners.filter((_, i) => out.seen[i]);
        overlay.update({ id: lock, corners, bounds: out.corners, center: out.center }, dt, time, {
          reduce,
          leaderFrom,
        });
        if (readout.textContent !== out.readout) readout.textContent = out.readout;
        if (!drew) {
          drew = true;
          setReady(true);
        }
      }
      if (visible) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (!raf && visible) {
        lastNow = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    io.observe(el);

    // Desktop pointers can lock on to any tablet and open it; touch follows the scroll.
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !scene.current) return;
      if ((event.target as HTMLElement).closest("a, button")) {
        return;
      }
      const r = stage.getBoundingClientRect();
      hovered = scene.current.pick(event.clientX - r.left, event.clientY - r.top);
      stage.style.cursor = hovered >= 0 ? "pointer" : "";
    };
    const onLeave = () => {
      hovered = -1;
      stage.style.cursor = "";
    };
    // A click opens the locked guide, the one the card names, and only where its cartridge is.
    const onClick = (event: MouseEvent) => {
      const s = scene.current;
      if ((event.target as HTMLElement).closest("a, button") || !s) return;
      const r = stage.getBoundingClientRect();
      const hit = s.pick(event.clientX - r.left, event.clientY - r.top);
      if (hit >= 0 && hit === lock) router.push(guides[hit].href);
    };
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("click", onClick);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      overlay.destroy();
      io.disconnect();
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("click", onClick);
    };
  }, [on, guides, rtl, router]);

  /** Scroll so the tower settles on guide i. */
  const goTo = (i: number) => {
    const el = root.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (span * i) / Math.max(1, guides.length - 1), behavior: calm ? "auto" : "smooth" });
  };

  const size = { "--count": guides.length, "--pace": `${pace}vh` } as React.CSSProperties;
  // Not switched on (yet): the section alone, hidden unless the head script holds its place.
  if (!on) {
    return (
      <section ref={root} className="tower tower--pending" style={size} aria-hidden>
        <div className="tower__stage" data-force-dark />
      </section>
    );
  }

  return (
    <section ref={root} className={`tower${ready ? " is-ready" : ""}`} style={size} aria-label={labels.index}>
      <div className="tower__stage" data-force-dark>
        <TowerCanvas specs={specs} rtl={rtl} calm={calm} depthOfField={depthOfField} onScene={onScene} onFail={onFail} />

        <p className="tower__readout" data-readout aria-hidden />

        <ol className="tower__cards">
          {guides.map((guide, i) => (
            <li key={guide.href} className="tower__card" data-card>
              <p className="tower__kicker">
                {String(i + 1).padStart(2, "0")} <span>{"✦"}</span> {guide.group}
              </p>
              <Link href={guide.href} className="tower__title" data-interactive>
                {guide.title}
              </Link>
              <p className="tower__meta">
                {guide.readingTime} <span aria-hidden>·</span>{" "}
                <Link href={guide.href} data-interactive>
                  {labels.read} {rtl ? "↖" : "↗"}
                </Link>
              </p>
            </li>
          ))}
        </ol>

        <ol className="tower__index" aria-label={labels.index}>
          {guides.map((guide, i) => (
            <li key={guide.href}>
              <button type="button" data-mark onClick={() => goTo(i)} aria-label={guide.title}>
                {String(i + 1).padStart(2, "0")}
              </button>
            </li>
          ))}
        </ol>

        <a className="tower__skip" href={labels.skipTo} data-interactive>
          {labels.skip} ↓
        </a>
      </div>
    </section>
  );
}
