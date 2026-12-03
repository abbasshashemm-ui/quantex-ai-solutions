"use client";

import { useEffect, useRef } from "react";
import { buildRingSpecs, getUnitLoopPoints } from "@/components/hero/ring-math";

/**
 * The desktop's wallpaper: the Quantex triangle, drawn as seventeen lines of
 * light that turn slowly over pools of colour. The colour is plain CSS; the
 * canvas only draws the lines, at most 30 times a second (15 on phones), and
 * stops when the tab is hidden. With reduced motion it is drawn once.
 */
export function Wallpaper() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const rings = buildRingSpecs();
    const loop = getUnitLoopPoints();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const frameMs = coarse ? 1000 / 15 : 1000 / 30;
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    const start = performance.now();

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (time: number) => {
      const t = (time - start) / 1000;
      context.clearRect(0, 0, width, height);
      const portrait = height > width;
      // On a phone the triangle sits low, under the type rather than behind it.
      const size = portrait ? width * 0.56 : Math.min(width, height) * 0.46;
      const cx = portrait ? width * 0.62 : width * 0.68;
      const cy = portrait ? height * 0.86 : height * 0.5;
      // The whole spiral breathes and turns; each ring lags the one outside it,
      // so the twist tightens and loosens.
      const turn = t * 0.05;
      const breath = 1 + Math.sin(t * 0.4) * 0.025;

      rings.forEach((ring, index) => {
        const depth = index / (rings.length - 1);
        const scale = size * ring.scale * breath;
        const rotation = ring.rotation * (1 + Math.sin(t * 0.25) * 0.12) + turn;
        const cos = Math.cos(rotation);
        const sin = Math.sin(rotation);
        context.beginPath();
        loop.forEach(([x, y], k) => {
          const px = cx + (x * cos - y * sin) * scale;
          const py = cy - (x * sin + y * cos) * scale;
          if (k === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        });
        context.closePath();
        // A soft wide stroke under a fine one reads as a glowing line without
        // the cost of a canvas blur.
        const alpha = 0.55 - depth * 0.35;
        context.lineWidth = Math.max(1, 6 - depth * 4);
        context.strokeStyle = `rgba(150, 220, 255, ${alpha * 0.12})`;
        context.stroke();
        context.lineWidth = 1;
        context.strokeStyle = `rgba(236, 246, 255, ${alpha})`;
        context.stroke();
      });
    };

    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      if (time - last < frameMs) return;
      last = time;
      draw(time);
    };

    const run = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (calm.matches || document.hidden) {
        draw(start);
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    resize();
    run();
    canvas.dataset.ready = "true";
    const onResize = () => {
      resize();
      if (frame === 0) draw(start);
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", run);
    calm.addEventListener("change", run);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", run);
      calm.removeEventListener("change", run);
    };
  }, []);

  return (
    <div className="os-wallpaper" aria-hidden>
      <div className="os-wallpaper__pools" />
      <canvas ref={canvasRef} className="os-wallpaper__lines" />
      <div className="os-wallpaper__grain" />
    </div>
  );
}
