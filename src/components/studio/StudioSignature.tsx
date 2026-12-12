"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";
import { PLATE } from "@/lib/site/plate";
import type { SignatureScene } from "./signature-scene";

const SignatureCanvas = dynamic(() => import("./SignatureCanvas"), { ssr: false });

type Props = {
  /** Accessible name of the signature ("Signed by Abbas Hachem, founder"). */
  label: string;
  /** The facts' toggle ("The studio in brief"). */
  factsLabel: string;
};

/**
 * The About page's opening: the founder's signature in chrome. With hardware
 * WebGL it is a 3D wire that writes itself when it comes into view, then
 * floats and turns with the pointer; without, the name in chrome type. The
 * studio's facts are one click away, and in the HTML either way.
 */
export function StudioSignature({ label, factsLabel }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<SignatureScene | null>(null);
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [calm, setCalm] = useState(false);
  const [bloom, setBloom] = useState(true);

  const onScene = useCallback((s: SignatureScene | null) => {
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
    const stage = el.querySelector<HTMLElement>(".sig__stage")!;
    const pointer = { x: 0, y: 0 };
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
        s.render(time, pointer);
        if (!drew) {
          drew = true;
          setReady(true);
        }
      }
      // With motion reduced the picture is still: one frame is all of it.
      if (visible && !(calm && drew)) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        lastNow = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(stage);
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const r = stage.getBoundingClientRect();
      pointer.x = Math.max(-1, Math.min(1, ((event.clientX - r.left) / r.width) * 2 - 1));
      pointer.y = Math.max(-1, Math.min(1, ((event.clientY - r.top) / r.height) * 2 - 1));
    };
    // Clicking the signature writes it again.
    const onClick = () => scene.current?.restart();
    window.addEventListener("pointermove", onMove, { passive: true });
    if (!calm) stage.addEventListener("click", onClick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      stage.removeEventListener("click", onClick);
    };
  }, [on, calm]);

  return (
    <div ref={root} className={`sig${on ? " is-3d" : ""}${ready ? " is-ready" : ""}${calm ? " is-calm" : ""}`}>
      <div className="sig__stage" data-force-dark>
        {on ? <SignatureCanvas calm={calm} bloom={bloom} onScene={onScene} onFail={onFail} /> : null}
        <p className="sig__name" aria-label={label}>
          {PLATE.signature}
        </p>
      </div>
      <p className="sig__est" lang="en" dir="ltr">
        Quantex Studio <span aria-hidden>✦</span> Beirut <span aria-hidden>✦</span> Est. 2024
      </p>
      <details className="sig__facts">
        <summary data-interactive>
          {factsLabel} <span aria-hidden>+</span>
        </summary>
        <dl lang="en" dir="ltr">
          {PLATE.rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}
