"use client";

import { useEffect, useRef, useState } from "react";
import { LocalLink } from "@/components/ui/LocalLink";

type Result = "pass" | "fail" | "cv";

/**
 * A sample drawing and simplified rules: enough to show the mechanism, not
 * the regulation. Labelled as such on the page. The four result names are
 * the real platform's (src/lib/projects/eacml.ts).
 */
const RULES: { rule: string; measured: string; result: Result; at: [number, number]; ai?: string }[] = [
  { rule: "Front setback, at least 4.0 m", measured: "4.6 m measured", result: "pass", at: [268, 297] },
  {
    rule: "Side setback, at least 3.0 m",
    measured: "2.7 m measured",
    result: "fail",
    at: [406, 226],
    ai: "The east wall sits 0.3 m inside the side setback. The options are to move the wall or to apply for an exception.",
  },
  { rule: "Parking stall, at least 2.5 × 5.0 m", measured: "2.5 × 5.0 m measured", result: "pass", at: [52, 55] },
  {
    rule: "Parking spaces, 1 per 80 m² of floor",
    measured: "10 drawn, 12 needed",
    result: "fail",
    at: [335, 56],
    ai: "Two spaces short: 960 m² of floor needs 12. A row on the west side would fit them.",
  },
  { rule: "Stair width, at least 1.2 m", measured: "1.25 m measured", result: "pass", at: [320, 190] },
  {
    rule: "Corridor width, at least 1.5 m",
    measured: "not dimensioned on this sheet",
    result: "cv",
    at: [185, 208],
    ai: "The corridor has no dimension on this sheet, so it is not guessed. A person decides.",
  },
];

const NAME: Record<Result, string> = { pass: "PASS", fail: "FAIL", cv: "CANNOT VERIFY" };
const SIG = "#ff4a1c";

export function EacmlCheck() {
  // The server sends the finished check, so it reads without JavaScript.
  const [shown, setShown] = useState(RULES.length);
  const timer = useRef<number | undefined>(undefined);
  const gridRef = useRef<HTMLDivElement>(null);

  const run = () => {
    window.clearInterval(timer.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(RULES.length);
      return;
    }
    let n = 0;
    setShown(0);
    timer.current = window.setInterval(() => {
      n += 1;
      setShown(n);
      if (n >= RULES.length) window.clearInterval(timer.current);
    }, 750);
  };

  useEffect(() => {
    const el = gridRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Clear the sheet while it is still off screen, then run it when it arrives.
    const reset = window.setTimeout(() => setShown(0), 0);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          run();
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      window.clearTimeout(reset);
      io.disconnect();
      window.clearInterval(timer.current);
    };
  }, []);

  const done = RULES.slice(0, shown);
  const count = (r: Result) => done.filter((x) => x.result === r).length;
  const on = (k: number) => (k < shown ? " on" : "");

  return (
    <section className="band ea" id="eacml" aria-labelledby="ea-title">
      <p className="tag mono">
        <span>Engineering decides</span>
      </p>
      <p className="mono dim" style={{ marginTop: 34 }}>
        EACML Copilot · in development
      </p>
      <h2 id="ea-title" className="h" style={{ marginTop: 12 }}>
        A review that takes months by hand. <em>Built to check in minutes. The AI never decides.</em>
      </h2>
      <div className="eagrid" ref={gridRef}>
        <div className="plan">
          <svg viewBox="0 0 460 360" fontSize="10" role="img" aria-label="Sample site plan: a building, its setbacks, parking, a stair and a corridor, marked with the result of each rule">
            <rect x="20" y="20" width="400" height="300" fill="none" stroke="#111214" strokeWidth="1.5" strokeDasharray="10 4 2 4" />
            <text x="24" y="14" fill="#6b6a66">SITE BOUNDARY · 40 × 30 m</text>
            <text x="170" y="344" fill="#6b6a66">STREET (FRONT)</text>
            <g stroke="#111214" fill="none">
              {Array.from({ length: 10 }, (_, k) => (
                <rect key={k} x={40 + k * 25} y="30" width="25" height="50" />
              ))}
            </g>
            <text x="40" y="96" fill="#6b6a66">PARKING · 10 SPACES DRAWN</text>
            <rect x="70" y="140" width="323" height="134" fill="#ebe8e1" stroke="#111214" strokeWidth="2" />
            <text x="80" y="156" fill="#2e3034">BUILDING · 3 FLOORS · 960 m²</text>
            <rect x="300" y="160" width="40" height="60" fill="#fff" stroke="#111214" />
            <path d="M300 170h40M300 180h40M300 190h40M300 200h40M300 210h40" stroke="#111214" />
            <rect x="80" y="200" width="210" height="16" fill="none" stroke="#2e3034" strokeDasharray="4 3" />
            <text x="84" y="236" fill="#6b6a66">CORRIDOR</text>
            <g className={`mark${on(0)}`} stroke={SIG} fill={SIG}>
              <path d="M230 276V318M224 276h12M224 318h12" fill="none" />
              <text x="238" y="302" stroke="none">4.6</text>
            </g>
            <g className={`mark${on(1)}`} stroke={SIG} fill={SIG}>
              <path d="M395 250H418M395 244v12M418 244v12" fill="none" />
              <text x="398" y="272" stroke="none">2.7</text>
            </g>
            <g className={`mark${on(2)}`} stroke={SIG} fill={SIG}>
              <path d="M40 86H65" fill="none" />
              <text x="66" y="120" stroke="none" fontSize="9">2.5 × 5.0</text>
            </g>
            <g className={`mark${on(3)}`} fill={SIG}>
              <text x="268" y="60">10 / 12</text>
            </g>
            <g className={`mark${on(4)}`} stroke={SIG} fill={SIG}>
              <path d="M300 228H340M300 223v10M340 223v10" fill="none" />
              <text x="304" y="244" stroke="none">1.25</text>
            </g>
            {RULES.map((r, k) => {
              const c = r.result === "fail" ? SIG : r.result === "cv" ? "#2e3034" : "#111214";
              return (
                <g key={k} className={`stamp${on(k)}`}>
                  <circle cx={r.at[0]} cy={r.at[1]} r="11" fill={r.result === "fail" ? c : "#fff"} stroke={c} strokeWidth="2" strokeDasharray={r.result === "cv" ? "3 2" : undefined} />
                  <text x={r.at[0]} y={r.at[1] + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill={r.result === "fail" ? "#fff" : c}>
                    {r.result === "fail" ? "✕" : r.result === "cv" ? "?" : "✓"}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <div>
          <ol className="log">
            {RULES.map((r, k) => (
              <li key={r.rule} className={`row${on(k)}`}>
                <span className="n">R-{String(k + 1).padStart(2, "0")}</span>
                <span>
                  {r.rule}
                  <span className="m">{r.measured}</span>
                </span>
                <span className={`res res--${r.result}`}>{NAME[r.result]}</span>
                {r.ai ? (
                  <p className="ai-line">
                    <i>AI</i>
                    {r.ai}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
          <p className="tally mono" aria-live="polite">
            <span>
              {shown} / {RULES.length} rules
            </span>
            <span>{count("pass")} pass</span>
            <span className="f">{count("fail")} fail</span>
            <span>{count("cv")} to a person</span>
          </p>
          <p className="legend">
            Every pass and fail comes from the rules engine, measured from the drawing. The lines marked <b>AI</b> are the only words the AI
            writes.
          </p>
          <button type="button" className="replay" onClick={run}>
            Run the check again
          </button>
          <p className="mono dim" style={{ marginTop: 14 }}>
            Sample drawing and simplified rules. The real platform checks 92 rules across 30 to 50 sheets.
          </p>
          <LocalLink href="/work/eacml-copilot" className="more">
            How EACML Copilot works <span aria-hidden>→</span>
          </LocalLink>
        </div>
      </div>
    </section>
  );
}
