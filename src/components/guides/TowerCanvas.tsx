"use client";

import { useEffect, useRef } from "react";
import { createTowerScene, type TabletSpec, type TowerScene } from "./tower-scene";

type Props = {
  specs: TabletSpec[];
  rtl: boolean;
  calm: boolean;
  depthOfField: boolean;
  onScene: (scene: TowerScene | null) => void;
  onFail: (reason?: unknown) => void;
};

/** Mounts the guides tower on a canvas. Loaded with next/dynamic, so three.js is not in the first bundle. */
export default function TowerCanvas({ specs, rtl, calm, depthOfField, onScene, onFail }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: TowerScene;
    try {
      scene = createTowerScene(canvas, specs, { rtl, calm, depthOfField });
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
      // Gone for good: hand the context back. A browser keeps only so many
      // alive, and the oldest one it would drop is the shared stage's.
      if (!canvas.isConnected) canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [specs, rtl, calm, depthOfField, onScene, onFail]);

  return <canvas ref={ref} className="tower__canvas" aria-hidden />;
}
