"use client";

import { useEffect } from "react";

/** Past this many, the rest of a batch arrives together. */
const MAX_STAGGER = 5;

/**
 * One-shot reveal for [data-reveal] elements. The hidden state is only applied
 * once this runs (html.js-reveal), so content stays visible without JS or with
 * reduced motion.
 *
 * Elements that enter the view in the same batch (a row of cards, a list) are
 * staggered in document order through --reveal-i; one that enters alone gets
 * no delay.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const root = document.documentElement;
    const observer = new IntersectionObserver(
      (entries) => {
        const entering = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement)
          .sort((a, b) =>
            a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
          );
        entering.forEach((node, i) => {
          node.style.setProperty("--reveal-i", String(Math.min(i, MAX_STAGGER)));
          node.classList.add("is-revealed");
          observer.unobserve(node);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );

    const observeAll = () => {
      document
        .querySelectorAll("[data-reveal]:not(.is-revealed)")
        .forEach((node) => observer.observe(node));
    };

    root.classList.add("js-reveal");
    observeAll();
    // Streaming chat replies and route changes fire bursts of mutations; one
    // scan per frame covers them all.
    let scan = 0;
    const mutation = new MutationObserver(() => {
      if (scan) return;
      scan = requestAnimationFrame(() => {
        scan = 0;
        observeAll();
      });
    });
    mutation.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(scan);
      observer.disconnect();
      mutation.disconnect();
      root.classList.remove("js-reveal");
    };
  }, []);

  return null;
}
