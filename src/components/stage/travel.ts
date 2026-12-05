import { canRunScene } from "@/components/story/gpu";

/**
 * The part of the stage every page loads: no three.js here. It decides
 * whether 3D may run at all, and remembers which object is on its way to
 * the next page, so that page can wait for it instead of showing its own.
 */

let allowed: boolean | null = null;

/** Hardware WebGL here (checked once per visit). */
export function stageAllowed(): boolean {
  if (allowed === null) allowed = typeof window !== "undefined" && canRunScene();
  return allowed;
}

export function prefersCalm(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type Incoming = { kind: string; at: number };
let incoming: Incoming | null = null;

/** An object has left a link and is flying to the next page. */
export function setIncoming(kind: string | null) {
  incoming = kind ? { kind, at: performance.now() } : null;
}

/** True while an object of this kind is still on its way (gives up after 2.5 s). */
export function isIncoming(kind: string): boolean {
  return !!incoming && incoming.kind === kind && performance.now() - incoming.at < 2500;
}

/** Wait for `kind` to land (or for the flight to be given up). Calls `done` at once if none is coming. */
export function whenLanded(kind: string, done: () => void): () => void {
  if (!isIncoming(kind)) {
    done();
    return () => {};
  }
  let over = false;
  const finish = (event?: Event) => {
    if (over || (event instanceof CustomEvent && event.detail !== kind)) return;
    over = true;
    window.removeEventListener("stage:land", finish);
    window.clearTimeout(timer);
    done();
  };
  window.addEventListener("stage:land", finish);
  const timer = window.setTimeout(finish, 2600);
  return () => {
    over = true;
    window.removeEventListener("stage:land", finish);
    window.clearTimeout(timer);
  };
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
