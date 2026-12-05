"use client";

import Link from "next/link";
import { ScanCard } from "@/components/site-check/ScanCard";
import { SiteScan } from "@/components/stage/SiteScan";
import { ASK_UI } from "@/lib/visitor/ui";
import { useState, type FormEvent, useEffect } from "react";
import { CONVERSION_EVENTS, trackConversion } from "@/lib/analytics/events";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import type {
  CheckGroup,
  CheckResult,
  SiteCheckReport,
  SpeedReport,
} from "@/lib/sitecheck/types";

const GROUP_LABEL: Record<CheckGroup, string> = {
  search: "Google search basics",
  ai: "AI search readiness",
  trust: "Trust and technical",
};

const STATUS_LABEL = { pass: "Good, can be better", warn: "Needs work", fail: "Fix now" } as const;
// Severity by brightness, not colour: what needs fixing reads brightest.
const STATUS_CLASS = {
  pass: "check-status",
  warn: "check-status check-status--warn",
  fail: "check-status check-status--fail",
} as const;

function verdict(score: number): string {
  if (score >= 80) return "A solid base, but competitors who fix the items below will outrank you.";
  if (score >= 55) return "Customers and AI assistants are still missing you. Each item below is lost enquiries.";
  if (score >= 30) return "Your site is hard to find. The fixes below are the fastest wins.";
  return "Search engines and AI assistants can barely see this site. Good news: it is fixable.";
}

// A healthier score fills brighter.
function scoreTone(score: number): string {
  if (score >= 75) return "#ebebeb";
  if (score >= 45) return "#a9a9a5";
  return "#6f6f6b";
}

function ScoreRing({ value }: { value: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 120 120"
      className="h-36 w-36 shrink-0 sm:h-44 sm:w-44"
      role="img"
      aria-label={`Visibility score ${value} out of 100`}
    >
      <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="3" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke={scoreTone(value)}
        strokeWidth="3"
        strokeLinecap="butt"
        strokeDasharray={`${(value / 100) * c} ${c}`}
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="64" textAnchor="middle" className="alu-display" fontSize="38" fill="currentColor">
        {value}
      </text>
      <text x="60" y="84" textAnchor="middle" fontSize="9" letterSpacing="2" fill="currentColor" fillOpacity="0.6">
        OUT OF 100
      </text>
    </svg>
  );
}

function ScoreBlock({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="alu-glass page-panel">
      <p className="page-label">{label}</p>
      <p className="price-col__price mt-2">
        {value === null ? "-" : value}
        <span className="price-col__period">/100</span>
      </p>
      {value !== null ? (
        <div className="mt-3 h-px w-full bg-foreground/15" aria-hidden>
          <div className="h-full" style={{ width: `${value}%`, background: scoreTone(value) }} />
        </div>
      ) : null}
    </div>
  );
}

export function SiteCheckTool() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<SiteCheckReport | null>(null);
  const [speed, setSpeed] = useState<SpeedReport | "loading" | null>(null);

  async function run(target: string) {
    if (busy) return;
    setBusy(true);
    trackConversion(CONVERSION_EVENTS.SITE_CHECK_RUN, { location: "site_check" });
    setError(null);
    setReport(null);
    setSpeed("loading");
    const body = JSON.stringify({ url: target });
    const headers = { "Content-Type": "application/json" };

    fetch("/api/site-check/speed", { method: "POST", headers, body })
      .then((r) => r.json())
      .then((data: Partial<SpeedReport> & { error?: string }) =>
        setSpeed({
          score: data.score ?? null,
          lcp: data.lcp ?? null,
          cls: data.cls ?? null,
          tbt: data.tbt ?? null,
          error: data.error,
        }),
      )
      .catch(() =>
        setSpeed({ score: null, lcp: null, cls: null, tbt: null, error: "Speed test unavailable." }),
      );

    try {
      const res = await fetch("/api/site-check", { method: "POST", headers, body });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        setSpeed(null);
      } else {
        setReport(data as SiteCheckReport);
      }
    } catch {
      setError("Something went wrong. Please try again.");
      setSpeed(null);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void run(url);
  }

  // The home page band sends the address here as ?url=, and the check starts.
  // The timer's cleanup is the guard: a mount that is undone (React's
  // development double-run) cancels its start, so the check runs once.
  useEffect(() => {
    const sent = new URLSearchParams(window.location.search).get("url")?.trim();
    if (!sent) return;
    const target = sent.slice(0, 300);
    const id = window.setTimeout(() => {
      setUrl(target);
      void run(target);
    }, 0);
    return () => window.clearTimeout(id);
    // Runs once, for the address the page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const failing = report?.checks.filter((c) => c.status !== "pass") ?? [];
  const improvable = report ? report.checks.filter((c) => c.status === "pass" && c.next).length : 0;
  const whatsapp = report
    ? `${CONTACT.whatsapp}?text=${encodeURIComponent(
        `Hi QUANTEX, I ran the free site check on ${report.finalUrl} (score ${report.score}/100). Can you help me fix it?`,
      )}`
    : CONTACT.whatsapp;

  return (
    <div>
      <form onSubmit={onSubmit} className="alu-glass page-panel sm:p-8" noValidate>
        <label htmlFor="site-url" className="page-label">
          Your website address
        </label>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            id="site-url"
            type="text"
            inputMode="url"
            autoComplete="url"
            placeholder="yourbusiness.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            maxLength={300}
            className="block w-full rounded-xl border border-line-strong bg-surface-elevated/70 px-3.5 py-3 text-base text-foreground outline-none transition placeholder:text-foreground/55 focus:border-foreground"
          />
          <button type="submit" disabled={busy} data-interactive className="btn-primary sm:w-auto sm:shrink-0">
            {busy ? "Checking…" : "Check my site"}
          </button>
        </div>
        <p className="mt-3 text-sm text-foreground/70">
          Free, takes about 20 seconds. We read your home page the way Google and AI assistants do.
        </p>
        {error ? (
          <p role="alert" className="mt-4 text-sm text-red-600">
            {error}
          </p>
        ) : null}
      </form>

      <div aria-live="polite">
        {busy || report ? (
          <div className="mt-8">
            {busy && !report ? <p className="sr-only">Reading your site…</p> : null}
            <SiteScan
              scanning={busy && !report}
              results={report ? report.checks.map((c) => c.status) : null}
              caption={report ? "One tile per check. Cracked tiles need fixing." : undefined}
              poster={
                busy && !report ? (
                  <ScanCard labels={ASK_UI.en.checkSample} steps={ASK_UI.en.checkSteps} domain={url} />
                ) : undefined
              }
            />
          </div>
        ) : null}

        {report ? (
          <div className="mt-10">
            <p className="page-label">Report for {report.finalUrl}</p>
            <div className="mt-4 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-8">
              <ScoreRing value={report.score} />
              <div>
                <h2 className="alu-display page-h2">Visibility score</h2>
                <p className="mt-2 max-w-xl text-base text-foreground/85">{verdict(report.score)}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <ScoreBlock label={GROUP_LABEL.search} value={report.groups.search} />
              <ScoreBlock label={GROUP_LABEL.ai} value={report.groups.ai} />
              <ScoreBlock label={GROUP_LABEL.trust} value={report.groups.trust} />
              <div className="alu-glass page-panel">
                <p className="page-label">Mobile speed</p>
                {speed === "loading" || speed === null ? (
                  <p className="mt-3 text-sm text-foreground/70">Testing speed, up to 30 seconds…</p>
                ) : speed.score === null ? (
                  <p className="mt-3 text-sm text-foreground/70">{speed.error ?? "Unavailable."}</p>
                ) : (
                  <>
                    <p className="price-col__price mt-2">
                      {speed.score}
                      <span className="price-col__period">/100</span>
                    </p>
                    <p className="mt-2 text-xs text-foreground/70">
                      Load {speed.lcp ?? "n/a"} · Blocking {speed.tbt ?? "n/a"} · Shift {speed.cls ?? "n/a"}
                    </p>
                  </>
                )}
              </div>
            </div>

            {(["search", "ai", "trust"] as CheckGroup[]).map((group) => (
              <section key={group} className="mt-10">
                <h3 className="alu-display text-heading">{GROUP_LABEL[group]}</h3>
                <ul className="mt-4 grid gap-3">
                  {report.checks
                    .filter((c: CheckResult) => c.group === group)
                    .map((c) => (
                      <li key={c.id} className="rule-item pb-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="check-name">{c.label}</p>
                          <p className={STATUS_CLASS[c.status]}>
                            {STATUS_LABEL[c.status]}
                          </p>
                        </div>
                        <p className="mt-1 text-sm text-foreground/80">{c.detail}</p>
                        {c.fix ? (
                          <p className="mt-2 text-sm text-foreground/90">
                            <span className="check-lead">How to fix · </span>
                            {c.fix}
                          </p>
                        ) : c.next ? (
                          <p className="mt-2 text-sm text-foreground/90">
                            <span className="check-lead">Next level · </span>
                            {c.next}
                          </p>
                        ) : null}
                      </li>
                    ))}
                </ul>
              </section>
            ))}

            <div className="alu-glass mt-12 px-5 py-10 text-center sm:px-10 sm:py-14">
              <h3 className="alu-display mx-auto max-w-3xl text-[clamp(2.25rem,4.4vw,3.75rem)]">
                {failing.length > 0
                  ? `${failing.length} thing${failing.length === 1 ? "" : "s"} to fix, ${improvable} more to improve. Want us to do it?`
                  : `${improvable} ways to pull ahead of competitors. Want us to do it?`}
              </h3>
              <p className="mx-auto mt-4 max-w-lg text-base text-foreground/80">
                We build and fix sites to rank on Google and get recommended by AI assistants.
                Send us this report and we reply within 24 hours with a plan and a price.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" data-interactive data-conversion={CONVERSION_EVENTS.SITE_CHECK_REPORT_SENT} data-conversion-location="site_check_report" className="btn-primary w-full max-w-xs sm:w-auto">
                  Send this report on WhatsApp
                </a>
                <a
                  href={bookCallHref(`Hi QUANTEX, I ran the free site check on ${report.finalUrl} and would like to book a 15-minute call.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-interactive
                  data-conversion={CONVERSION_EVENTS.BOOK_CALL_CLICK}
                  data-conversion-location="site_check_report"
                  className="btn-secondary w-full max-w-xs sm:w-auto"
                >
                  Book a 15-minute call
                </a>
                <Link href="/pricing" data-interactive className="btn-secondary w-full max-w-xs sm:w-auto">
                  See pricing
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
