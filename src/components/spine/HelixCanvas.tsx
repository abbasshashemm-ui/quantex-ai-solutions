"use client";

import { useEffect, useRef } from "react";
import { createHelixScene, type HelixScene } from "./helix-scene";

type Props = {
  sections: number;
  /** The sections' names, for their panels. */
  labels: string[];
  calm: boolean;
  bloom: boolean;
  rtl: boolean;
  onScene: (scene: HelixScene | null) => void;
  onFail: (reason?: unknown) => void;
};

/** Mounts the chrome helix on a canvas. Loaded with next/dynamic, so three.js is not in the first bundle. */
export default function HelixCanvas({ sections, labels, calm, bloom, rtl, onScene, onFail }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: HelixScene;
    try {
      scene = createHelixScene(canvas, sections, { calm, bloom, rtl, labels });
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
      // renderer.dispose() keeps the context; a canvas that has left the page hands it back.
      if (!canvas.isConnected) canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [sections, labels, calm, bloom, rtl, onScene, onFail]);

  return <canvas ref={ref} className="helix__canvas" aria-hidden />;
}
