"use client";

import { useEffect, useRef } from "react";
import { createPlateScene, type PlateScene } from "./plate-scene";

type Props = {
  calm: boolean;
  bloom: boolean;
  onScene: (scene: PlateScene | null) => void;
  onFail: (reason?: unknown) => void;
};

/** Mounts the studio plate on a canvas. Loaded with next/dynamic, so three.js is not in the first bundle. */
export default function PlateCanvas({ calm, bloom, onScene, onFail }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: PlateScene;
    try {
      scene = createPlateScene(canvas, { calm, bloom });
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
  }, [calm, bloom, onScene, onFail]);

  return <canvas ref={ref} className="plate__canvas" aria-hidden />;
}
