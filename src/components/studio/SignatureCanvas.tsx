"use client";

import { useEffect, useRef } from "react";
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

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: SignatureScene;
    try {
      scene = createSignatureScene(canvas, { calm, bloom });
    } catch (error) {
      onFail(error);
      return;
    }
    // A resize empties the canvas; with motion reduced nothing else would draw it again.
    const observer = new ResizeObserver(() => {
      scene.resize();
      if (calm) scene.render(0, { x: 0, y: 0 });
    });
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

  return <canvas ref={ref} className="sig__canvas" aria-hidden />;
}
