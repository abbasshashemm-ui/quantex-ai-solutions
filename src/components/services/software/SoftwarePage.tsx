import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AnswerNote } from "@/components/visitor/AnswerNote";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { CUSTOM_SCOPES_FR } from "@/lib/i18n/pricing-fr";
import { CUSTOM_SCOPES } from "@/lib/pricing/data";
import { CUSTOM_SCOPES_AR } from "@/lib/pricing/data-ar";
import { PROJECTS, SERVICE_PROJECT_IDS } from "@/lib/projects/data";
import { BOOK_MESSAGE, type ServiceCopy } from "@/lib/services/copy";
import { getRelatedNavServices } from "@/lib/services/nav";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import { DrawingWorld } from "./DrawingWorld";

const SLUG = "custom-software-development";

/** The custom software page's own words, beyond those every service page shares. */
const COPY = {
  en: {
    system: "SYS-04",
    sheet: "Sheet",
    sheets: ["General arrangement", "Elevation", "Parts list", "Sequence", "As built", "Approval"],
    scale: "Scale 1:1",
    built: "Built",
    drawn: "On the drawing",
    notes: "Notes",
    item: "Item",
    op: "Op",
    work: "Recent work",
    figure: "Fig. 1",
    sample: "Sample data",
    register: "Other drawings",
    drawing: "Dwg",
  },
  ar: {
    system: "SYS-04",
    sheet: "لوحة",
    sheets: ["المخطط العام", "المسقط الجانبي", "قائمة القطع", "تسلسل التنفيذ", "كما نُفِّذ", "الاعتماد"],
    scale: "مقياس 1:1",
    built: "مُنجَز",
    drawn: "على الورق",
    notes: "ملاحظات",
    item: "بند",
    op: "عملية",
    work: "من أعمالنا",
    figure: "شكل 1",
    sample: "بيانات تجريبية",
    register: "مخططات أخرى",
    drawing: "مخطط",
  },
  fr: {
    system: "SYS-04",
    sheet: "Feuille",
    sheets: ["Vue d'ensemble", "Élévation", "Nomenclature", "Séquence", "Tel que construit", "Approbation"],
    scale: "Échelle 1:1",
    built: "Construit",
    drawn: "Sur plan",
    notes: "Notes",
    item: "Rep.",
    op: "Op",
    work: "Réalisations",
    figure: "Fig. 1",
    sample: "Données d'exemple",
    register: "Autres plans",
    drawing: "Plan",
  },
} as const;

const SCOPES = { en: CUSTOM_SCOPES, ar: CUSTOM_SCOPES_AR, fr: CUSTOM_SCOPES_FR } as const;

/**
 * Custom software, as an engineering drawing. A six-part assembly is held in
 * a band across the top of the page, and each part of the page is a sheet of
 * its drawing: the general arrangement (half of it built, half still lines),
 * the elevation with its dimension lines, the parts list (what you get, one
 * part each), the sequence (the steps, which build it), the piece as built
 * (recent work) and the approval, where the price and the calls to action are.
 */
export function SoftwarePage({ copy }: { copy: ServiceCopy }) {
  const { t, ui, locale, path } = copy;
  const words = COPY[locale];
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
  const notes = [...(scope ? [`${ui.pricingTitle}: ${scope}`] : []), ...ui.facts.map((fact) => `${fact.label}: ${fact.value}`)];

  /** One sheet of the drawing: its number and name on a ruled line, then its title beside what it holds. */
  const sheet = (index: number, title: string, children: ReactNode, extra = "") => (
    <section className={`dwg-sheet${extra ? ` ${extra}` : ""}`} aria-labelledby={`dwg-sheet-${index}`} data-dwg-sheet={index}>
      <header className="dwg-sheet__head dwg-code">
        <span>
          {words.sheet} {index + 1}/{words.sheets.length}
        </span>
        <span>{words.sheets[index]}</span>
      </header>
      <div className="dwg-sheet__body">
        <h2 id={`dwg-sheet-${index}`} className="alu-display dwg-h2" data-reveal>
          {title}
        </h2>
        {children}
      </div>
    </section>
  );

  return (
    <article lang={copy.htmlLang} dir={copy.dir} className={`dwg-page${rtl ? " rtl-page" : ""}`}>
      <DrawingWorld
        rtl={rtl}
        labels={{
          system: words.system,
          name: t.label,
          scale: words.scale,
          built: words.built,
          drawn: words.drawn,
          whole: t.highlights[1] ?? t.tagline,
          finished: t.highlights[2] ?? t.tagline,
        }}
      />

      <header className="dwg-hero" data-dwg-sheet="0">
        <div className="dwg-hero__title">
          <Link href={path("/#solutions")} data-interactive className="page-back">
            {back} {ui.allServices}
          </Link>
          <p className="dwg-code">
            {words.system} / {ui.eyebrow}
          </p>
          <h1 className="alu-display dwg-hero__name">{t.label}</h1>
        </div>
        <div className="dwg-hero__words">
          <p className="dwg-hero__lede">{t.description}</p>
          <AnswerNote slug={SLUG} locale={locale} />
          <div className="dwg-actions">
            <Link href={path("/contact")} data-interactive className="btn-primary">
              {ui.startProject}
            </Link>
            <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="btn-secondary">
              {ui.whatsapp}
            </a>
          </div>
        </div>
      </header>

      {sheet(
        1,
        ui.inPlainWords,
        <div className="dwg-sheet__main">
          <p className="dwg-lead">{t.overview}</p>
          <p className="dwg-code dwg-notes__title">{words.notes}</p>
          <ol className="dwg-notes">
            {t.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </div>,
      )}

      {sheet(
        2,
        ui.whatYouGet,
        <ol className="dwg-parts">
          {t.deliverables.map((item, i) => (
            <li key={item} data-dwg-col>
              <span className="dwg-code">
                {words.item} {String(i + 1).padStart(2, "0")}
              </span>
              <span className="dwg-parts__text">{item}</span>
            </li>
          ))}
        </ol>,
        "dwg-sheet--parts",
      )}

      {sheet(
        3,
        ui.howItWorks,
        <ol className="dwg-ops">
          {t.steps.map((step, i) => (
            <li key={step.label} data-dwg-op>
              <span className="dwg-code">
                {words.op} {(i + 1) * 10}
              </span>
              <h3 className="dwg-ops__name">{step.label}</h3>
              <p>{step.detail}</p>
            </li>
          ))}
        </ol>,
      )}

      {project?.imageSrc
        ? sheet(
            4,
            words.work,
            <figure className="dwg-figure">
              <div className="dwg-figure__plate">
                <Image
                  src={project.imageSrc}
                  alt={project.imageAlt ?? project.title}
                  width={project.imageWidth ?? 1920}
                  height={project.imageHeight ?? 914}
                  quality={70}
                  sizes="(max-width: 1023px) 100vw, 58vw"
                />
                {project.sampleData ? <span className="dwg-code dwg-figure__note">{words.sample}</span> : null}
              </div>
              <figcaption>
                <span className="dwg-code">{words.figure}</span>
                <span className="dwg-figure__name">{project.title}</span>
                <span className="dwg-code" dir="ltr">
                  {project.url}
                </span>
                {locale === "en" ? <span className="dwg-figure__text">{project.description}</span> : null}
              </figcaption>
            </figure>,
          )
        : null}

      {sheet(
        5,
        ui.readyTitle,
        <div className="dwg-sheet__main">
          <p className="dwg-lead">{ui.readyLead}</p>
          <p className="dwg-code dwg-notes__title">{words.notes}</p>
          <ol className="dwg-notes">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ol>
          <div className="dwg-actions">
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
        </div>,
      )}

      <nav className="dwg-register" aria-labelledby="dwg-register">
        <h2 id="dwg-register" className="dwg-code">
          {words.register}
        </h2>
        <ol>
          {others.map((item, i) => (
            <li key={item.href}>
              <Link href={item.href} data-interactive className="dwg-register__link">
                <span className="dwg-code">
                  {words.drawing} {String(i + 1).padStart(2, "0")}
                </span>
                <span className="dwg-register__name">{item.label}</span>
                <span className="dwg-register__tagline">{item.tagline}</span>
                <span aria-hidden className="dwg-register__arrow">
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
