import Link from "next/link";
import type { ReactNode } from "react";
import { AnswerNote } from "@/components/visitor/AnswerNote";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { CUSTOM_SCOPES_FR } from "@/lib/i18n/pricing-fr";
import { CUSTOM_SCOPES } from "@/lib/pricing/data";
import { CUSTOM_SCOPES_AR } from "@/lib/pricing/data-ar";
import { BOOK_MESSAGE, type ServiceCopy } from "@/lib/services/copy";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import { ServiceGuides } from "../ServiceGuides";
import { GimbalWorld } from "./GimbalWorld";

const SLUG = "custom-system-architectures";
/** Which of the service's steps is the plan: its three phases are set out under it. */
const PLAN = 2;

/** The System Design page's own words, beyond those every service page shares. */
const COPY = {
  en: {
    system: "SYS-06",
    gimbal: { ball: "Your business", joint: "What changes", first: "Stabilise", second: "Improve", dish: "Scale", trial: "Trial" },
    parts: ["Summary", "Contents", "Method", "Rates", "Request"],
    seeAlso: "See also",
    step: "Step",
    phase: "Phase",
  },
  ar: {
    system: "SYS-06",
    gimbal: { ball: "عملك", joint: "ما يتغيّر", first: "نثبّت", second: "نحسّن", dish: "نوسّع", trial: "تجربة" },
    parts: ["الملخّص", "المحتويات", "الطريقة", "الأسعار", "الطلب"],
    seeAlso: "انظر أيضاً",
    step: "خطوة",
    phase: "مرحلة",
  },
  fr: {
    system: "SYS-06",
    gimbal: { ball: "Votre activité", joint: "Ce qui change", first: "Stabiliser", second: "Améliorer", dish: "Grandir", trial: "Essai" },
    parts: ["Résumé", "Contenu", "Méthode", "Tarifs", "Demande"],
    seeAlso: "Voir aussi",
    step: "Étape",
    phase: "Phase",
  },
} as const;

const SCOPES = { en: CUSTOM_SCOPES, ar: CUSTOM_SCOPES_AR, fr: CUSTOM_SCOPES_FR } as const;

/**
 * System design, as keeping a business level. A chrome gimbal stands beside
 * the page (along the foot of a narrow screen): a ball in a dish, the dish in
 * two rings, the rings in a yoke that leans. At first the rings are locked,
 * so the dish leans with the yoke and the ball lies against its rim. The
 * page's four steps name the parts, hang a trial weight on it, free the two
 * rings and load the dish (the plan's three phases, set out under that step),
 * and hang the weight on it again. The page ends on its close, where the calls
 * to action are and the yoke moves with the pointer while the dish stays level.
 */
export function SystemPage({ copy }: { copy: ServiceCopy }) {
  const { t, ui, locale, path } = copy;
  const words = COPY[locale];
  const rtl = copy.dir === "rtl";
  const back = rtl ? "→" : "←";
  const arrow = rtl ? "←" : "→";
  const scope = SCOPES[locale].find((item) => item.slug === SLUG);
  const number = (n: number) => String(n).padStart(2, "0");
  const phases = [
    ["first", words.gimbal.first],
    ["second", words.gimbal.second],
    ["dish", words.gimbal.dish],
  ] as const;

  /** One part of the page: its number and name on a ruled line, then its title and what it holds. `station` is where the gimbal is when it is read. */
  const part = (index: number, title: string, children: ReactNode, station?: number) => (
    <section className="gim-part" aria-labelledby={`gim-part-${index}`} data-gim-station={station}>
      <p className="gim-code gim-part__head">
        <span>{number(index + 1)}</span>
        <span>{words.parts[index - 1]}</span>
      </p>
      <h2 id={`gim-part-${index}`} className="alu-display gim-h2" data-reveal>
        {title}
      </h2>
      {children}
    </section>
  );

  return (
    <article lang={copy.htmlLang} dir={copy.dir} className={`gim-page${rtl ? " rtl-page" : ""}`}>
      <div className="gim-body">
        <div className="gim-text">
          <header className="gim-hero" data-gim-station="0">
            <Link href={path("/#solutions")} data-interactive className="page-back">
              {back} {ui.allServices}
            </Link>
            <p className="gim-code">
              {words.system} / {ui.eyebrow}
            </p>
            <h1 className="alu-display gim-hero__name">{t.label}</h1>
            <p className="gim-hero__tagline">{t.tagline}</p>
            <p className="gim-hero__lede">{t.description}</p>
            <AnswerNote slug={SLUG} locale={locale} />
            <div className="gim-actions">
              <Link href={path("/contact")} data-interactive className="btn-primary">
                {ui.startProject}
              </Link>
              <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="btn-secondary">
                {ui.whatsapp}
              </a>
            </div>
          </header>

          {part(
            1,
            ui.inPlainWords,
            <>
              <p className="gim-lead">{t.overview}</p>
              <p className="gim-code gim-terms__title">{words.seeAlso}</p>
              <ul className="gim-terms">
                {t.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <ServiceGuides slug={SLUG} locale={locale} />
            </>,
            1,
          )}

          {part(
            2,
            ui.whatYouGet,
            <ol className="gim-list">
              {t.deliverables.map((item, i) => (
                <li key={item}>
                  <span className="gim-code">{number(i + 1)}</span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>,
            2,
          )}

          {part(
            3,
            ui.howItWorks,
            <ol className="gim-steps">
              {t.steps.map((step, i) => (
                <li key={step.label} data-gim-step data-gim-station={3 + i}>
                  <span className="gim-code">
                    {words.step} {i + 1}/{t.steps.length}
                  </span>
                  <h3 className="gim-steps__name">{step.label}</h3>
                  <p>{step.detail}</p>
                  {i === PLAN ? (
                    <ol className="gim-code gim-phases" aria-label={words.phase}>
                      {phases.map(([name, label], n) => (
                        <li key={name} data-gim-phase={name}>
                          <span>
                            {words.phase} {n + 1}
                          </span>
                          <b>{label}</b>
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
            ui.scopedTitle,
            <>
              {scope ? <p className="gim-lead">{scope.text}</p> : null}
              <Link href={path("/pricing")} data-interactive className="gim-link">
                {ui.seePricing} {arrow}
              </Link>
            </>,
            7,
          )}

          {part(
            5,
            ui.readyTitle,
            <>
              <p className="gim-lead">{ui.readyLead}</p>
              <dl className="gim-facts">
                {ui.facts.map((fact) => (
                  <div key={fact.label}>
                    <dt className="gim-code">{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="gim-actions">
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
            8,
          )}
        </div>

        <GimbalWorld rtl={rtl} labels={words.gimbal} />
      </div>
    </article>
  );
}
