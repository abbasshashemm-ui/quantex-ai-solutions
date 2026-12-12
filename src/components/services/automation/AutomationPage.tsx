import Link from "next/link";
import { AnswerNote } from "@/components/visitor/AnswerNote";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { getRelatedNavServices } from "@/lib/services/nav";
import { BOOK_MESSAGE, type ServiceCopy } from "@/lib/services/copy";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import { BEAT } from "@/components/stage/line-constants";
import { LineHero } from "./LineHero";
import { LinePhases } from "./LinePhases";
import { LineRail } from "./LineRail";
import { LineStations } from "./LineStations";
import { LineWorld } from "./LineWorld";

const SLUG = "business-process-automation";

/** The automation page's own words, beyond those every service page shares. */
const COPY = {
  en: {
    system: "SYS-03 / Automation",
    hint: "Scroll: the work straightens out",
    state: "State",
    states: ["Initial state", "Reduction", "Running"],
    byHand: "Copied by hand",
    connected: "Tools connected",
    gates: ["WhatsApp", "Sheet", "Stock", "Invoice", "Approval", "Customer"],
    sections: ["The line", "Initial state", "Stations", "Phases", "Work order", "End of line"],
    station: "STN",
    phase: "Phase",
    demo: "Demo line",
    running: "Running",
    stopped: "Stopped",
    orders: "Orders",
    typed: "Typed by hand",
    stop: "Stop the line",
    run: "Run the line",
    workOrder: "Work order",
    number: "No. 03",
    scope: "Scope",
    price: "Price",
    reply: "Reply",
    owner: "Ownership",
    scopeText: "Priced after we map your process, because every workflow is different.",
    lines: "Other lines",
    line: "Line",
    output: "Output",
  },
  ar: {
    system: "SYS-03 / الأتمتة",
    hint: "مرّر للأسفل: يستقيم العمل",
    state: "الحالة",
    states: ["الحالة الأولى", "الترتيب", "قيد التشغيل"],
    byHand: "نُسخ يدوياً",
    connected: "أدوات مترابطة",
    gates: ["واتساب", "الجدول", "المخزون", "الفاتورة", "الموافقة", "الزبون"],
    sections: ["الخط", "الحالة الأولى", "المحطات", "المراحل", "أمر العمل", "نهاية الخط"],
    station: "محطة",
    phase: "المرحلة",
    demo: "خط تجريبي",
    running: "يعمل",
    stopped: "متوقف",
    orders: "الطلبات",
    typed: "إدخال يدوي",
    stop: "أوقف الخط",
    run: "شغّل الخط",
    workOrder: "أمر عمل",
    number: "رقم 03",
    scope: "النطاق",
    price: "السعر",
    reply: "الرد",
    owner: "الملكية",
    scopeText: "يُحدَّد السعر بعد أن نرسم خريطة عمليتك، لأن كل مسار عمل مختلف.",
    lines: "خطوط أخرى",
    line: "خط",
    output: "المُخرَج",
  },
  fr: {
    system: "SYS-03 / Automatisation",
    hint: "Faites défiler : le travail se démêle",
    state: "État",
    states: ["État initial", "Réduction", "En marche"],
    byHand: "Recopié à la main",
    connected: "Outils reliés",
    gates: ["WhatsApp", "Tableur", "Stock", "Facture", "Validation", "Client"],
    sections: ["La ligne", "État initial", "Postes", "Phases", "Bon de travail", "Fin de ligne"],
    station: "POSTE",
    phase: "Phase",
    demo: "Ligne de démo",
    running: "En marche",
    stopped: "À l'arrêt",
    orders: "Commandes",
    typed: "Saisi à la main",
    stop: "Arrêter la ligne",
    run: "Relancer la ligne",
    workOrder: "Bon de travail",
    number: "N° 03",
    scope: "Périmètre",
    price: "Prix",
    reply: "Réponse",
    owner: "Propriété",
    scopeText: "Prix fixé après la cartographie de votre processus, car chaque flux est différent.",
    lines: "Autres lignes",
    line: "Ligne",
    output: "Sortie",
  },
} as const;

/**
 * Business automation, as a production line. One scene runs behind the whole
 * page: a heap of pipes and tools that the hero pulls straight into a line of
 * gates, which the camera then travels from end to end. What you get is one
 * gate each, the steps switch the line on gate by gate, the price is a work
 * order beside what leaves the last gate, and the page ends looking back down
 * the line. A readout follows the page.
 */
export function AutomationPage({ copy }: { copy: ServiceCopy }) {
  const { t, ui, locale, path } = copy;
  const words = COPY[locale];
  const rtl = copy.dir === "rtl";
  const back = rtl ? "→" : "←";
  const arrow = rtl ? "←" : "→";
  const related = getRelatedNavServices(SLUG);
  const others = [
    ...related.map((item) => ({ href: path(`/services/${item.slug}`), ...(copy.other(item.slug) ?? item) })),
    { href: path("/about"), ...ui.aboutLink },
  ];

  return (
    <article lang={copy.htmlLang} dir={copy.dir} className={`line-page${rtl ? " rtl-page" : ""}`}>
      <LineWorld rtl={rtl} gates={[...words.gates]} />
      <LineHero
        labels={{
          state: words.state,
          states: [...words.states] as [string, string, string],
          byHand: words.byHand,
          connected: words.connected,
          hint: words.hint,
        }}
      >
        <Link href={path("/#solutions")} data-interactive className="page-back">
          {back} {ui.allServices}
        </Link>
        <p className="line-code line-hero__system">{words.system}</p>
        <h1 className="alu-display line-hero__title">{t.label}</h1>
        <p className="line-hero__lede">{t.description}</p>
        <AnswerNote slug={SLUG} locale={locale} />
        <div className="line-hero__actions">
          <Link href={path("/contact")} data-interactive className="btn-primary">
            {ui.startProject}
          </Link>
          <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="btn-secondary">
            {ui.whatsapp}
          </a>
        </div>
      </LineHero>

      <LineRail
        labels={{
          system: words.system,
          demo: words.demo,
          running: words.running,
          stopped: words.stopped,
          orders: words.orders,
          byHand: words.typed,
          stop: words.stop,
          run: words.run,
          sections: [...words.sections],
        }}
      />

      <section className="line-words" aria-labelledby="line-words" data-line-section="1" data-beat={BEAT.words}>
        <div className="line-col">
          <h2 id="line-words" className="line-code">
            01 / {ui.inPlainWords}
          </h2>
          <p className="line-words__text">{t.overview}</p>
          <dl className="line-words__log">
            <div>
              <dt>--{words.sections[1]}:</dt>
              <dd>{t.tagline}</dd>
            </div>
            {t.highlights.map((item, i) => (
              <div key={item}>
                <dt>--{String(i + 1).padStart(3, "0")}:</dt>
                <dd>{item}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <LineStations
        id="line-stations"
        title={ui.whatYouGet}
        code={`02 / ${words.sections[2]}`}
        station={words.station}
        items={t.deliverables}
      />

      <LinePhases id="line-phases" title={ui.howItWorks} code={`03 / ${words.sections[3]}`} phase={words.phase} steps={t.steps} />

      <section className="line-order" aria-labelledby="line-order" data-line-section="4" data-beat={BEAT.order}>
        <div className="line-col line-order__sheet">
          <header className="line-order__head">
            <p className="line-code">04 / {words.workOrder}</p>
            <p className="line-code">{words.number}</p>
          </header>
          <h2 id="line-order" className="alu-display line-h2">
            {ui.scopedTitle}
          </h2>
          <dl className="line-order__fields">
            <div>
              <dt>{words.scope}</dt>
              <dd>{t.label}</dd>
            </div>
            <div>
              <dt>{words.price}</dt>
              <dd>{words.scopeText}</dd>
            </div>
            <div>
              <dt>{words.reply}</dt>
              <dd>{ui.facts[1]?.value}</dd>
            </div>
            <div>
              <dt>{words.owner}</dt>
              <dd>{ui.facts[0]?.value}</dd>
            </div>
          </dl>
          <Link href={path("/contact")} data-interactive className="btn-primary line-order__go">
            {ui.getQuote}
          </Link>
        </div>
      </section>

      <section className="line-end" aria-labelledby="line-end" data-line-section="5" data-beat={BEAT.output}>
        <p className="line-code">05 / {words.output}</p>
        <h2 id="line-end" className="alu-display line-end__title">
          {ui.readyTitle}
        </h2>
        <p className="line-end__lead">{ui.readyLead}</p>
        <div className="line-end__actions">
          <Link href={path("/contact")} data-interactive className="btn-primary">
            {ui.startProject}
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
      </section>

      <nav className="line-others" aria-labelledby="line-others">
        <h2 id="line-others" className="line-code">
          {words.lines}
        </h2>
        <ol>
          {others.map((item, i) => (
            <li key={item.href}>
              <Link href={item.href} data-interactive className="line-others__link">
                <span className="line-code">
                  {words.line} {String(i + 1).padStart(2, "0")}
                </span>
                <span className="line-others__name">{item.label}</span>
                <span className="line-others__tagline">{item.tagline}</span>
                <span aria-hidden className="line-others__arrow">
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
