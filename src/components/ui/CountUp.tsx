"use client";

import { useEffect, useRef } from "react";

const DURATION_MS = 1400;

/** Fast start, long settle: the figure lands rather than stops. */
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

/**
 * A figure such as "10+" or "24h" that counts up from zero the first time it
 * scrolls into view. The server renders the final value, and screen readers
 * get only that value; the counting copy is hidden from them. Without JS, or
 * with reduced motion, the final value simply stays.
 */
export function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const match = /^(\D*)(\d+)(.*)$/.exec(value);

  useEffect(() => {
    const node = ref.current;
    if (!node || !match) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const [, prefix, digits, suffix] = match;
    const target = Number(digits);
    let frame = 0;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min((now - start) / DURATION_MS, 1);
          node.textContent = `${prefix}${Math.round(target * easeOutExpo(t))}${suffix}`;
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
    // The value is the only input; `match` is derived from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <>
      <span className="sr-only">{value}</span>
      <span ref={ref} aria-hidden>
        {value}
      </span>
    </>
  );
}
