import { canRunScene } from "@/components/story/gpu";

/** The part of the stage every page loads: no three.js here. It decides whether 3D may run at all. */

let allowed: boolean | null = null;

/** Hardware WebGL here (checked once per visit). */
export function stageAllowed(): boolean {
  if (allowed === null) allowed = typeof window !== "undefined" && canRunScene();
  return allowed;
}

export function prefersCalm(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Run `fn` when the browser is idle (or soon). */
export function whenIdle(fn: () => void): () => void {
  if ("requestIdleCallback" in window) {
    const id = window.requestIdleCallback(fn, { timeout: 1200 });
    return () => window.cancelIdleCallback(id);
  }
  const id = globalThis.setTimeout(fn, 300);
  return () => globalThis.clearTimeout(id);
}
