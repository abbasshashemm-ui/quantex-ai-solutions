"use client";

import { useCallback, useRef } from "react";
import { useCanvasScene } from "@/components/story/use-canvas-scene";
import { createSignatureScene, type SignatureScene } from "./signature-scene";

type Props = {
  calm: boolean;
  bloom: boolean;
  onScene: (scene: SignatureScene | null) => void;
  onFail: (reason?: unknown) => void;
};

/** Mounts the chrome signature on a canvas. Loaded with next/dynamic, so three.js is not in the first bundle. */
export default function SignatureCanvas({ calm, bloom, onScene, onFail }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const build = useCallback((canvas: HTMLCanvasElement) => createSignatureScene(canvas, { calm, bloom }), [calm, bloom]);
  // A resize empties the canvas; with motion reduced nothing else would draw it again.
  const afterResize = useCallback(
    (scene: SignatureScene) => {
      if (calm) scene.render(0, { x: 0, y: 0 });
    },
    [calm],
  );
  useCanvasScene(ref, build, onScene, onFail, afterResize);
  return <canvas ref={ref} className="sig__canvas" aria-hidden />;
}
