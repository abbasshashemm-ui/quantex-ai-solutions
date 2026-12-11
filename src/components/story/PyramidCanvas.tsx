"use client";

import { useEffect, useRef } from "react";
import { createPyramidScene, type PyramidScene } from "./pyramid-scene";

type Props = {
  rtl: boolean;
  calm: boolean;
  depthOfField: boolean;
  framing?: "story" | "centred";
  /** Receives the scene once it exists, and null when it is gone. */
  onScene: (scene: PyramidScene | null) => void;
  onFail: (reason?: unknown) => void;
};

/**
 * Mounts the three.js pyramid on a canvas. It only builds and tears down the
 * scene; the page's scroll loop decides when to draw it. Loaded with
 * next/dynamic, so three.js never ships in the first bundle.
 */
export default function PyramidCanvas({ rtl, calm, depthOfField, framing = "story", onScene, onFail }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: PyramidScene;
    try {
      scene = createPyramidScene(canvas, { rtl, calm, depthOfField, framing });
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
  }, [rtl, calm, depthOfField, framing, onScene, onFail]);

  return <canvas ref={ref} className="story__canvas" aria-hidden />;
}
