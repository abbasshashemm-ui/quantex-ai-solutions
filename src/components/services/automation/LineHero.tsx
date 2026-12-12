"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { BEAT, GATES, PIPES } from "@/components/stage/line-constants";
import { lineBeat } from "./line-state";

export type LineHeroLabels = {
  state: string;
  states: [string, string, string];
  byHand: string;
  connected: string;
  hint: string;
};

/**
 * The automation page's hero: the page's words over the heap, held on screen
 * while the scroll through it pulls the heap straight into the line. A readout
 * along the bottom counts the routes still carried by hand and the tools joined.
 */
export function LineHero({ labels, children }: { labels: LineHeroLabels; children: ReactNode }) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const state = el.querySelector<HTMLElement>("[data-line-state]")!;
    const byHand = el.querySelector<HTMLElement>("[data-line-hand]")!;
    const joined = el.querySelector<HTMLElement>("[data-line-joined]")!;
    let last = "";
    return lineBeat.follow((beat) => {
      const order = Math.min(1, Math.max(0, beat / BEAT.line));
      const phase = order <= 0.02 ? 0 : order < 0.98 ? 1 : 2;
      const text = `${phase}:${Math.round(PIPES * (1 - order))}:${Math.round(GATES * order)}`;
      if (text === last) return;
      last = text;
      el.dataset.phase = String(phase);
      state.textContent = labels.states[phase];
      byHand.textContent = String(Math.round(PIPES * (1 - order))).padStart(2, "0");
      joined.textContent = `${Math.round(GATES * order)}/${GATES}`;
    });
  }, [labels.states]);

  return (
    <section ref={root} className="line-hero" data-force-dark data-dark-zone data-phase="0" data-line-section="0" data-beat={`${BEAT.tangle} ${BEAT.line}`}>
      <div className="line-hero__pin">
        <div className="line-hero__copy">{children}</div>
        <div className="line-hero__hud">
          <dl>
            <div>
              <dt>{labels.state}</dt>
              <dd data-line-state>{labels.states[0]}</dd>
            </div>
            <div>
              <dt>{labels.byHand}</dt>
              <dd data-line-hand>{String(PIPES).padStart(2, "0")}</dd>
            </div>
            <div>
              <dt>{labels.connected}</dt>
              <dd data-line-joined>0/{GATES}</dd>
            </div>
          </dl>
          <p className="line-hero__hint">{labels.hint}</p>
        </div>
      </div>
    </section>
  );
}
