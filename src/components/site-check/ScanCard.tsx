"use client";

import { useEffect, useRef } from "react";

type Props = {
  /** Google, AI search, mobile speed, then the caption ("Sample report"). */
  labels: readonly [string, string, string, string];
  /** Four steps while scanning, then the "done" line. */
  steps: readonly [string, string, string, string, string];
  /** Show this address in the readout, live, as it is typed into this field. */
  inputId?: string;
  /** A fixed address: the real check is running for it. Scans until unmounted. */
  domain?: string;
  dir?: "ltr" | "rtl";
};

/** Sample results the idle loop cycles through: score, then the three bars. */
const SAMPLES: [number, number, number, number][] = [
  [86, 88, 64, 92],
  [71, 80, 42, 77],
  [93, 95, 90, 88],
];

const SCAN = 3.6;
const SETTLE = 0.8;
const HOLD = 2.8;
const LOOP = SCAN + SETTLE + HOLD;
const RING = 2 * Math.PI * 40;

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/**
 * The site check's report card, scanning: corner brackets hold it, a line
 * sweeps down it, the steps tick by while the dial and bars hunt, then
 * settle on a score and hold. Idle, it loops on sample results; given a
 * `domain` (the real check running), it scans until it is replaced. Drawn
 * by writing to the DOM each frame, not through React state.
 */
export function ScanCard({ labels, steps, inputId, domain, dir = "ltr" }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const dial = el.querySelector<SVGCircleElement>("[data-dial]")!;
    const score = el.querySelector<HTMLElement>("[data-score]")!;
    const bars = [...el.querySelectorAll<HTMLElement>("[data-bar]")];
    const values = [...el.querySelectorAll<HTMLElement>("[data-value]")];
    const step = el.querySelector<HTMLElement>("[data-step]")!;
    const host = el.querySelector<HTMLElement>("[data-host]")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const live = Boolean(domain);

    const input = inputId ? (document.getElementById(inputId) as HTMLInputElement | null) : null;
    const showHost = () => {
      const raw = (domain ?? input?.value ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
      host.textContent = raw || "yourwebsite.com";
    };
    showHost();
    input?.addEventListener("input", showHost);

    const draw = (s: number, b: number[], stepText: string, phase: string) => {
      dial.style.strokeDashoffset = String(RING * (1 - s / 100));
      score.textContent = String(Math.round(s));
      b.forEach((v, i) => {
        bars[i].style.transform = `scaleX(${v / 100})`;
        values[i].textContent = String(Math.round(v));
      });
      if (step.textContent !== stepText) step.textContent = stepText;
      el.dataset.phase = phase;
    };

    if (reduce) {
      const [s, ...b] = SAMPLES[0];
      draw(live ? 0 : s, live ? [0, 0, 0] : b, live ? steps[0] : steps[4], live ? "scan" : "hold");
      return () => input?.removeEventListener("input", showHost);
    }

    let raf = 0;
    let visible = true;
    const start = performance.now();
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(el);

    function frame(now: number) {
      raf = 0;
      if (!visible) return;
      // The first frame's timestamp can be earlier than `start`.
      const elapsed = Math.max(0, now - start) / 1000;
      const t = live ? elapsed % SCAN : elapsed % LOOP;
      const sample = SAMPLES[Math.floor(elapsed / LOOP) % SAMPLES.length];
      const [target, ...barTargets] = sample;
      if (t < SCAN || live) {
        // Hunting: the dial and bars climb towards their values, with jitter.
        const k = live ? 0.35 + 0.25 * Math.sin(elapsed * 1.3) : ease(t / SCAN) * 0.9;
        const jitter = (i: number) => (Math.sin(elapsed * (7 + i * 3.1) + i) + Math.sin(elapsed * 13.7 + i * 2)) * 4;
        draw(
          Math.max(0, target * k + jitter(0)),
          barTargets.map((v, i) => Math.min(100, Math.max(0, v * k + jitter(i + 1) * 1.5))),
          steps[Math.min(3, Math.floor((t / SCAN) * 4))],
          "scan",
        );
      } else {
        const k = 0.9 + 0.1 * ease((t - SCAN) / SETTLE);
        draw(target * k, barTargets.map((v) => v * k), steps[4], t < SCAN + SETTLE ? "settle" : "hold");
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      input?.removeEventListener("input", showHost);
    };
  }, [domain, inputId, steps]);

  return (
    <div ref={root} className="scan" dir={dir} data-phase="scan" aria-hidden>
      <span className="scan__corner scan__corner--tl" />
      <span className="scan__corner scan__corner--tr" />
      <span className="scan__corner scan__corner--bl" />
      <span className="scan__corner scan__corner--br" />
      <span className="scan__sweep" />

      <p className="scan__readout">
        <span className="scan__dot" />
        <span data-host dir="ltr" className="scan__host" />
        <span className="scan__sep">✦</span>
        <span data-step className="scan__step" />
      </p>

      <div className="scan__body">
        <div className="scan__dial">
          <svg viewBox="0 0 100 100">
            <defs>
              <linearGradient id="scan-chrome" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="0.45" stopColor="#cfcfcb" />
                <stop offset="0.52" stopColor="#3a3a38" />
                <stop offset="0.66" stopColor="#8d8d8a" />
                <stop offset="1" stopColor="#f2f2f0" />
              </linearGradient>
            </defs>
            <circle cx="50" cy="50" r="40" className="scan__track" />
            {Array.from({ length: 40 }, (_, i) => (
              <line
                key={i}
                x1="50"
                y1="3"
                x2="50"
                y2={i % 5 ? "5.5" : "7"}
                className="scan__tick"
                transform={`rotate(${i * 9} 50 50)`}
              />
            ))}
            <circle
              data-dial
              cx="50"
              cy="50"
              r="40"
              className="scan__arc"
              stroke="url(#scan-chrome)"
              strokeDasharray={RING}
              strokeDashoffset={RING}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <strong data-score className="scan__score">0</strong>
        </div>
        <ul className="scan__bars">
          {labels.slice(0, 3).map((label) => (
            <li key={label}>
              <span className="scan__label">
                {label}
                <b data-value>0</b>
              </span>
              <span className="scan__bar">
                <i data-bar />
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="scan__caption">{domain ? "" : labels[3]}</p>
    </div>
  );
}
