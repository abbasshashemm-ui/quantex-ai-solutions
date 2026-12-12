"use client";

import { useSyncExternalStore } from "react";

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

/** A value some part of the page sets and others follow, without rendering. */
function shared<T>(first: T) {
  let value = first;
  const followers = new Set<(value: T) => void>();
  return {
    set: (next: T) => {
      if (next === value) return;
      value = next;
      followers.forEach((fn) => fn(value));
    },
    /** Calls `fn` with the value now and whenever it changes; returns how to stop. */
    follow: (fn: (value: T) => void) => {
      followers.add(fn);
      fn(value);
      return () => {
        followers.delete(fn);
      };
    },
  };
}

/** Where the page is along the line (see BEAT). */
export const lineBeat = shared(0);
/** How many gates are switched on, while "How it works" builds the line up (null: all). */
export const lineLive = shared<number | null>(null);
