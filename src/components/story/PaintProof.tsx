"use client";

import { useEffect, useState } from "react";

/** Google's line for a good largest paint: above it, the page says nothing about its speed. */
const GOOD_MS = 2500;

/**
 * How fast this page drew on the visitor's own connection: the largest
 * contentful paint, measured in their browser. Shown only where the browser
 * measures it, for the page it actually loaded (not one reached by a link
 * inside the site afterwards), and only when it was fast.
 */
export function PaintProof({ text }: { text: string }) {
  const [seconds, setSeconds] = useState<string | null>(null);

  useEffect(() => {
    if (!PerformanceObserver.supportedEntryTypes?.includes("largest-contentful-paint")) return;
    const loaded = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (!loaded || new URL(loaded.name).pathname !== window.location.pathname) return;
    let last = 0;
    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      last = entries[entries.length - 1]?.startTime ?? last;
    });
    observer.observe({ type: "largest-contentful-paint", buffered: true });
    // The largest paint is final once the visitor first interacts or after the page settles.
    const settle = window.setTimeout(() => {
      observer.disconnect();
      if (last > 0 && last <= GOOD_MS) setSeconds((last / 1000).toFixed(1));
    }, 4000);
    return () => {
      window.clearTimeout(settle);
      observer.disconnect();
    };
  }, []);

  if (!seconds) return null;
  const [before, after] = text.split("{s}");
  return (
    <li>
      {before}
      <bdi dir="ltr">{seconds}</bdi>
      {after}
    </li>
  );
}
