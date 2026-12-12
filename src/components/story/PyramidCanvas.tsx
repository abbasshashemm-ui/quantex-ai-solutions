"use client";

import { useCallback, useRef } from "react";
import { createPyramidScene, type PyramidScene } from "./pyramid-scene";
import { useCanvasScene } from "./use-canvas-scene";

type Props = {
  rtl: boolean;
  calm: boolean;
  depthOfField: boolean;
  framing?: "story" | "centred";
  /** Receives the scene once it can draw, and null when it is gone. */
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
  const build = useCallback(
    (canvas: HTMLCanvasElement) => createPyramidScene(canvas, { rtl, calm, depthOfField, framing }),
    [rtl, calm, depthOfField, framing],
  );
  useCanvasScene(ref, build, onScene, onFail);
  return <canvas ref={ref} className="story__canvas" aria-hidden />;
}
