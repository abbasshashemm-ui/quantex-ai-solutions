"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { StageView } from "./StageView";
import type { View } from "./stage";
import type { ScanStatus, ScanView } from "./scan-view";

/**
 * The site check's chrome page: scanning while the check runs, then cracked
 * where the real report found problems. `poster` stands in without WebGL.
 */
export function SiteScan({
  scanning,
  results,
  caption,
  poster,
}: {
  scanning: boolean;
  results: ScanStatus[] | null;
  caption?: string;
  poster?: ReactNode;
}) {
  const view = useRef<ScanView | null>(null);
  const state = useRef({ scanning, results });
  useEffect(() => {
    state.current = { scanning, results };
    view.current?.setScanning(scanning);
    view.current?.setResults(results);
  }, [scanning, results]);

  const load = useCallback(() => import("./scan-view").then((m) => m.scanView()), []);
  const onView = useCallback((v: View | null) => {
    view.current = v as ScanView | null;
    view.current?.setScanning(state.current.scanning);
    view.current?.setResults(state.current.results);
  }, []);

  return (
    <figure className="site-scan">
      <StageView className="site-scan__stage" load={load} onView={onView} poster={poster} land="screen" />
      {caption ? <figcaption className="site-scan__caption">{caption}</figcaption> : null}
    </figure>
  );
}
