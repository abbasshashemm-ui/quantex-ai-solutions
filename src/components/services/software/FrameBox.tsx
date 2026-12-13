"use client";

import { useCallback, useEffect, useRef } from "react";
import { StageView } from "@/components/stage/StageView";
import type { FrameState, FrameView } from "@/components/stage/frame-view";
import type { View } from "@/components/stage/stage";

/**
 * The chrome frame round a box of the page: corner brackets, and as many of
 * its four rails as are fitted. It fills the box it is put in, which must be
 * positioned. Where the scene cannot run the same frame is drawn flat.
 */
export function FrameBox({ rails = 4, rtl = false }: { rails?: number; rtl?: boolean }) {
  const view = useRef<FrameView | null>(null);
  // What the page last asked for, for a scene that arrives after it.
  const asked = useRef<FrameState>({ corners: true, rails });

  useEffect(() => {
    asked.current = { corners: true, rails };
    view.current?.set(asked.current);
  }, [rails]);

  const factory = useCallback(() => import("@/components/stage/frame-view").then((m) => m.frameView({ rtl })), [rtl]);
  const onView = useCallback((next: View | null) => {
    view.current = next as FrameView | null;
    view.current?.set(asked.current);
  }, []);

  return (
    <StageView
      className="bld-frame"
      load={factory}
      onView={onView}
      poster={
        <span className="bld-flat" data-rails={rails}>
          <i />
          <i />
          <i />
          <i />
          <b />
          <b />
          <b />
          <b />
        </span>
      }
    />
  );
}
