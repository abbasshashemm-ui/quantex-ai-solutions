"use client";

import { useCallback, useRef } from "react";
import { useCanvasScene } from "@/components/story/use-canvas-scene";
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
  const build = useCallback(
    (canvas: HTMLCanvasElement) => createHelixScene(canvas, sections, { calm, bloom, rtl, labels }),
    [sections, labels, calm, bloom, rtl],
  );
  useCanvasScene(ref, build, onScene, onFail);
  return <canvas ref={ref} className="helix__canvas" aria-hidden />;
}
