"use client";

import { useSyncExternalStore } from "react";
import { shared } from "../shared-value";

/**
 * What the parts of the automation page share: whether its demo line is
 * stopped, where the page is along the line, and how many gates are switched
 * on. Motion is reduced: stopped from the start, until the visitor runs it.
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

/** Where the page is along the line (see BEAT). */
export const lineBeat = shared(0);
/** How many gates are switched on, while "How it works" builds the line up (null: all). */
export const lineLive = shared<number | null>(null);
