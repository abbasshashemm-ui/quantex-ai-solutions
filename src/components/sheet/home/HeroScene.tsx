"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { flatPath, type Pt } from "./rings";

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const INK = "#111214";
const CHAR = "#2e3034";

/**
 * The opening scene. The page holds still while you scroll through it:
 * 1. the flat spiral ("It looks like magic."),
 * 2. the rings pull apart straight back from you into a tunnel ("Turn it,"),
 * 3. it folds flat again and the one rule is marked ("and it's engineering.").
 * The server sends the flat spiral with the whole headline lit (phase 0);
 * with reduced motion the scene jumps straight to step 3 and does not pin.
 */
export function HeroScene({ rings, copy, labels }: {
  rings: Pt[][];
  copy: ReactNode;
  labels: { rule: [string, string]; count: string; hint: string; fig: string };
}) {
  const sceneRef = useRef<HTMLElement>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const figRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const paths = pathRefs.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = true;
    let phase = 0;

    const draw = (p: number) => {
      // How far apart the rings are: 0 flat, 1 a full tunnel.
      const k = ease((p - 0.16) / 0.3) * (1 - ease((p - 0.62) / 0.24));
      const fold = ease((p - 0.62) / 0.24);
      const pitch = k * 0.62;
      const yaw = k * 0.5;
      const gap = k * 0.3;
      const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
      rings.forEach((tri, i) => {
        const path = paths[i];
        if (!path) return;
        const z0 = i * gap - 2.2 * gap;
        let d = "";
        tri.forEach(([x, y], j) => {
          // Turn about the vertical axis, tip back about the horizontal one, then project.
          const x1 = x * cy + z0 * sy;
          const z1 = -x * sy + z0 * cy;
          const y2 = y * cp - z1 * sp;
          const z2 = y * sp + z1 * cp;
          const s = 3.2 / (3.2 + z2);
          d += `${j ? "L" : "M"}${(x1 * s).toFixed(4)} ${(-y2 * s).toFixed(4)}`;
        });
        path.setAttribute("d", `${d}Z`);
        const behind = fold > 0.05 && i > 1;
        path.setAttribute("stroke", behind ? CHAR : INK);
        path.setAttribute("stroke-opacity", (behind ? 1 - fold * 0.78 : 1 - (k * i) / 40).toFixed(2));
      });
      const next = p < 0.3 ? 1 : p < 0.62 ? 2 : 3;
      if (next !== phase) {
        phase = next;
        scene.dataset.phase = String(next);
        if (figRef.current) figRef.current.textContent = `${labels.fig} ${next} / 3`;
      }
    };

    const update = () => {
      frame = 0;
      if (reduce.matches) return draw(1);
      const box = scene.getBoundingClientRect();
      const travel = box.height - window.innerHeight;
      draw(travel > 0 ? Math.min(1, Math.max(0, -box.top / travel)) : 1);
    };
    const onScroll = () => {
      if (visible && !frame) frame = window.requestAnimationFrame(update);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) onScroll();
    });
    io.observe(scene);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    reduce.addEventListener("change", update);
    update();
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      reduce.removeEventListener("change", update);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [rings, labels.fig]);

  const [a, b] = [rings[0], rings[1]];
  const A = a[0];
  const C = b[0];
  return (
    <section ref={sceneRef} className="scene" data-phase="0" aria-labelledby="hero-title">
      <div className="scene__stick">
        <div className="scene__copy">{copy}</div>
        <div className="stage" aria-hidden>
          <svg viewBox="-1.3 -1.25 2.6 2.5" fill="none" strokeLinejoin="round">
            {rings.map((tri, i) => (
              <path
                key={i}
                ref={(el) => {
                  pathRefs.current[i] = el;
                }}
                d={flatPath(tri)}
                stroke={INK}
                strokeWidth={(0.006 - i * 0.00018).toFixed(4)}
              />
            ))}
            <g className="ann">
              <path d={`M${A[0]} ${-A[1]}L${C[0]} ${-C[1]}`} stroke="#ff4a1c" strokeWidth="0.016" />
              <circle cx={C[0]} cy={-C[1]} r="0.028" fill="#ff4a1c" />
              <path d={`M${A[0] + 0.07} ${-A[1] - 0.02}L${C[0] + 0.07} ${-C[1] - 0.02}`} stroke="#ff4a1c" strokeWidth="0.005" />
              <g fontFamily="ui-monospace, Menlo, monospace" fontSize="0.055" fill={INK}>
                <text x={C[0] + 0.12} y={-C[1] - 0.12}>{labels.rule[0]}</text>
                <text x={C[0] + 0.12} y={-C[1] - 0.04}>{labels.rule[1]}</text>
                <text x="-1.1" y="1.12">{labels.count}</text>
              </g>
            </g>
          </svg>
        </div>
        <p className="scene__hint mono" aria-hidden>{labels.hint}</p>
        <p ref={figRef} className="scene__fig mono" aria-hidden>{labels.fig} 1 / 3</p>
      </div>
    </section>
  );
}
