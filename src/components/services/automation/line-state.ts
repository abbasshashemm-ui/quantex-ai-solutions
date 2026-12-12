"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the automation page's demo line is stopped, shared by the line in the
 * hero and the readout that follows the page. Motion is reduced: stopped from
 * the start, until the visitor runs it.
 */
let stopped: boolean | null = null;
const listeners = new Set<() => void>();
const CALM = "(prefers-reduced-motion: reduce)";

function subscribe(change: () => void) {
  listeners.add(change);
  const query = window.matchMedia(CALM);
  query.addEventListener("change", change);
  return () => {
    listeners.delete(change);
    query.removeEventListener("change", change);
  };
}

const read = () => stopped ?? window.matchMedia(CALM).matches;

export function useLineStopped() {
  return useSyncExternalStore(subscribe, read, () => false);
}

export function setLineStopped(value: boolean) {
  stopped = value;
  listeners.forEach((fn) => fn());
}
