import Link from "next/link";
import { AnswerNote } from "@/components/visitor/AnswerNote";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { CUSTOM_SCOPES_FR } from "@/lib/i18n/pricing-fr";
import { CUSTOM_SCOPES } from "@/lib/pricing/data";
import { CUSTOM_SCOPES_AR } from "@/lib/pricing/data-ar";
import { BOOK_MESSAGE, type ServiceCopy } from "@/lib/services/copy";
import { getRelatedNavServices } from "@/lib/services/nav";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import { RunLine } from "./RunLine";
import { WORDS } from "./run-copy";

const SLUG = "business-process-automation";
const SCOPES = { en: CUSTOM_SCOPES, ar: CUSTOM_SCOPES_AR, fr: CUSTOM_SCOPES_FR } as const;

/**
 * Business automation. The page does what the service does: under its
 * opening the visitor takes one order through a business by hand, and then
 * has the same work run itself (see RunLine). After it come the price and the
 * ways in.
 */
export function AutomationPage({ copy }: { copy: ServiceCopy }) {
  const { t, ui, locale, path } = copy;
  const w = WORDS[locale];
  const rtl = copy.dir === "rtl";
  const back = rtl ? "→" : "←";
  const arrow = rtl ? "←" : "→";
  const scope = SCOPES[locale].find((item) => item.slug === SLUG)?.text;
  const related = getRelatedNavServices(SLUG);
  const others = [
    ...related.map((item) => ({ href: path(`/services/${item.slug}`), ...(copy.other(item.slug) ?? item) })),
    { href: path("/about"), ...ui.aboutLink },
  ];

  return (
    <article lang={copy.htmlLang} dir={copy.dir} className={`svc-page${rtl ? " rtl-page" : ""}`}>
      <header className="svc-hero">
        <Link href={path("/#solutions")} data-interactive className="page-back">
          {back} {ui.allServices}
        </Link>
        <p className="svc-code">{ui.eyebrow}</p>
        <h1 className="alu-display svc-hero__name">{t.label}</h1>
        <p className="svc-hero__lede">{t.description}</p>
        <AnswerNote slug={SLUG} locale={locale} />
        <div className="svc-actions">
          <Link href={path("/contact")} data-interactive className="btn-primary">
            {ui.startProject}
          </Link>
        </div>
      </header>

      <RunLine locale={locale} rtl={rtl} steps={t.steps} deliverables={t.deliverables} howLabel={ui.howItWorks} getLabel={ui.whatYouGet} />

      <section className="svc-end" aria-labelledby="run-end">
        <div className="svc-close">
          <h2 id="run-end" className="svc-close__scope">
            {scope ?? ui.readyTitle}
          </h2>
          <p className="svc-close__lead">{ui.readyLead}</p>
          <div className="svc-actions">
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
        </div>
      </section>

      <nav className="svc-others" aria-labelledby="run-others">
        <h2 id="run-others" className="svc-code">
          {w.others}
        </h2>
        <ol>
          {others.map((item) => (
            <li key={item.href}>
              <Link href={item.href} data-interactive className="svc-others__link">
                <span className="svc-others__name">{item.label}</span>
                <span className="svc-others__tagline">{item.tagline}</span>
                <span aria-hidden className="svc-others__arrow">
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
