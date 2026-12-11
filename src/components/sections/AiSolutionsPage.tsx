import { LocalLink as Link } from "@/components/ui/LocalLink";
import { ChromeSweep } from "@/components/home/ChromeSweep";
import { PageEyebrow } from "@/components/ui/PageEyebrow";
import { CapabilityStack } from "@/components/spine/CapabilityStack";
import { HelixIndex } from "@/components/spine/HelixIndex";
import type { FaqItem } from "@/lib/seo/faq";
import {
  AI_BENEFITS,
  AI_LEBANON,
  AI_SOLUTIONS_ANSWER,
  AI_SOLUTIONS_CTA,
  AI_SOLUTIONS_FAQ,
  AI_SOLUTIONS_HERO,
  AI_STEPS,
  AI_USE_CASES,
  AI_WORLDWIDE,
} from "@/lib/site/ai-solutions";
import {
  AR_ANSWER,
  AR_BENEFITS,
  AR_CTA,
  AR_FAQ,
  AR_HERO,
  AR_LEBANON,
  AR_STEPS,
  AR_USE_CASES,
  AR_WORLDWIDE,
} from "@/lib/site/ai-solutions-ar";
import { AI_ARTICLE_AR_PATH } from "@/lib/site/ai-in-lebanon-ar";
import { CONTACT } from "@/lib/site/contact";

type Text = { title: string; body: string };

type PageCopy = {
  hero: { eyebrow: string; title: string; lead: string };
  answer: { question: string; answer: string };
  useCases: readonly { title: string; body: string; href: string }[];
  benefits: readonly Text[];
  lebanon: { eyebrow: string; title: string; lead: string; points: readonly Text[] };
  worldwide: { eyebrow: string; title: string; body: string };
  steps: readonly { label: string; detail: string }[];
  faq: FaqItem[];
  cta: { eyebrow: string; title: string; lead: string };
  ui: {
    back: string;
    other: { href: string; label: string };
    start: string;
    whatsapp: string;
    more: string;
    spine: string;
    go: string;
    eyebrows: { answer: string; uses: string; payoff: string; steps: string; faq: string };
    titles: { uses: string; payoff: string; steps: string; faq: string };
    links: { href: string; label: string }[];
    sections: string[];
  };
};

const COPY: Record<"en" | "ar", PageCopy> = {
  en: {
    hero: AI_SOLUTIONS_HERO,
    answer: AI_SOLUTIONS_ANSWER,
    useCases: AI_USE_CASES.map((u) => ({ title: u.title, body: u.body, href: u.href ?? "/ai-solutions" })),
    benefits: AI_BENEFITS,
    lebanon: AI_LEBANON,
    worldwide: AI_WORLDWIDE,
    steps: AI_STEPS,
    faq: AI_SOLUTIONS_FAQ,
    cta: AI_SOLUTIONS_CTA,
    ui: {
      back: "← Home",
      other: { href: "/ar/ai-solutions", label: "العربية" },
      start: "Start a project",
      whatsapp: "Chat on WhatsApp",
      more: "Learn more",
      spine: "Sections of this page",
      go: "Go to",
      eyebrows: {
        answer: "In short",
        uses: "What AI can do",
        payoff: "The payoff",
        steps: "How it works",
        faq: "Questions",
      },
      titles: {
        uses: "Where can AI help your business?",
        payoff: "How does AI elevate the way you work?",
        steps: "How do we start?",
        faq: "AI solutions: common questions",
      },
      links: [
        { href: "/ai-solutions-lebanon", label: "AI solutions in Lebanon" },
        { href: "/insights/ai-in-lebanon", label: "AI in Lebanon: the guide" },
        { href: "/insights", label: "All guides" },
      ],
      sections: ["Intro", "In short", "Capabilities", "The payoff", "Lebanon", "Worldwide", "How we start", "Questions", "Next step"],
    },
  },
  ar: {
    hero: AR_HERO,
    answer: AR_ANSWER,
    useCases: AR_USE_CASES,
    benefits: AR_BENEFITS,
    lebanon: AR_LEBANON,
    worldwide: AR_WORLDWIDE,
    steps: AR_STEPS,
    faq: AR_FAQ,
    cta: AR_CTA,
    ui: {
      back: "→ الرئيسية",
      other: { href: "/ai-solutions", label: "English" },
      start: "ابدأ مشروعك",
      whatsapp: "راسلنا على واتساب",
      more: "اعرف المزيد",
      spine: "أقسام هذه الصفحة",
      go: "انتقل",
      eyebrows: {
        answer: "باختصار",
        uses: "ما يستطيعه الذكاء الاصطناعي",
        payoff: "العائد",
        steps: "كيف نعمل",
        faq: "أسئلة",
      },
      titles: {
        uses: "أين يمكن للذكاء الاصطناعي أن يساعد عملك؟",
        payoff: "كيف يرتقي الذكاء الاصطناعي بطريقة عملك؟",
        steps: "كيف نبدأ؟",
        faq: "حلول الذكاء الاصطناعي: أسئلة شائعة",
      },
      links: [
        { href: "/ar/ai-solutions-lebanon", label: "حلول الذكاء الاصطناعي في لبنان" },
        { href: AI_ARTICLE_AR_PATH, label: "الذكاء الاصطناعي في لبنان: الدليل" },
        { href: "/ar/insights", label: "كل الأدلة" },
      ],
      sections: ["البداية", "باختصار", "القدرات", "العائد", "لبنان", "حول العالم", "كيف نبدأ", "أسئلة", "الخطوة التالية"],
    },
  },
};

const IDS = ["ai-intro", "ai-answer", "ai-uses", "ai-payoff", "ai-lebanon", "ai-worldwide", "ai-steps", "ai-faq", "ai-next"];

/**
 * The AI solutions page, English or Arabic. The page is a chrome spine that
 * fills the screen from the first line to the last, one object per section
 * spiralling round it; reading the page rides down it, each section's object
 * turning to the front as its section arrives. Little text shows by default:
 * the definition lights up in chrome, the capabilities are the pyramid's
 * layers, and the detail opens on request.
 */
export function AiSolutionsPage({ lang }: { lang: "en" | "ar" }) {
  const c = COPY[lang];
  const rtl = lang === "ar";
  const arrow = rtl ? "←" : "→";
  const sections = IDS.map((id, i) => ({ id, label: c.ui.sections[i] }));

  return (
    <article
      id={rtl ? "ai-solutions-page-ar" : "ai-solutions-page"}
      lang={lang}
      dir={rtl ? "rtl" : "ltr"}
      className={`ai-page${rtl ? " rtl-page" : ""}`}
    >
      <header id="ai-intro" className="ai-page__hero">
        <HelixIndex sections={sections} label={c.ui.spine} go={c.ui.go} rtl={rtl}>
          <div className="helix__top">
            <div className="helix__ways">
              <Link href="/" data-interactive className="page-back">
                {c.ui.back}
              </Link>
              <Link
                href={c.ui.other.href}
                hrefLang={rtl ? "en" : "ar"}
                lang={rtl ? "en" : "ar"}
                dir={rtl ? "ltr" : "rtl"}
                data-interactive
                className="text-link"
              >
                {c.ui.other.label}
              </Link>
            </div>
            <div className="helix__title">
              <PageEyebrow>{c.hero.eyebrow}</PageEyebrow>
              <h1 className="alu-display page-title page-title--sm mt-4">{c.hero.title}</h1>
              <ul className="aeo-links helix__calls">
                <li>
                  <Link href="/contact" data-interactive className="aeo-link">
                    {c.ui.start} <span aria-hidden>{arrow}</span>
                  </Link>
                </li>
                <li>
                  <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="aeo-link">
                    {c.ui.whatsapp} <span aria-hidden>{arrow}</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <p className="alu-lede helix__lead">{c.hero.lead}</p>
        </HelixIndex>
      </header>

      <div className="ai-page__content">

        <section id="ai-answer" className="ai-page__section" aria-labelledby="ai-answer-h">
          <PageEyebrow>{c.ui.eyebrows.answer}</PageEyebrow>
          <h2 id="ai-answer-h" className="ai-page__question">
            {c.answer.question}
          </h2>
          <ChromeSweep className="aeo-answer ai-page__sweep" text={c.answer.answer} />
        </section>

        <section id="ai-uses" className="ai-page__section" aria-labelledby="ai-uses-h">
          <PageEyebrow>{c.ui.eyebrows.uses}</PageEyebrow>
          <h2 id="ai-uses-h" className="alu-display page-h2 mt-3">
            {c.ui.titles.uses}
          </h2>
          <CapabilityStack items={[...c.useCases]} rtl={rtl} more={c.ui.more} />
        </section>

        <section id="ai-payoff" className="ai-page__section" aria-labelledby="ai-payoff-h">
          <PageEyebrow>{c.ui.eyebrows.payoff}</PageEyebrow>
          <h2 id="ai-payoff-h" className="sr-only">
            {c.ui.titles.payoff}
          </h2>
          <ol className="ai-claims">
            {c.benefits.map((item, i) => (
              <li key={item.title}>
                <details>
                  <summary data-interactive>
                    <span className="ai-claims__n">{String(i + 1).padStart(2, "0")}</span>
                    <h3 className="ai-claims__title">{item.title}</h3>
                    <span className="ai-claims__plus" aria-hidden>
                      +
                    </span>
                  </summary>
                  <p className="ai-claims__body">{item.body}</p>
                </details>
              </li>
            ))}
          </ol>
        </section>

        <section id="ai-lebanon" className="ai-page__section" aria-labelledby="ai-lebanon-h">
          <PageEyebrow>{c.lebanon.eyebrow}</PageEyebrow>
          <h2 id="ai-lebanon-h" className="alu-display page-h2 mt-3">
            {c.lebanon.title}
          </h2>
          <p className="alu-lede">{c.lebanon.lead}</p>
          <ul className="ai-rows">
            {c.lebanon.points.map((item) => (
              <li key={item.title}>
                <details>
                  <summary data-interactive>
                    <h3>{item.title}</h3>
                    <span aria-hidden>+</span>
                  </summary>
                  <p>{item.body}</p>
                </details>
              </li>
            ))}
          </ul>
        </section>

        <section id="ai-worldwide" className="ai-page__section" aria-labelledby="ai-worldwide-h">
          <PageEyebrow>{c.worldwide.eyebrow}</PageEyebrow>
          <h2 id="ai-worldwide-h" className="ai-page__statement">
            {c.worldwide.title}
          </h2>
          <p className="alu-lede">{c.worldwide.body}</p>
          <ul className="aeo-links mt-6">
            {c.ui.links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} data-interactive className="aeo-link">
                  {link.label} <span aria-hidden>{arrow}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="ai-steps" className="ai-page__section" aria-labelledby="ai-steps-h">
          <PageEyebrow>{c.ui.eyebrows.steps}</PageEyebrow>
          <h2 id="ai-steps-h" className="alu-display page-h2 mt-3">
            {c.ui.titles.steps}
          </h2>
          <ol className="ai-steps">
            {c.steps.map((step, i) => (
              <li key={step.label}>
                <span className="ai-steps__n">{String(i + 1).padStart(2, "0")}</span>
                <h3>{step.label}</h3>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="ai-faq" className="faq-section ai-page__section" aria-labelledby="ai-faq-h">
          <PageEyebrow>{c.ui.eyebrows.faq}</PageEyebrow>
          <h2 id="ai-faq-h" className="alu-display page-h2 mt-3">
            {c.ui.titles.faq}
          </h2>
          <ul className="mt-8">
            {c.faq.map((item) => (
              <li key={item.question}>
                <details className="faq-item faq-card faq-card--plain group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 marker:content-none [&::-webkit-details-marker]:hidden">
                    <h3 className="text-base sm:text-lead">{item.question}</h3>
                    <span className="text-xl leading-none transition-transform group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </summary>
                  <div className="faq-card__answer pb-5 text-base leading-[1.7]">{item.answer}</div>
                </details>
              </li>
            ))}
          </ul>
        </section>

        <section id="ai-next" className="ai-page__section ai-page__next" aria-labelledby="ai-next-h">
          <PageEyebrow>{c.cta.eyebrow}</PageEyebrow>
          <h2 id="ai-next-h" className="ai-page__statement ai-page__statement--chrome">
            {c.cta.title}
          </h2>
          <p className="alu-lede">{c.cta.lead}</p>
          <ul className="aeo-links mt-8">
            <li>
              <Link href="/contact" data-interactive className="aeo-link">
                {c.ui.start} <span aria-hidden>{arrow}</span>
              </Link>
            </li>
            <li>
              <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="aeo-link">
                {c.ui.whatsapp} <span aria-hidden>{arrow}</span>
              </a>
            </li>
          </ul>
        </section>
      </div>
    </article>
  );
}
