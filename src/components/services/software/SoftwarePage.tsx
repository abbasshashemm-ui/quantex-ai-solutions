import Image from "next/image";
import Link from "next/link";
import { AnswerNote } from "@/components/visitor/AnswerNote";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { CUSTOM_SCOPES_FR } from "@/lib/i18n/pricing-fr";
import { CUSTOM_SCOPES } from "@/lib/pricing/data";
import { CUSTOM_SCOPES_AR } from "@/lib/pricing/data-ar";
import { PROJECTS, SERVICE_PROJECT_IDS } from "@/lib/projects/data";
import { BOOK_MESSAGE, type ServiceCopy } from "@/lib/services/copy";
import { getRelatedNavServices } from "@/lib/services/nav";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import { BuildApp } from "./BuildApp";
import { WORDS } from "./build-copy";
import { FrameBox } from "./FrameBox";

const SLUG = "custom-software-development";
const SCOPES = { en: CUSTOM_SCOPES, ar: CUSTOM_SCOPES_AR, fr: CUSTOM_SCOPES_FR } as const;

/**
 * Custom software. The page does what the service does: under its opening it
 * builds a small working application with the visitor, through the four
 * steps the service works in (see BuildApp). After that sample comes a real
 * one, in the same frame, and then the price and the ways in.
 */
export function SoftwarePage({ copy }: { copy: ServiceCopy }) {
  const { t, ui, locale, path } = copy;
  const w = WORDS[locale];
  const rtl = copy.dir === "rtl";
  const back = rtl ? "→" : "←";
  const arrow = rtl ? "←" : "→";
  const scope = SCOPES[locale].find((item) => item.slug === SLUG)?.text;
  const project = PROJECTS.find((item) => item.id === SERVICE_PROJECT_IDS[SLUG]?.[0]);
  const related = getRelatedNavServices(SLUG);
  const others = [
    ...related.map((item) => ({ href: path(`/services/${item.slug}`), ...(copy.other(item.slug) ?? item) })),
    { href: path("/about"), ...ui.aboutLink },
  ];

  return (
    <article lang={copy.htmlLang} dir={copy.dir} className={`bld-page${rtl ? " rtl-page" : ""}`}>
      <header className="bld-hero">
        <Link href={path("/#solutions")} data-interactive className="page-back">
          {back} {ui.allServices}
        </Link>
        <p className="bld-code">{ui.eyebrow}</p>
        <h1 className="alu-display bld-hero__name">{t.label}</h1>
        <p className="bld-hero__lede">{t.description}</p>
        <AnswerNote slug={SLUG} locale={locale} />
        <div className="bld-actions">
          <Link href={path("/contact")} data-interactive className="btn-primary">
            {ui.startProject}
          </Link>
        </div>
      </header>

      <BuildApp locale={locale} rtl={rtl} steps={t.steps} deliverables={t.deliverables} howLabel={ui.howItWorks} getLabel={ui.whatYouGet} />

      <section className="bld-proof" aria-labelledby="bld-proof">
        {project?.imageSrc ? (
          <>
            <p className="bld-code bld-proof__lead">{w.proof}</p>
            <figure className="bld-proof__figure">
              <div className="bld-plate">
                <FrameBox rtl={rtl} />
                <Image
                  src={project.imageSrc}
                  alt={project.imageAlt ?? project.title}
                  width={project.imageWidth ?? 1920}
                  height={project.imageHeight ?? 914}
                  quality={70}
                  sizes="(max-width: 1023px) 100vw, 62vw"
                />
              </div>
              <figcaption>
                <h2 id="bld-proof" className="bld-proof__name">
                  {project.title}
                </h2>
                {locale === "en" ? <p>{project.description}</p> : null}
                <p className="bld-code" dir="ltr">
                  {project.url}
                </p>
                {project.sampleData ? <p className="bld-code">{w.sampleNote}</p> : null}
              </figcaption>
            </figure>
          </>
        ) : (
          <h2 id="bld-proof" className="bld-proof__name">
            {ui.readyTitle}
          </h2>
        )}

        <div className="bld-close">
          {scope ? <p className="bld-close__scope">{scope}</p> : null}
          <p className="bld-close__lead">{ui.readyLead}</p>
          <div className="bld-actions">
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

      <nav className="bld-others" aria-labelledby="bld-others">
        <h2 id="bld-others" className="bld-code">
          {w.others}
        </h2>
        <ol>
          {others.map((item) => (
            <li key={item.href}>
              <Link href={item.href} data-interactive className="bld-others__link">
                <span className="bld-others__name">{item.label}</span>
                <span className="bld-others__tagline">{item.tagline}</span>
                <span aria-hidden className="bld-others__arrow">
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
