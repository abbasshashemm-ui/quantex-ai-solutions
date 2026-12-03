"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";
import type { SpineScene } from "./spine-scene";

const SpineCanvas = dynamic(() => import("./SpineCanvas"), { ssr: false });

export type SpineSection = { id: string; label: string };

/**
 * The spine that runs the length of a page: each section hangs off its own
 * vertebra, and the nerve is lit down to the section on screen. On wide
 * screens with hardware WebGL it is a chrome spine in a sticky column; on
 * phones, and without WebGL, a hairline rail with one notch per section.
 * Either way the section names are links, so it doubles as the page index.
 */
export function ChromeSpine({
  sections,
  label,
  rtl = false,
}: {
  sections: SpineSection[];
  label: string;
  rtl?: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const scene = useRef<SpineScene | null>(null);
  const [webgl, setWebgl] = useState(false);
  const [ready, setReady] = useState(false);
  const [calm, setCalm] = useState(false);
  const [bloom, setBloom] = useState(true);
  const [active, setActive] = useState(0);

  const onScene = useCallback((s: SpineScene | null) => {
    scene.current = s;
  }, []);
  const onFail = useCallback(() => {
    scene.current = null;
    setReady(false);
    setWebgl(false);
  }, []);

  useEffect(() => {
    const start = () => {
      setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setBloom(canAffordDepthOfField());
      // Only where the column shows: the rail serves narrow screens.
      if (window.matchMedia("(min-width: 1024px)").matches && canRunScene()) setWebgl(true);
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = globalThis.setTimeout(start, 400);
    return () => globalThis.clearTimeout(id);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const targets = sections
      .map((s) => document.getElementById(s.id))
      .filter((t): t is HTMLElement => Boolean(t));
    if (targets.length === 0) return;
    const brackets = el.querySelector<HTMLElement>("[data-lock]");
    const readout = el.querySelector<HTMLElement>("[data-readout]");
    const stage = el.querySelector<HTMLElement>(".spine__stage");
    const pointer = { x: 0, y: 0 };
    let raf = 0;
    let last = 0;
    let time = 0;
    let shown = -1;
    let drew = false;

    // Page progress in sections: 2.5 is halfway from the third to the fourth.
    const progress = () => {
      const line = window.innerHeight * 0.42;
      const tops = targets.map((t) => t.getBoundingClientRect().top);
      if (line < tops[0]) return 0;
      for (let i = 0; i < tops.length - 1; i += 1) {
        if (line < tops[i + 1]) return i + (line - tops[i]) / Math.max(1, tops[i + 1] - tops[i]);
      }
      const lastRect = targets[targets.length - 1].getBoundingClientRect();
      return Math.min(tops.length - 1 + (line - lastRect.top) / Math.max(1, lastRect.height), tops.length - 1);
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += dt;
      const p = progress();
      el.style.setProperty("--spine-p", String(p / Math.max(1, targets.length - 1)));
      const current = Math.min(targets.length - 1, Math.round(p));
      if (current !== shown) {
        shown = current;
        setActive(current);
      }
      const s = scene.current;
      if (s && stage) {
        const box = s.render(p, time, pointer);
        const pad = 14;
        if (brackets) {
          brackets.style.transform = `translate(${box.x - pad}px, ${box.y - pad}px)`;
          brackets.style.width = `${box.w + pad * 2}px`;
          brackets.style.height = `${box.h + pad * 2}px`;
        }
        if (readout) {
          readout.textContent = `V ${String(current + 1).padStart(2, "0")} / ${String(targets.length).padStart(2, "0")}   Y ${(-p * 1.68).toFixed(2)} M   NERVE ${Math.round((p / Math.max(1, targets.length - 1)) * 100)}%`;
        }
        if (!drew) {
          drew = true;
          setReady(true);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    const go = (i: number) => {
      const t = targets[i];
      if (t) t.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    };
    const onClick = (event: MouseEvent) => {
      const s = scene.current;
      if (!s || !stage) return;
      const rect = stage.getBoundingClientRect();
      const i = s.hit(event.clientX - rect.left, event.clientY - rect.top);
      if (i >= 0) go(i);
    };
    const onHover = (event: PointerEvent) => {
      const s = scene.current;
      if (!s || !stage) return;
      const rect = stage.getBoundingClientRect();
      stage.style.cursor = s.hit(event.clientX - rect.left, event.clientY - rect.top) >= 0 ? "pointer" : "";
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    stage?.addEventListener("click", onClick);
    stage?.addEventListener("pointermove", onHover);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      stage?.removeEventListener("click", onClick);
      stage?.removeEventListener("pointermove", onHover);
    };
  }, [sections, webgl, calm]);

  return (
    <aside
      ref={root}
      className={`spine${webgl ? " has-3d" : ""}${ready ? " is-ready" : ""}`}
      data-force-dark
      aria-label={label}
    >
      <div className="spine__stage">
        {webgl ? (
          <SpineCanvas sections={sections.length} rtl={rtl} calm={calm} bloom={bloom} onScene={onScene} onFail={onFail} />
        ) : null}
        <div className="spine__lock" data-lock aria-hidden />
        <p className="spine__readout" data-readout aria-hidden />
      </div>

      <div className="spine__rail" aria-hidden>
        <span className="spine__nerve" />
      </div>

      <ol className="spine__index">
        {sections.map((s, i) => (
          <li key={s.id} style={{ "--i": i } as CSSProperties}>
            <a href={`#${s.id}`} data-interactive aria-current={i === active ? "true" : undefined}>
              <span className="spine__n">{String(i + 1).padStart(2, "0")}</span>
              <span className="spine__label">{s.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </aside>
  );
}
