"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { View, ViewFactory } from "./stage";
import { isIncoming, prefersCalm, stageAllowed, whenIdle, whenLanded } from "./travel";

type Props = {
  /** Loads the scene's code and returns its factory (keep three.js out of the page's bundle). */
  load: () => Promise<ViewFactory>;
  className?: string;
  /** Shown until the scene runs, and instead of it where it cannot. */
  poster?: ReactNode;
  /** The view, once it is on the stage (null when it leaves). */
  onView?: (view: View | null) => void;
  /** This element is where a flying object of this kind lands; the view waits, unseen, until it has. */
  land?: string;
  /** How much of this element's short side the view's object fills (0.62 unless said), so a flying object lands at that size. */
  landFill?: number;
  children?: ReactNode;
};

/**
 * A box on the page that the site's shared stage draws a 3D view into.
 * Nothing loads until the browser is idle, and only where hardware WebGL runs.
 */
export function StageView({ load, className, poster, onView, land, landFill, children }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  // Known not to run here (no hardware WebGL, or the context was lost).
  const [off, setOff] = useState(false);
  const loadRef = useRef(load);
  const onViewRef = useRef(onView);
  const landRef = useRef(land);
  useEffect(() => {
    loadRef.current = load;
    onViewRef.current = onView;
    landRef.current = land;
  });

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    let dead = false;
    let remove: (() => void) | undefined;
    let unfail: (() => void) | undefined;
    let unland: (() => void) | undefined;
    const stop = whenIdle(async () => {
      if (!stageAllowed()) {
        setOff(true);
        return;
      }
      try {
        const [{ getStage }, factory] = await Promise.all([import("./stage"), loadRef.current()]);
        if (dead) return;
        const stage = getStage();
        if (!stage) {
          setOff(true);
          return;
        }
        const added = stage.add(node, factory, prefersCalm());
        remove = added.remove;
        // An object is flying in to become this one: show the view once it lands.
        const kind = landRef.current;
        if (kind && isIncoming(kind)) {
          added.setHidden(true);
          unland = whenLanded(kind, () => added.setHidden(false));
        }
        unfail = stage.onFail(() => {
          remove = undefined;
          setLive(false);
          setOff(true);
          onViewRef.current?.(null);
        });
        onViewRef.current?.(added.view);
        setLive(true);
      } catch {
        setLive(false);
        setOff(true);
      }
    });
    return () => {
      dead = true;
      stop();
      unland?.();
      unfail?.();
      remove?.();
      onViewRef.current?.(null);
    };
  }, []);

  return (
    <div ref={el} className={`stage-view${className ? ` ${className}` : ""}`} data-live={live || undefined} data-off={off || undefined} data-land={land} data-land-fill={landFill}>
      {poster ? (
        <div className="stage-view__poster" aria-hidden>
          {poster}
        </div>
      ) : null}
      {children}
    </div>
  );
}
