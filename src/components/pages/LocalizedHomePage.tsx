import { FlagshipSection } from "@/components/home/FlagshipSection";
import Link from "next/link";
import { StoryHome } from "@/components/story/StoryHome";
import { PageEyebrow } from "@/components/ui/PageEyebrow";
import { getArticleListing, INSIGHTS_PATH } from "@/lib/articles";
import { getLocaleContent, localePath } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/types";
import { GuidesList } from "@/components/home/GuidesList";
import { SiteCheckBand } from "@/components/home/SiteCheckBand";
import { ChromeSweep } from "@/components/home/ChromeSweep";
import { FaqCartridge } from "@/components/faq/FaqCartridge";
import { GuideTower } from "@/components/guides/GuideTower";
import { towerGuides } from "@/components/guides/tower-guides";

const FEATURED = [
  "on-premises-ai-guide",
  "ai-drawing-compliance-checks",
  "ai-document-processing",
  "two-week-ai-pilot",
  "whatsapp-ai-assistant-cost",
];

export function LocalizedHomePage({ locale }: { locale: Locale }) {
  const c = getLocaleContent(locale);
  const h = c.home;
  const rtl = c.dir === "rtl";
  const guides =
    locale === "ar"
      ? getArticleListing("ar").filter(
          (g) => g.slug === "ai-in-lebanon" || FEATURED.includes(g.slug),
        )
      : [];
  const tower = locale === "ar" ? towerGuides("ar", guides.map((g) => g.href)) : [];
  const arrow = rtl ? "←" : "→";

  return (
    <div lang={c.htmlLang} dir={c.dir} className={rtl ? "rtl-page" : undefined}>
      <StoryHome lang={locale} />

      <FlagshipSection lang={locale} />

      <SiteCheckBand locale={locale} copy={h.siteCheck} />

      <section id="guides" className="alu-section" aria-labelledby="guides-heading">
        <div className="alu-section__inner">
          <div data-reveal>
            <PageEyebrow>{h.guides.eyebrow}</PageEyebrow>
            <h2 id="guides-heading" className="alu-display alu-section__title">
              {h.guides.title}
            </h2>
            <p className="alu-lede max-w-2xl">{h.guides.lede}</p>
          </div>
          {tower.length > 0 ? (
            <>
              <GuideTower
                guides={tower}
                rtl={rtl}
                pace={50}
                labels={{
                  read: "اقرأ",
                  skip: "انتقل إلى القائمة",
                  skipTo: "#guides-list",
                  index: "الأدلة، لوح لكل دليل",
                }}
              />
              <div id="guides-list" className="scroll-mt-24" />
              <div className="guides-fallback">
                <GuidesList
                  locale={locale}
                  guides={guides.map(({ href, title, description, readingTime }) => ({
                    href,
                    title,
                    description,
                    readingTime,
                  }))}
                />
              </div>
            </>
          ) : null}
          <ul className="aeo-links mt-8">
            <li>
              <Link
                href={locale === "ar" ? INSIGHTS_PATH.ar : INSIGHTS_PATH.en}
                data-interactive
                className="aeo-link"
              >
                {h.guides.viewAll} <span aria-hidden>{arrow}</span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      <section className="aeo-block alu-section" aria-labelledby="aeo-heading">
        <div className="alu-section__inner">
          <PageEyebrow>{h.aeo.eyebrow}</PageEyebrow>
          <h2 id="aeo-heading" className="sr-only">
            {h.aeo.title}
          </h2>
          <ChromeSweep className="aeo-sweep" text={h.aeo.statement} />

          <div className="aeo-foot">
            <ul className="aeo-links">
              {h.aeo.pillars.map((item) => (
                <li key={item.label}>
                  <Link
                    href={
                      item.slug
                        ? localePath(locale, `/services/${item.slug}`)
                        : localePath(locale, item.path ?? "")
                    }
                    data-interactive
                    className="aeo-link"
                  >
                    {item.label} <span aria-hidden>{arrow}</span>
                  </Link>
                </li>
              ))}
            </ul>

            <details className="aeo-more">
              <summary data-interactive>
                {h.aeo.more} <span aria-hidden>+</span>
              </summary>
              <div className="aeo-more__body">
                {h.aeo.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </details>
          </div>
        </div>
      </section>

      <section id="faq" className="faq-section alu-section" aria-labelledby="faq-heading">
        <div className="alu-section__inner alu-split alu-split--top">
          <div data-reveal className="faq-aside">
            <PageEyebrow>{h.faq.eyebrow}</PageEyebrow>
            <h2 id="faq-heading" className="alu-display alu-section__title">
              {h.faq.title}
            </h2>
            <p className="alu-lede">
              {h.faq.lede}{" "}
              <Link href={localePath(locale, "/about")} className="underline underline-offset-4">
                {h.faq.aboutLink}
              </Link>
            </p>
            <FaqCartridge
              questions={h.faq.items.map((item) => item.question)}
              listId="faq-list"
              rtl={rtl}
              group={h.faq.eyebrow}
              of={locale === "ar" ? "من" : "sur"}
            />
          </div>
          <ul className="faq-list" id="faq-list">
            {h.faq.items.map((item) => (
              <li key={item.question}>
                <details className="faq-item faq-card faq-card--plain group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 marker:content-none [&::-webkit-details-marker]:hidden">
                    <h3 className="text-base font-semibold sm:text-lead">{item.question}</h3>
                    <span className="text-xl leading-none transition-transform group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </summary>
                  <div className="faq-card__answer pb-5 text-base leading-[1.8]">{item.answer}</div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
