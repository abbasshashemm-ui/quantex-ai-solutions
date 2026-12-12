"use client";

import { useCallback, useRef } from "react";
import { useCanvasScene } from "@/components/story/use-canvas-scene";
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
  const build = useCallback(
    (canvas: HTMLCanvasElement) => createTowerScene(canvas, specs, { rtl, calm, depthOfField }),
    [specs, rtl, calm, depthOfField],
  );
  useCanvasScene(ref, build, onScene, onFail);
  return <canvas ref={ref} className="tower__canvas" aria-hidden />;
}
