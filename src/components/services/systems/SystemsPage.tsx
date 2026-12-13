import Link from "next/link";
import type { ReactNode } from "react";
import { AnswerNote } from "@/components/visitor/AnswerNote";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { CUSTOM_SCOPES_FR } from "@/lib/i18n/pricing-fr";
import { CUSTOM_SCOPES } from "@/lib/pricing/data";
import { CUSTOM_SCOPES_AR } from "@/lib/pricing/data-ar";
import { BOOK_MESSAGE, type ServiceCopy } from "@/lib/services/copy";
import { getRelatedNavServices } from "@/lib/services/nav";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import { SpanWorld } from "./SpanWorld";

const SLUG = "custom-system-architectures";

/** The System Design page's own words, beyond those every service page shares. `phases` are the three the plan's step names, in its order. */
const COPY = {
  en: {
    system: "SYS-06",
    span: "Span",
    load: "Load",
    sag: "Sag",
    bay: "Bay",
    parts: ["Summary", "Contents", "Method", "Cost", "Request"],
    seeAlso: "See also",
    step: "Step",
    phase: "Phase",
    phases: ["Stabilise", "Improve", "Scale"],
    found: "As found",
  },
  ar: {
    system: "SYS-06",
    span: "الجسر",
    load: "الحمولة",
    sag: "الهبوط",
    bay: "قسم",
    parts: ["الملخّص", "المحتويات", "الطريقة", "الكلفة", "الطلب"],
    seeAlso: "انظر أيضاً",
    step: "خطوة",
    phase: "مرحلة",
    phases: ["نثبّت", "نحسّن", "نوسّع"],
    found: "الوضع الحالي",
  },
  fr: {
    system: "SYS-06",
    span: "Travée",
    load: "Charge",
    sag: "Flèche",
    bay: "Section",
    parts: ["Résumé", "Contenu", "Méthode", "Coût", "Demande"],
    seeAlso: "Voir aussi",
    step: "Étape",
    phase: "Phase",
    phases: ["Stabiliser", "Améliorer", "Passer à l'échelle"],
    found: "État actuel",
  },
} as const;

const SCOPES = { en: CUSTOM_SCOPES, ar: CUSTOM_SCOPES_AR, fr: CUSTOM_SCOPES_FR } as const;

/** The step that is the plan: its three phases are each a station of their own. */
const PLAN = 2;

/**
 * System design, as a bridge that has to carry more. A truss bridge spans the
 * foot of the screen with loads rolling over it: braces missing, members weak,
 * sagging below the line its deck should lie on. Reading down the page does to
 * it what the service does to a business's systems: reviews it, tests it,
 * then stabilises, improves and scales it, until it lies level under three
 * times the load. Each part of the page has a small truss in its heading, a
 * bay longer than the part before.
 */
export function SystemsPage({ copy }: { copy: ServiceCopy }) {
  const { t, ui, locale, path } = copy;
  const words = COPY[locale];
  const rtl = copy.dir === "rtl";
  const back = rtl ? "→" : "←";
  const arrow = rtl ? "←" : "→";
  const scope = SCOPES[locale].find((item) => item.slug === SLUG)?.text;
  const related = getRelatedNavServices(SLUG);
  const others = [
    ...related.map((item) => ({ href: path(`/services/${item.slug}`), ...(copy.other(item.slug) ?? item) })),
    { href: path("/about"), ...ui.aboutLink },
  ];
  const number = (n: number) => String(n).padStart(2, "0");
  // The station each step is read at: the plan takes three, one for each of its phases.
  const stationOf = (step: number) => 3 + step + (step > PLAN ? words.phases.length - 1 : 0);
  // The bridge's states, for the strip over it: as found, then the steps, with the plan's phases in the plan's place.
  const states = [words.found, ...t.steps.flatMap((step, i) => (i === PLAN ? [...words.phases] : [step.label]))];

  /** One part of the page: its truss and name on a ruled line, then its title beside what it holds. `station` is where the scene is when it is read. */
  const part = (index: number, title: string, children: ReactNode, station?: number) => (
    <section className="spn-part" aria-labelledby={`spn-part-${index}`} data-spn-station={station}>
      <p className="spn-code spn-part__head">
        <svg className="spn-truss" viewBox={`0 0 ${words.parts.length * 12 + 2} 12`} aria-hidden>
          {words.parts.map((name, i) => (
            <path key={name} d={`M${i * 12 + 1} 11h12M${i * 12 + 1} 11l6-10l6 10${i ? `M${i * 12 - 5} 1h12` : ""}`} data-on={i < index || undefined} />
          ))}
        </svg>
        <span>
          {words.bay} {number(index + 1)}
        </span>
        <span>{words.parts[index - 1]}</span>
      </p>
      <h2 id={`spn-part-${index}`} className="alu-display spn-h2" data-reveal>
        {title}
      </h2>
      <div className="spn-part__body">{children}</div>
    </section>
  );

  return (
    <article lang={copy.htmlLang} dir={copy.dir} className={`spn-page${rtl ? " rtl-page" : ""}`}>
      <div className="spn-body">
        <div className="spn-text">
          <header className="spn-hero" data-spn-station="0">
            <Link href={path("/#solutions")} data-interactive className="page-back">
              {back} {ui.allServices}
            </Link>
            <p className="spn-code">
              {words.system} / {ui.eyebrow}
            </p>
            <h1 className="alu-display spn-hero__name">{t.label}</h1>
            <p className="spn-hero__tagline">{t.tagline}</p>
            <div className="spn-hero__side">
              <p className="spn-hero__lede">{t.description}</p>
              <AnswerNote slug={SLUG} locale={locale} />
              <div className="spn-actions">
                <Link href={path("/contact")} data-interactive className="btn-primary">
                  {ui.startProject}
                </Link>
                <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="btn-secondary">
                  {ui.whatsapp}
                </a>
              </div>
            </div>
          </header>

          {part(
            1,
            ui.inPlainWords,
            <>
              <p className="spn-lead">{t.overview}</p>
              <p className="spn-code spn-terms__title">{words.seeAlso}</p>
              <ul className="spn-terms">
                {t.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>,
            1,
          )}

          {part(
            2,
            ui.whatYouGet,
            <ol className="spn-list">
              {t.deliverables.map((item, i) => (
                <li key={item}>
                  <span className="spn-code">{number(i + 1)}</span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>,
            2,
          )}

          {part(
            3,
            ui.howItWorks,
            <ol className="spn-steps">
              {t.steps.map((step, i) => (
                <li key={step.label} data-spn-station={stationOf(i)}>
                  <div className="spn-step" data-spn-lit={`${stationOf(i)},${stationOf(i + 1)}`}>
                    <span className="spn-code">
                      {words.step} {i + 1}/{t.steps.length}
                    </span>
                    <h3 className="spn-steps__name">{step.label}</h3>
                    <p>{step.detail}</p>
                  </div>
                  {i === PLAN ? (
                    <ol className="spn-phasing">
                      {words.phases.map((phase, p) => (
                        <li key={phase} data-spn-station={p ? stationOf(i) + p : undefined} data-spn-lit={`${stationOf(i) + p},${stationOf(i) + p + 1}`}>
                          <span className="spn-code">
                            {words.phase} {p + 1}/{words.phases.length}
                          </span>
                          <span className="spn-phasing__name">{phase}</span>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </li>
              ))}
            </ol>,
          )}

          {part(
            4,
            ui.pricingTitle,
            <>
              <p className="spn-lead">{scope ?? ui.scopedTitle}</p>
              <Link href={path("/pricing")} data-interactive className="spn-link">
                {ui.seePricing} {arrow}
              </Link>
            </>,
            stationOf(t.steps.length),
          )}

          {part(
            5,
            ui.readyTitle,
            <>
              <p className="spn-lead">{ui.readyLead}</p>
              <dl className="spn-facts">
                {ui.facts.map((fact) => (
                  <div key={fact.label}>
                    <dt className="spn-code">{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="spn-actions">
                <Link href={path("/contact")} data-interactive className="btn-primary">
                  {ui.getQuote}
                </Link>
                <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="btn-secondary">
                  {ui.whatsapp}
                </a>
                <a
                  href={bookCallHref(BOOK_MESSAGE[locale])}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-interactive
                  data-conversion={CONVERSION_EVENTS.BOOK_CALL_CLICK}
                  data-conversion-location="service_cta"
                  className="btn-secondary"
                >
                  {ui.bookCall}
                </a>
              </div>
            </>,
            stationOf(t.steps.length) + 1,
          )}
        </div>

        <SpanWorld rtl={rtl} labels={{ system: words.system, name: words.span, load: words.load, sag: words.sag, phases: states }} />
      </div>

      <nav className="spn-register" aria-labelledby="spn-register">
        <h2 id="spn-register" className="spn-code">
          {words.seeAlso}
        </h2>
        <ol>
          {others.map((item) => (
            <li key={item.href}>
              <Link href={item.href} data-interactive className="spn-register__link">
                <span className="spn-register__name">{item.label}</span>
                <span className="spn-register__tagline">{item.tagline}</span>
                <span aria-hidden className="spn-register__arrow">
                  {arrow}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </nav>
    </article>
  );
}
