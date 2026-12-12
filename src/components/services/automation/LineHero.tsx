"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import { GATES, STRANDS } from "@/components/stage/line-constants";
import type { LineView } from "@/components/stage/line-view";
import { useLineStopped } from "./line-state";

export type LineHeroLabels = {
  state: string;
  states: [string, string, string];
  byHand: string;
  connected: string;
  hint: string;
  gates: string[];
};

const CALM = "(prefers-reduced-motion: reduce)";
/** Pixels between two gates' labels below which the further one shows only its number. */
const TIGHT = 72;

/** Turns scroll through the hero into the line's order: a tangle at the top, straight by three quarters of the way. */
const orderAt = (p: number) => Math.min(1, Math.max(0, (p - 0.06) / 0.66));

/**
 * The automation page's hero: the page's words over the line, which straightens
 * as the visitor scrolls through the hero, held on screen while it does.
 */
export function LineHero({ rtl, labels, children }: { rtl: boolean; labels: LineHeroLabels; children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const view = useRef<LineView | null>(null);
  // The order the scroll last asked for, for a view that arrives after it.
  const order = useRef(0);
  const gateEls = useRef<(HTMLLIElement | null)[]>([]);
  const stopped = useLineStopped();

  const load = useCallback(() => import("@/components/stage/line-view").then((m) => m.lineView({ rtl })), [rtl]);
  const onView = useCallback(
    (next: View | null) => {
      const line = next as LineView | null;
      view.current = line;
      if (!line) return;
      line.setRunning(!stopped);
      line.setOrder(order.current);
      line.onGates((gates) => {
        // Where gates crowd together in the distance, a gate keeps only its number.
        let last: { x: number; y: number } | null = null;
        gates.forEach((gate, i) => {
          const el = gateEls.current[i];
          if (!el) return;
          el.style.transform = `translate3d(${gate.x.toFixed(1)}px, ${gate.y.toFixed(1)}px, 0)`;
          el.style.setProperty("--lit", gate.lit.toFixed(2));
          const tight = last !== null && Math.hypot(gate.x - last.x, gate.y - last.y) < TIGHT;
          el.toggleAttribute("data-tight", tight);
          if (!tight) last = gate;
        });
      });
      root.current?.setAttribute("data-scene", "");
    },
    // The running state is passed on below as it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    view.current?.setRunning(!stopped);
  }, [stopped]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const state = el.querySelector<HTMLElement>("[data-line-state]")!;
    const byHand = el.querySelector<HTMLElement>("[data-line-hand]")!;
    const joined = el.querySelector<HTMLElement>("[data-line-joined]")!;
    const stage = el.querySelector<HTMLElement>(".line-hero__stage")!;
    let raf = 0;
    let last = "";
    const measure = () => {
      raf = 0;
      // Where motion is reduced, or the scene cannot run and only its flat drawing shows, the line is straight from the start.
      const still = window.matchMedia(CALM).matches || stage.hasAttribute("data-off");
      const box = el.getBoundingClientRect();
      const room = Math.max(1, box.height - window.innerHeight);
      const now = still ? 1 : orderAt(Math.min(1, Math.max(0, -box.top / room)));
      order.current = now;
      view.current?.setOrder(now);
      const phase = now <= 0.02 ? 0 : now < 0.98 ? 1 : 2;
      const text = `${phase}:${Math.round(STRANDS * (1 - now))}:${Math.round(GATES * now)}`;
      if (text === last) return;
      last = text;
      el.dataset.phase = String(phase);
      state.textContent = labels.states[phase];
      byHand.textContent = String(Math.round(STRANDS * (1 - now))).padStart(2, "0");
      joined.textContent = `${Math.round(GATES * now)}/${GATES}`;
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    const off = new MutationObserver(queue);
    off.observe(stage, { attributes: true, attributeFilter: ["data-off"] });
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(raf);
      off.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [labels.states]);

  return (
    <section ref={root} className="line-hero" data-force-dark data-dark-zone data-phase="0" data-line-section="0">
      <div className="line-hero__pin">
        <div className="line-hero__copy">{children}</div>
        <div className="line-hero__scene">
          <StageView className="line-hero__stage" load={load} onView={onView} poster={<LinePoster rtl={rtl} />} />
          <ol className="line-hero__gates" aria-hidden>
            {labels.gates.map((gate, i) => (
              <li
                key={gate}
                ref={(node) => {
                  gateEls.current[i] = node;
                }}
              >
                <span className="line-hero__gate-index">{String(i + 1).padStart(2, "0")}</span>
                {gate}
              </li>
            ))}
          </ol>
        </div>
        <div className="line-hero__hud">
          <dl>
          <div>
            <dt>{labels.state}</dt>
            <dd data-line-state>{labels.states[0]}</dd>
          </div>
          <div>
            <dt>{labels.byHand}</dt>
            <dd data-line-hand>{String(STRANDS).padStart(2, "0")}</dd>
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

/** The straight line, drawn flat: shown until the scene runs, and where it cannot. */
function LinePoster({ rtl }: { rtl: boolean }) {
  const gates = Array.from({ length: GATES }, (_, i) => 70 + i * 92);
  return (
    <svg viewBox="0 0 600 200" className="line-hero__poster" style={rtl ? { transform: "scaleX(-1)" } : undefined}>
      <line x1="0" y1="100" x2="600" y2="100" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1" />
      {gates.map((x) => (
        <rect key={x} x={x - 14} y="86" width="28" height="28" rx="6" fill="none" stroke="currentColor" strokeOpacity="0.8" strokeWidth="1.5" />
      ))}
    </svg>
  );
}
