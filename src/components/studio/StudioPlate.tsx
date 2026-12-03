"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";
import { createLockOverlay } from "@/components/hud/lock-overlay";
import { PLATE } from "@/lib/site/plate";
import type { PlateScene } from "./plate-scene";

const PlateCanvas = dynamic(() => import("./PlateCanvas"), { ssr: false });

/** Seconds the overlay stays on each line of the plate. */
const DWELL = 2.6;

/**
 * The studio's rating plate. With hardware WebGL it is a chrome plate in 3D
 * that tilts to the pointer and turns with the scroll, while the tracking
 * overlay reads it line by line; the specs stay in the page as text either
 * way (visible without the 3D, for screen readers with it).
 */
export function StudioPlate({ label }: { label: string }) {
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<PlateScene | null>(null);
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [calm, setCalm] = useState(false);
  const [bloom, setBloom] = useState(true);

  const onScene = useCallback((s: PlateScene | null) => {
    scene.current = s;
  }, []);
  const onFail = useCallback(() => {
    scene.current = null;
    setReady(false);
    setOn(false);
  }, []);

  useEffect(() => {
    const start = () => {
      setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setBloom(canAffordDepthOfField());
      if (canRunScene()) setOn(true);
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
    const stage = el.querySelector<HTMLElement>(".plate__stage")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const overlay = createLockOverlay(stage, { pad: 10 });
    const lines = PLATE.rows.length + 1;
    const pointer = { x: 0, y: 0 };
    const aim = { x: 0, y: 0 };
    let visible = false;
    let raf = 0;
    let lastNow = 0;
    let time = 0;
    let drew = false;

    const frame = (now: number) => {
      raf = 0;
      const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
      lastNow = now;
      time += dt;
      const s = scene.current;
      if (s) {
        // The scroll turns the plate face-on as it rises up the screen.
        const r = el.getBoundingClientRect();
        const turn = Math.max(-1, Math.min(1, 1 - (r.top + r.height / 2) / (window.innerHeight / 2)));
        const k = 1 - Math.exp(-5 * dt);
        aim.x += (pointer.x - aim.x) * k;
        aim.y += (pointer.y - aim.y) * k;
        const lock = reduce ? lines - 1 : Math.floor(time / DWELL) % lines;
        const out = s.render(time, turn, aim, lock);
        overlay.update({ id: lock, ...out }, dt, time, { reduce });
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
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const r = stage.getBoundingClientRect();
      pointer.x = Math.max(-1, Math.min(1, ((event.clientX - r.left) / r.width) * 2 - 1));
      pointer.y = Math.max(-1, Math.min(1, ((event.clientY - r.top) / r.height) * 2 - 1));
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      overlay.destroy();
      window.removeEventListener("pointermove", onMove);
    };
  }, [on]);

  return (
    <div ref={root} className={`plate${on ? " is-3d" : ""}${ready ? " is-ready" : ""}`}>
      <div className="plate__stage" data-force-dark>
        {on ? <PlateCanvas calm={calm} bloom={bloom} onScene={onScene} onFail={onFail} /> : null}
      </div>
      <dl className="plate__specs" aria-label={label} lang="en" dir="ltr">
        <div className="plate__head">
          <dt className="sr-only">Maker</dt>
          <dd>
            <strong>{PLATE.title}</strong> <span>{PLATE.subtitle}</span>
          </dd>
        </div>
        {PLATE.rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
        <div>
          <dt>{PLATE.signedLabel}</dt>
          <dd className="plate__signature">{PLATE.signature}</dd>
        </div>
      </dl>
    </div>
  );
}
