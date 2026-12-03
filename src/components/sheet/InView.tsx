"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Holds its content in a "waiting" state (class "is-wait") until it scrolls
 * into view, for CSS to animate from. The server sends the finished state, so
 * the content reads without JavaScript; with reduced motion it never waits.
 */
export function InView({ children, className = "", threshold = 0.3 }: { children: ReactNode; className?: string; threshold?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Only wait for content that is still below the screen.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.8) return;
    const start = window.setTimeout(() => setWaiting(true), 0);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setWaiting(false);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => {
      window.clearTimeout(start);
      io.disconnect();
    };
  }, [threshold]);

  return (
    <div ref={ref} className={`${className}${waiting ? " is-wait" : ""}`}>
      {children}
    </div>
  );
}
