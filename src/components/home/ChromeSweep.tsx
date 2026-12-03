"use client";

import { useEffect, useRef } from "react";

/**
 * A statement that lights up word by word in chrome as it scrolls through
 * the screen, then keeps a slow wave of light running through the words.
 * The words are in the server HTML as they are; only their colour moves.
 * Progress is a single custom property (--p) on the paragraph; the CSS
 * works out each word from its index.
 */
export function ChromeSweep({ text, className = "" }: { text: string; className?: string }) {
  const root = useRef<HTMLParagraphElement>(null);
  const words = text.split(/\s+/);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--p", "1");
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // Starts as the top enters the lower 90% of the screen, done when the
      // bottom is two thirds of the way down.
      const p = (vh * 0.9 - rect.top) / (vh * 0.9 - vh * 0.66 + rect.height);
      el.style.setProperty("--p", Math.min(1, Math.max(0, p)).toFixed(4));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <p ref={root} className={`sweep ${className}`} style={{ "--n": words.length } as React.CSSProperties}>
      {words.map((word, i) => (
        <span key={i} className="sweep__w" style={{ "--i": i } as React.CSSProperties}>
          {word}{" "}
        </span>
      ))}
    </p>
  );
}
