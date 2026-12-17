import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageEyebrow } from "@/components/ui/PageEyebrow";
import { buildBreadcrumbSchema } from "@/lib/seo/json-ld";
import { absoluteUrl, createPageMetadata } from "@/lib/seo/metadata";
import { getSiteUrl } from "@/lib/seo/site";
import { CONTACT } from "@/lib/site/contact";
import { ArticleFigure } from "@/components/figures/ArticleFigure";
import { PlanCheck } from "@/components/stage/PlanCheck";
import { PLATFORM, PLATFORM_FIGURE, PLATFORM_PATH } from "@/lib/projects/platform";

export const dynamic = "force-static";

export const metadata: Metadata = createPageMetadata({
  title: PLATFORM.seoTitle,
  description: PLATFORM.description,
  path: PLATFORM_PATH,
  languages: {
    en: absoluteUrl(PLATFORM_PATH),
    ar: absoluteUrl("/ar/work/drawing-compliance-platform"),
    "x-default": absoluteUrl(PLATFORM_PATH),
  },
  keywords: [
    "AI regulation checking",
    "AI building code compliance",
    "AI drawing review",
    "on-premises AI",
    "AI planning permit review",
  ],
});

const BODY =
  "text-base leading-relaxed text-foreground/85 sm:text-lead sm:leading-[1.75]";

export default function PlatformCasePage() {
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": `${absoluteUrl(PLATFORM_PATH)}#webpage`,
            url: absoluteUrl(PLATFORM_PATH),
            name: PLATFORM.seoTitle,
            description: PLATFORM.description,
            isPartOf: { "@id": `${getSiteUrl()}/#website` },
            about: { "@id": `${getSiteUrl()}/#organization` },
          },
          buildBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: PLATFORM.title, path: PLATFORM_PATH },
          ]),
        ]}
      />
      <article className="about-page page-shell">
        <div className="page-grid-bg absolute inset-0" aria-hidden />
        <div className="relative mx-auto max-w-7xl">
          <div className="page-hero" data-force-dark data-dark-zone>
            <Link href="/work" data-interactive className="page-back">
              ← Work
            </Link>

            <header className="mt-8 sm:mt-10">
              <PageEyebrow>{PLATFORM.eyebrow}</PageEyebrow>
              <h1 className="alu-display page-title mt-4">{PLATFORM.title}</h1>
              <p className="alu-lede max-w-3xl">{PLATFORM.pitch}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/contact" data-interactive className="btn-primary w-full max-w-xs sm:w-auto">
                  Talk to us
                </Link>
                <a
                  href={CONTACT.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-interactive
                  className="btn-secondary w-full max-w-xs sm:w-auto"
                >
                  WhatsApp
                </a>
              </div>
            </header>
          </div>

          <PlanCheck caption="A drawing being checked: each part is measured, then marked with its dimension." />

          <dl className="mt-14 grid grid-cols-2 gap-3 sm:mt-20 sm:gap-5 lg:grid-cols-4" aria-label="Project at a glance">
            {PLATFORM.stats.map((stat) => (
              <div key={stat.label} className="alu-stat alu-stat--plain">
                <dd className="alu-stat__value">{stat.value}</dd>
                <dt className="alu-stat__label">{stat.label}</dt>
              </div>
            ))}
          </dl>

          <section className="mt-20 sm:mt-28" aria-labelledby="case-problem">
            <PageEyebrow>The problem</PageEyebrow>
            <h2 id="case-problem" className="alu-display page-h2 mt-3 max-w-3xl">
              {PLATFORM.problem.title}
            </h2>
            <div className={`mt-6 max-w-3xl space-y-4 ${BODY}`}>
              {PLATFORM.problem.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </section>

          <section className="mt-20 sm:mt-28" aria-labelledby="case-how">
            <PageEyebrow>How it works</PageEyebrow>
            <h2 id="case-how" className="alu-display page-h2 mt-3 max-w-3xl">
              From upload to a reviewed result
            </h2>
            <div className="mt-8">
              <ArticleFigure lang="en" data={PLATFORM_FIGURE} />
            </div>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {PLATFORM.steps.map((step, index) => (
                <li key={step.label} className="rule-item pb-2">
                  <span className="page-label">{String(index + 1).padStart(2, "0")}</span>
                  <h3 className="alu-display mt-3 text-heading">{step.label}</h3>
                  <p className="mt-3 text-body-sm leading-relaxed text-foreground/80">{step.detail}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="alu-glass page-panel mt-20 sm:mt-28" aria-labelledby="case-principle">
            <PageEyebrow>{PLATFORM.principle.eyebrow}</PageEyebrow>
            <h2 id="case-principle" className="alu-display mt-3 text-[clamp(2.25rem,4.4vw,3.75rem)]">
              {PLATFORM.principle.title}
            </h2>
            <p className={`mt-6 max-w-3xl ${BODY}`}>{PLATFORM.principle.body}</p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {PLATFORM.principle.states.map((state) => (
                <li key={state.name} className="border-t border-line-strong pt-4">
                  <p className="alu-display text-heading">{state.name}</p>
                  <p className="mt-2 text-sm leading-relaxed text-foreground/80">{state.detail}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-20 grid gap-5 sm:mt-28 lg:grid-cols-2" aria-label="What it does and does not do">
            <div className="rule-item pb-2">
              <h2 className="alu-display page-h2">What it does</h2>
              <ul className="mt-5 space-y-3">
                {PLATFORM.does.map((item) => (
                  <li key={item} className="flex gap-3 text-body-sm leading-relaxed text-foreground/85">
                    <span className="shrink-0 text-foreground/45" aria-hidden>–</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rule-item pb-2">
              <h2 className="alu-display page-h2">What it does not do</h2>
              <ul className="mt-5 space-y-3">
                {PLATFORM.doesNot.map((item) => (
                  <li key={item} className="flex gap-3 text-body-sm leading-relaxed text-foreground/85">
                    <span className="shrink-0 text-foreground/45" aria-hidden>×</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="mt-20 sm:mt-28" aria-labelledby="case-secure">
            <PageEyebrow>Trust</PageEyebrow>
            <h2 id="case-secure" className="alu-display page-h2 mt-3 max-w-3xl">
              {PLATFORM.secure.title}
            </h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 sm:gap-5">
              {PLATFORM.secure.items.map((item) => (
                <li key={item.title} className="rule-item pb-2">
                  <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-3 text-body-sm leading-relaxed text-foreground/80">{item.body}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-20 sm:mt-28" aria-labelledby="case-build">
            <PageEyebrow>Under the hood</PageEyebrow>
            <h2 id="case-build" className="alu-display page-h2 mt-3 max-w-3xl">
              {PLATFORM.build.title}
            </h2>
            <ul className="mt-6 max-w-3xl space-y-3">
              {PLATFORM.build.items.map((item) => (
                <li key={item} className={`flex gap-3 ${BODY}`}>
                  <span className="shrink-0 text-foreground/45" aria-hidden>–</span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-20 sm:mt-28" aria-labelledby="case-status">
            <PageEyebrow>Status</PageEyebrow>
            <h2 id="case-status" className="alu-display page-h2 mt-3 max-w-3xl">
              {PLATFORM.status.title}
            </h2>
            <p className={`mt-6 max-w-3xl ${BODY}`}>{PLATFORM.status.body}</p>
          </section>

          <section className="about-page__cta alu-glass mt-20 px-5 py-12 text-center sm:mt-28 sm:px-10 sm:py-16">
            <h2 className="alu-display mx-auto max-w-3xl text-[clamp(2.25rem,4.4vw,3.75rem)]">
              {PLATFORM.cta.title}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-foreground/80">{PLATFORM.cta.lead}</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/contact" data-interactive className="btn-primary w-full max-w-xs sm:w-auto">
                Start a project
              </Link>
              <a
                href={CONTACT.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                data-interactive
                className="btn-secondary w-full max-w-xs sm:w-auto"
              >
                Message us on WhatsApp
              </a>
            </div>
          </section>
        </div>
      </article>
    </>
  );
}
