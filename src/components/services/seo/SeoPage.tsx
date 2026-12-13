import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { AnswerNote } from "@/components/visitor/AnswerNote";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { PRICE_GROUPS_FR } from "@/lib/i18n/pricing-fr";
import { PRICE_GROUPS } from "@/lib/pricing/data";
import { PRICE_GROUPS_AR } from "@/lib/pricing/data-ar";
import { BOOK_MESSAGE, type ServiceCopy } from "@/lib/services/copy";
import { getRelatedNavServices } from "@/lib/services/nav";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import { IndexWorld } from "./IndexWorld";

const SLUG = "seo";

/** The SEO page's own words, beyond those every service page shares. */
const COPY = {
  en: {
    system: "SYS-05",
    index: "Index",
    ahead: "Cards ahead",
    own: "Your page",
    card: "Card",
    cards: ["Summary", "Contents", "Method", "Rates", "Request"],
    seeAlso: "See also",
    step: "Step",
    includes: "Includes",
  },
  ar: {
    system: "SYS-05",
    index: "الفهرس",
    ahead: "بطاقات أمامك",
    own: "صفحتك",
    card: "بطاقة",
    cards: ["الملخّص", "المحتويات", "الطريقة", "الأسعار", "الطلب"],
    seeAlso: "انظر أيضاً",
    step: "خطوة",
    includes: "يشمل",
  },
  fr: {
    system: "SYS-05",
    index: "Index",
    ahead: "Fiches devant",
    own: "Votre page",
    card: "Fiche",
    cards: ["Résumé", "Contenu", "Méthode", "Tarifs", "Demande"],
    seeAlso: "Voir aussi",
    step: "Étape",
    includes: "Comprend",
  },
} as const;

const PRICES = { en: PRICE_GROUPS, ar: PRICE_GROUPS_AR, fr: PRICE_GROUPS_FR } as const;

/**
 * SEO, as a card index. A wheel of cards stands beside the page (along the
 * foot of a narrow screen), and one of its cards is the visitor's own page:
 * it starts low in the pile, and reading down the page turns the wheel until
 * that card stands open at the top. Each part of the page is a card of the
 * index, with its tab: the summary, the contents (what you get), the method
 * (the steps, which bring the card up), the rates and the request.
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

  /** One card of the index: its tab on the card's top edge, then its title and what it holds. `station` is where the wheel is when it is read. */
  const card = (index: number, title: string, children: ReactNode, station?: number) => (
    <section className="ndx-card" aria-labelledby={`ndx-card-${index}`} data-ndx-station={station} style={{ "--slot": index - 1 } as CSSProperties}>
      <p className="ndx-code ndx-card__tab">
        <span>
          {words.card} {number(index + 1)}
        </span>
        <span>{words.cards[index - 1]}</span>
      </p>
      <h2 id={`ndx-card-${index}`} className="alu-display ndx-h2" data-reveal>
        {title}
      </h2>
      {children}
    </section>
  );

  return (
    <article lang={copy.htmlLang} dir={copy.dir} className={`ndx-page${rtl ? " rtl-page" : ""}`}>
      <div className="ndx-body">
        <div className="ndx-text">
          <header className="ndx-hero" data-ndx-station="0">
            <Link href={path("/#solutions")} data-interactive className="page-back">
              {back} {ui.allServices}
            </Link>
            <p className="ndx-code">
              {words.system} / {ui.eyebrow}
            </p>
            <h1 className="alu-display ndx-hero__name">{t.label}</h1>
            <p className="ndx-hero__tagline">{t.tagline}</p>
            <p className="ndx-hero__lede">{t.description}</p>
            <AnswerNote slug={SLUG} locale={locale} />
            <div className="ndx-actions">
              <Link href={path("/contact")} data-interactive className="btn-primary">
                {ui.startProject}
              </Link>
              <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="btn-secondary">
                {ui.whatsapp}
              </a>
            </div>
          </header>

          {card(
            1,
            ui.inPlainWords,
            <>
              <p className="ndx-lead">{t.overview}</p>
              <p className="ndx-code ndx-terms__title">{words.seeAlso}</p>
              <ul className="ndx-terms">
                {t.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>,
            1,
          )}

          {card(
            2,
            ui.whatYouGet,
            <ol className="ndx-list">
              {t.deliverables.map((item, i) => (
                <li key={item}>
                  <span className="ndx-code">{number(i + 1)}</span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>,
            2,
          )}

          {card(
            3,
            ui.howItWorks,
            <ol className="ndx-steps">
              {t.steps.map((step, i) => (
                <li key={step.label} data-ndx-step data-ndx-station={3 + i}>
                  <span className="ndx-code">
                    {words.step} {i + 1}/{t.steps.length}
                  </span>
                  <h3 className="ndx-steps__name">{step.label}</h3>
                  <p>{step.detail}</p>
                </li>
              ))}
            </ol>,
          )}

          {card(
            4,
            ui.pricingTitle,
            <>
              {prices ? (
                <>
                  <p className="ndx-lead">{prices.intro}</p>
                  <div className="ndx-rates">
                    {prices.plans.map((plan) => (
                      <section key={plan.id} className="ndx-rate">
                        <h3 className="ndx-rate__name">{plan.name}</h3>
                        <p className="alu-display ndx-rate__figure">
                          {plan.price}
                          {plan.period ? <small> {plan.period}</small> : null}
                        </p>
                        <p className="ndx-rate__blurb">{plan.blurb}</p>
                        <p className="ndx-code ndx-rate__title">{words.includes}</p>
                        <ul>
                          {plan.features.map((feature) => (
                            <li key={feature}>{feature}</li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                  {prices.note ? <p className="ndx-small">{prices.note}</p> : null}
                </>
              ) : (
                <p className="ndx-lead">{ui.scopedTitle}</p>
              )}
              <Link href={path("/pricing")} data-interactive className="ndx-link">
                {ui.seePricing} {arrow}
              </Link>
            </>,
            7,
          )}

          {card(
            5,
            ui.readyTitle,
            <>
              <p className="ndx-lead">{ui.readyLead}</p>
              <dl className="ndx-facts">
                {ui.facts.map((fact) => (
                  <div key={fact.label}>
                    <dt className="ndx-code">{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="ndx-actions">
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

        <IndexWorld rtl={rtl} labels={{ system: words.system, name: words.index, ahead: words.ahead, own: words.own }} />
      </div>

      <nav className="ndx-register" aria-labelledby="ndx-register">
        <h2 id="ndx-register" className="ndx-code">
          {words.seeAlso}
        </h2>
        <ol>
          {others.map((item) => (
            <li key={item.href}>
              <Link href={item.href} data-interactive className="ndx-register__link">
                <span className="ndx-register__name">{item.label}</span>
                <span className="ndx-register__tagline">{item.tagline}</span>
                <span aria-hidden className="ndx-register__arrow">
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
