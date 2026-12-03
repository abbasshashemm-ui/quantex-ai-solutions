"use client";

import { useEffect, useRef } from "react";
import { createSpineScene, type SpineScene } from "./spine-scene";

type Props = {
  sections: number;
  calm: boolean;
  bloom: boolean;
  rtl: boolean;
  onScene: (scene: SpineScene | null) => void;
  onFail: (reason?: unknown) => void;
};

/** Mounts the chrome spine on a canvas. Loaded with next/dynamic, so three.js is not in the first bundle. */
export default function SpineCanvas({ sections, calm, bloom, rtl, onScene, onFail }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: SpineScene;
    try {
      scene = createSpineScene(canvas, sections, { calm, bloom, rtl });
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
  }, [sections, calm, bloom, rtl, onScene, onFail]);

  return <canvas ref={ref} className="spine__canvas" aria-hidden />;
}
