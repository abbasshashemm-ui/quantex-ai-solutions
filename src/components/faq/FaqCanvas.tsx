"use client";

import { useEffect, useRef } from "react";
import type { TabletSpec } from "@/components/guides/tower-scene";
import { createFaqScene, type FaqScene } from "./faq-scene";

type Props = {
  specs: TabletSpec[];
  rtl: boolean;
  calm: boolean;
  bloom: boolean;
  onScene: (scene: FaqScene | null) => void;
  onFail: (reason?: unknown) => void;
};

/** Mounts the FAQ cartridge on a canvas. Loaded with next/dynamic, so three.js is not in the first bundle. */
export default function FaqCanvas({ specs, rtl, calm, bloom, onScene, onFail }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: FaqScene;
    try {
      scene = createFaqScene(canvas, specs, { rtl, calm, bloom });
    } catch (error) {
      onFail(error);
      return;
    }
    const observer = new ResizeObserver(() => scene.resize());
    observer.observe(canvas);
    const onLost = (event: Event) => {
      event.preventDefault();
      onFail("The graphics context was lost.");
    };
    canvas.addEventListener("webglcontextlost", onLost);
    onScene(scene);
    return () => {
      onScene(null);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.dispose();
    };
  }, [specs, rtl, calm, bloom, onScene, onFail]);

  return <canvas ref={ref} className="faq-cart__canvas" aria-hidden />;
}
