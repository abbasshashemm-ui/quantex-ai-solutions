"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PyramidScene } from "./pyramid-scene";
import { CHAPTERS, LAYER_COUNT, clamp, lerp } from "./story-script";
import { canAffordDepthOfField, canRunScene } from "./gpu";

const PyramidCanvas = dynamic(() => import("./PyramidCanvas"), { ssr: false });

/** The home page story's layer order, so each service page shows its own layer. */
const LAYER_SLUGS = [
  "custom-system-architectures",
  "high-converting-websites",
  "seo",
  "custom-software-development",
  "business-process-automation",
  "custom-intelligent-chatbots",
] as const;

type Props = {
  slug: string;
  name: string;
  rtl?: boolean;
};

/**
 * A service page's layer of the pyramid: the same chrome sculpture as the home
 * page, with the camera on this service's layer. Scrolling past it drifts the
 * camera along the layer. Without hardware WebGL it keeps the still mark.
 */
export function ServiceLayer({ slug, name, rtl = false }: Props) {
  const index = LAYER_SLUGS.indexOf(slug as (typeof LAYER_SLUGS)[number]);
  const root = useRef<HTMLElement>(null);
  const scene = useRef<PyramidScene | null>(null);
  const [webgl, setWebgl] = useState(false);
  const [ready, setReady] = useState(false);
  // As on the home page: the still mark only where the 3D can't run.
  const [still, setStill] = useState(false);
  const [calm, setCalm] = useState(false);
  const [depthOfField, setDepthOfField] = useState(true);

  const onScene = useCallback((s: PyramidScene | null) => {
    scene.current = s;
  }, []);
  const onFail = useCallback(() => {
    scene.current = null;
    setReady(false);
    setWebgl(false);
    setStill(true);
  }, []);

  useEffect(() => {
    if (index < 0) return;
    const start = () => {
      setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setDepthOfField(canAffordDepthOfField());
      if (canRunScene()) setWebgl(true);
      else setStill(true);
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = globalThis.setTimeout(start, 400);
    return () => globalThis.clearTimeout(id);
  }, [index]);

  useEffect(() => {
    const el = root.current;
    if (!el || !webgl || index < 0) return;
    const readout = el.querySelector<HTMLElement>("[data-readout]");
    // The stretch of the story where the camera sits on this layer.
    const [a, b] = CHAPTERS.layers[index];
    const from = a + 0.018;
    const to = b - 0.018;
    let raf = 0;
    let last = 0;
    let time = 0;
    let visible = false;
    let drew = false;

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += dt;
      const r = el.getBoundingClientRect();
      // 0 as the frame enters at the bottom of the screen, 1 as it leaves at the top.
      const t = clamp((window.innerHeight - r.top) / (window.innerHeight + r.height), 0, 1);
      const s = scene.current;
      if (s) {
        const out = s.render(lerp(from, to, t), time);
        if (readout) readout.textContent = out.readout;
        if (!drew) {
          drew = true;
          setReady(true);
        }
      }
      if (visible) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [webgl, index]);

  if (index < 0) return null;
  const number = `${String(index + 1).padStart(2, "0")} / ${String(LAYER_COUNT).padStart(2, "0")}`;

  return (
    <figure ref={root} className={`service-layer${ready ? " is-3d" : ""}${still ? " is-still" : ""}`} data-force-dark>
      <Image
        src="/hero/chrome-mark.webp"
        alt=""
        width={1000}
        height={1000}
        sizes="(max-width: 1024px) 60vw, 26rem"
        loading="eager"
        className="service-layer__poster"
      />
      {webgl && (
        <PyramidCanvas
          rtl={rtl}
          calm={calm}
          depthOfField={depthOfField}
          framing="centred"
          onScene={onScene}
          onFail={onFail}
        />
      )}
      <figcaption className="service-layer__caption">
        <span>
          {number} <span className="service-layer__star">{"✦"}</span> {name}
        </span>
      </figcaption>
      <p className="service-layer__readout" aria-hidden data-readout />
    </figure>
  );
}
