import Link from "next/link";
import type { ReactNode } from "react";
import { AnswerNote } from "@/components/visitor/AnswerNote";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { PRICE_GROUPS_FR } from "@/lib/i18n/pricing-fr";
import { PRICE_GROUPS } from "@/lib/pricing/data";
import { PRICE_GROUPS_AR } from "@/lib/pricing/data-ar";
import { BOOK_MESSAGE, type ServiceCopy } from "@/lib/services/copy";
import { getRelatedNavServices } from "@/lib/services/nav";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import { SignalWorld } from "./SignalWorld";

const SLUG = "seo";

/** The SEO page's own words, beyond those every service page shares. */
const COPY = {
  en: {
    system: "SYS-05",
    signal: "Signal",
    reached: "Reached",
    own: "Your site",
    channel: "Ch",
    parts: ["Summary", "Contents", "Method", "Rates", "Request"],
    seeAlso: "See also",
    step: "Step",
    includes: "Includes",
  },
  ar: {
    system: "SYS-05",
    signal: "الإشارة",
    reached: "وصلت إلى",
    own: "موقعك",
    channel: "قناة",
    parts: ["الملخّص", "المحتويات", "الطريقة", "الأسعار", "الطلب"],
    seeAlso: "انظر أيضاً",
    step: "خطوة",
    includes: "يشمل",
  },
  fr: {
    system: "SYS-05",
    signal: "Signal",
    reached: "Atteints",
    own: "Votre site",
    channel: "Canal",
    parts: ["Résumé", "Contenu", "Méthode", "Tarifs", "Demande"],
    seeAlso: "Voir aussi",
    step: "Étape",
    includes: "Comprend",
  },
} as const;

const PRICES = { en: PRICE_GROUPS, ar: PRICE_GROUPS_AR, fr: PRICE_GROUPS_FR } as const;

/**
 * SEO, as a signal. A transmitting mast stands beside the page (along the
 * foot of a narrow screen) in a field of phones lying face down. The mast is
 * the visitor's own site: at first its signal reaches only the few phones
 * nearest it, and reading down the page carries it further, until every phone
 * in the field has stood up and turned to face it. Each part of the page has a
 * signal meter in its heading, with one more bar than the part before.
 */
export function SeoPage({ copy }: { copy: ServiceCopy }) {
  const { t, ui, locale, path } = copy;
  const words = COPY[locale];
  const rtl = copy.dir === "rtl";
  const back = rtl ? "→" : "←";
  const arrow = rtl ? "←" : "→";
  const prices = PRICES[locale].find((group) => group.serviceSlug === SLUG);
  const related = getRelatedNavServices(SLUG);
  const others = [
    ...related.map((item) => ({ href: path(`/services/${item.slug}`), ...(copy.other(item.slug) ?? item) })),
    { href: path("/about"), ...ui.aboutLink },
  ];
  const number = (n: number) => String(n).padStart(2, "0");

  /** One part of the page: its signal meter and name on a ruled line, then its title and what it holds. `station` is where the scene is when it is read. */
  const part = (index: number, title: string, children: ReactNode, station?: number) => (
    <section className="sig-part" aria-labelledby={`sig-part-${index}`} data-sig-station={station}>
      <p className="sig-code sig-part__head">
        <span className="sig-bars" aria-hidden>
          {words.parts.map((name, i) => (
            <i key={name} data-on={i < index || undefined} />
          ))}
        </span>
        <span>
          {words.channel} {number(index + 1)}
        </span>
        <span>{words.parts[index - 1]}</span>
      </p>
      <h2 id={`sig-part-${index}`} className="alu-display sig-h2" data-reveal>
        {title}
      </h2>
      {children}
    </section>
  );

  return (
    <article lang={copy.htmlLang} dir={copy.dir} className={`sig-page${rtl ? " rtl-page" : ""}`}>
      <div className="sig-body">
        <div className="sig-text">
          <header className="sig-hero" data-sig-station="0">
            <Link href={path("/#solutions")} data-interactive className="page-back">
              {back} {ui.allServices}
            </Link>
            <p className="sig-code">
              {words.system} / {ui.eyebrow}
            </p>
            <h1 className="alu-display sig-hero__name">{t.label}</h1>
            <p className="sig-hero__tagline">{t.tagline}</p>
            <p className="sig-hero__lede">{t.description}</p>
            <AnswerNote slug={SLUG} locale={locale} />
            <div className="sig-actions">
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
              <p className="sig-lead">{t.overview}</p>
              <p className="sig-code sig-terms__title">{words.seeAlso}</p>
              <ul className="sig-terms">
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
            <ol className="sig-list">
              {t.deliverables.map((item, i) => (
                <li key={item}>
                  <span className="sig-code">{number(i + 1)}</span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>,
            2,
          )}

          {part(
            3,
            ui.howItWorks,
            <ol className="sig-steps">
              {t.steps.map((step, i) => (
                <li key={step.label} data-sig-step data-sig-station={3 + i}>
                  <span className="sig-code">
                    {words.step} {i + 1}/{t.steps.length}
                  </span>
                  <h3 className="sig-steps__name">{step.label}</h3>
                  <p>{step.detail}</p>
                </li>
              ))}
            </ol>,
          )}

          {part(
            4,
            ui.pricingTitle,
            <>
              {prices ? (
                <>
                  <p className="sig-lead">{prices.intro}</p>
                  <div className="sig-rates">
                    {prices.plans.map((plan) => (
                      <section key={plan.id} className="sig-rate">
                        <h3 className="sig-rate__name">{plan.name}</h3>
                        <p className="alu-display sig-rate__figure">
                          {plan.price}
                          {plan.period ? <small> {plan.period}</small> : null}
                        </p>
                        <p className="sig-rate__blurb">{plan.blurb}</p>
                        <p className="sig-code sig-rate__title">{words.includes}</p>
                        <ul>
                          {plan.features.map((feature) => (
                            <li key={feature}>{feature}</li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                  {prices.note ? <p className="sig-small">{prices.note}</p> : null}
                </>
              ) : (
                <p className="sig-lead">{ui.scopedTitle}</p>
              )}
              <Link href={path("/pricing")} data-interactive className="sig-link">
                {ui.seePricing} {arrow}
              </Link>
            </>,
            7,
          )}

          {part(
            5,
            ui.readyTitle,
            <>
              <p className="sig-lead">{ui.readyLead}</p>
              <dl className="sig-facts">
                {ui.facts.map((fact) => (
                  <div key={fact.label}>
                    <dt className="sig-code">{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="sig-actions">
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

        <SignalWorld rtl={rtl} labels={{ system: words.system, name: words.signal, reached: words.reached, own: words.own }} />
      </div>

      <nav className="sig-register" aria-labelledby="sig-register">
        <h2 id="sig-register" className="sig-code">
          {words.seeAlso}
        </h2>
        <ol>
          {others.map((item) => (
            <li key={item.href}>
              <Link href={item.href} data-interactive className="sig-register__link">
                <span className="sig-register__name">{item.label}</span>
                <span className="sig-register__tagline">{item.tagline}</span>
                <span aria-hidden className="sig-register__arrow">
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
