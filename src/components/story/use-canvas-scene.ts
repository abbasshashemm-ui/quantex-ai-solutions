"use client";

import { useEffect, type RefObject } from "react";
import { nextTask } from "./warm";

/** What every chrome scene offers the page that mounts it. */
export type CanvasScene = {
  resize: () => void;
  warm: () => Promise<void>;
  dispose: () => void;
};

/**
 * Builds a scene on a canvas and hands it to the page once it can draw. The
 * start-up runs in steps, each its own task, so the page keeps painting and
 * answering input: the scene is built after the current task, its shaders
 * compiled after that (in the background where the driver allows), and only
 * then is it handed over for its first frame. Tearing down disposes it and,
 * once the canvas has left the page, hands its WebGL context back: a browser
 * keeps only so many alive, and the oldest one it would drop is the shared
 * stage's.
 *
 * `build` and `afterResize` must be stable (useCallback): a new one rebuilds the scene.
 */
export function useCanvasScene<S extends CanvasScene>(
  ref: RefObject<HTMLCanvasElement | null>,
  build: (canvas: HTMLCanvasElement) => S,
  onScene: (scene: S | null) => void,
  onFail: (reason?: unknown) => void,
  afterResize?: (scene: S) => void,
) {
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: S | null = null;
    let gone = false;
    const observer = new ResizeObserver(() => {
      if (!scene) return;
      scene.resize();
      afterResize?.(scene);
    });
    const onLost = (event: Event) => {
      event.preventDefault();
      onFail("The graphics context was lost.");
    };
    canvas.addEventListener("webglcontextlost", onLost);

    (async () => {
      await nextTask();
      if (gone) return;
      try {
        scene = build(canvas);
      } catch (error) {
        onFail(error);
        return;
      }
      await nextTask();
      if (gone) return;
      await scene.warm();
      if (gone) return;
      observer.observe(canvas);
      onScene(scene);
    })();

    return () => {
      gone = true;
      onScene(null);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      if (!scene) return;
      scene.dispose();
      if (!canvas.isConnected) canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [ref, build, onScene, onFail, afterResize]);
}
