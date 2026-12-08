"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Start each page at its top. Not on the first page of a visit: there the
 * browser's own position stands (a reload part-way down, a link to an anchor).
 */
export function ScrollToTopOnNavigate() {
  const pathname = usePathname();
  const shown = useRef(pathname);

  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname]);

  return null;
}
