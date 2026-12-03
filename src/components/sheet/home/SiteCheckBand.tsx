"use client";

import { useState, type FormEvent } from "react";
import { LocalLink } from "@/components/ui/LocalLink";
import { CONVERSION_EVENTS, trackConversion } from "@/lib/analytics/events";
import type { CheckResult, SiteCheckReport } from "@/lib/sitecheck/types";

/** Where each check lands on the sketch of a page. */
const ZONES = [
  { id: "ai", ids: ["ai-bots", "llms", "schema", "faq"], note: [322, 22], mark: "M290 18 l12 10 M302 18 l-12 10", line: "M304 22 C 316 22, 318 20, 318 20", ring: null },
  { id: "head", ids: ["title", "description", "h1", "indexable", "canonical"], note: [322, 80], mark: null, line: "M236 60 C 280 70, 300 76, 318 78", ring: "M12 60 a112 16 -2 1 0 224 0 a112 16 -2 1 0 -224 0" },
  { id: "body", ids: ["mobile", "content", "headings", "alt", "lang", "arabic"], note: [322, 150], mark: null, line: "M306 150 C 330 160, 340 168, 318 168", ring: "M14 146 a146 56 1.5 1 0 292 0 a146 56 1.5 1 0 -292 0" },
  { id: "foot", ids: ["contact", "https", "social", "sitemap"], note: [322, 258], mark: "M60 278 l18 -14 M60 264 l18 14", line: "M84 272 C 140 296, 280 296, 318 262", ring: null },
] as const;

const RANK = { fail: 0, warn: 1, pass: 2 } as const;

/** Splits a short label into lines of about 17 characters. */
function wrap(text: string, width = 17): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && (line + " " + word).length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function worst(checks: CheckResult[], ids: readonly string[]): CheckResult | null {
  const mine = checks.filter((c) => ids.includes(c.id)).sort((a, b) => RANK[a.status] - RANK[b.status]);
  return mine[0] ?? null;
}

export function SiteCheckBand() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<SiteCheckReport | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const target = url.trim();
    if (!target || busy) return;
    setBusy(true);
    setError(null);
    setReport(null);
    trackConversion(CONVERSION_EVENTS.SITE_CHECK_RUN, { location: "home_check" });
    try {
      const res = await fetch("/api/site-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong. Please try again.");
      else setReport(data as SiteCheckReport);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const fixes = report
    ? report.checks
        .filter((c) => c.status !== "pass" && c.fix)
        .sort((a, b) => RANK[a.status] - RANK[b.status])
        .slice(0, 4)
    : [];
  const host = report ? new URL(report.finalUrl).host : "";

  return (
    <div className="check" id="check">
      <p className="mono">Free · 20 seconds</p>
      <h2>
        Built yours with AI? <span>See what it&apos;s missing.</span>
      </h2>
      <form onSubmit={onSubmit}>
        <label htmlFor="check-url" className="sr-only">
          Your website address
        </label>
        <input
          id="check-url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="yourbusiness.com"
          inputMode="url"
          autoComplete="url"
          maxLength={300}
        />
        <button type="submit" disabled={busy}>
          {busy ? "Checking…" : "Check it →"}
        </button>
      </form>
      {error ? (
        <p className="err" role="alert">
          {error}
        </p>
      ) : null}

      {report ? (
        <div className="report" aria-live="polite">
          <div className="rep-draw">
            <p className="mono dim" dir="ltr">
              {host} — marked up
            </p>
            <svg viewBox="0 0 420 300" fontSize="10" role="img" aria-label={`A sketch of ${host}, marked where it needs work`}>
              <g stroke="#111214" fill="none">
                <rect x="10" y="10" width="300" height="280" fill="#fff" />
                <rect x="10" y="10" width="300" height="24" />
                <rect x="24" y="52" width="200" height="16" fill="#d9d6ce" stroke="none" />
                <rect x="24" y="76" width="150" height="9" fill="#e6e3db" stroke="none" />
                <rect x="24" y="100" width="272" height="90" fill="#ebe8e1" stroke="none" />
                <rect x="24" y="204" width="84" height="60" />
                <rect x="118" y="204" width="84" height="60" />
                <rect x="212" y="204" width="84" height="60" />
              </g>
              {ZONES.map((zone) => {
                const c = worst(report.checks, zone.ids);
                if (!c) return null;
                const ok = c.status === "pass";
                const color = ok ? "#111214" : "#ff4a1c";
                const lines = wrap(`${ok ? "✓" : "✕"} ${ok ? `${c.label}: fine` : c.label}`);
                return (
                  <g key={zone.id}>
                    {!ok ? (
                      <g stroke={color} strokeWidth="2" fill="none" strokeLinecap="round">
                        {zone.ring ? <path className="pen" pathLength={1} d={zone.ring} /> : null}
                        {zone.mark ? <path className="pen" pathLength={1} d={zone.mark} /> : null}
                        <path className="pen" pathLength={1} d={zone.line} />
                      </g>
                    ) : null}
                    <g className="pen-notes" fill={color} fontWeight="700">
                      {lines.map((line, i) => (
                        <text key={i} x={zone.note[0]} y={zone.note[1] + i * 12}>
                          {line}
                        </text>
                      ))}
                    </g>
                  </g>
                );
              })}
            </svg>
            <ul className="notes">
              {ZONES.map((zone) => {
                const c = worst(report.checks, zone.ids);
                return c && c.status !== "pass" ? <li key={zone.id}>✕ {c.label}</li> : null;
              })}
            </ul>
          </div>
          <div className="rep-side">
            <p className="mono">Score</p>
            <p className={`score${report.score < 70 ? " bad" : ""}`}>
              {report.score}
              <small> / 100</small>
            </p>
            <div className="scores">
              <div>
                <span className="mono dim">Google</span>
                <strong className={report.groups.search < 60 ? "bad" : undefined}>{report.groups.search}</strong>
              </div>
              <div>
                <span className="mono dim">AI search</span>
                <strong className={report.groups.ai < 60 ? "bad" : undefined}>{report.groups.ai}</strong>
              </div>
              <div>
                <span className="mono dim">Trust</span>
                <strong className={report.groups.trust < 60 ? "bad" : undefined}>{report.groups.trust}</strong>
              </div>
            </div>
            {fixes.length ? (
              <>
                <p className="mono" style={{ marginBottom: 10 }}>
                  Fix first, in plain words
                </p>
                <ol className="fixes">
                  {fixes.map((c, i) => (
                    <li key={c.id}>
                      <span>{i + 1}</span>
                      <span>
                        <b>{c.label}</b>
                        {c.fix}
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p>Nothing basic is missing. The full report shows what would put it ahead.</p>
            )}
            <LocalLink href={`/site-check?url=${encodeURIComponent(report.url)}`} className="fulllink">
              Full report, with phone speed <span aria-hidden>→</span>
            </LocalLink>
          </div>
        </div>
      ) : null}
    </div>
  );
}
