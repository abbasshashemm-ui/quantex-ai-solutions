import Link from "next/link";
import { StoryHome } from "@/components/story/StoryHome";
import { PageEyebrow } from "@/components/ui/PageEyebrow";
import { getArticleListing, INSIGHTS_PATH } from "@/lib/articles";
import { getLocaleContent, localePath } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/types";
import { GuidesList } from "@/components/home/GuidesList";
import { SiteCheckBand } from "@/components/home/SiteCheckBand";

const FEATURED = [
  "get-recommended-by-chatgpt-and-ai-search",
  "seo-aeo-geo-explained",
  "ai-for-restaurants-lebanon",
  "ai-for-clinics-lebanon",
  "ai-for-real-estate-lebanon",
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

  return (
    <div lang={c.htmlLang} dir={c.dir} className={rtl ? "rtl-page" : undefined}>
      <StoryHome lang={locale} />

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
          {guides.length > 0 ? (
            <GuidesList
              locale={locale}
              guides={guides.map(({ href, title, description, readingTime }) => ({
                href,
                title,
                description,
                readingTime,
              }))}
            />
          ) : null}
          <p className="mt-6 text-sm">
            <Link
              href={locale === "ar" ? INSIGHTS_PATH.ar : INSIGHTS_PATH.en}
              data-interactive
              className="font-semibold underline underline-offset-4"
            >
              {h.guides.viewAll}
            </Link>
          </p>
        </div>
      </section>

      <section className="aeo-block alu-section" aria-labelledby="aeo-heading">
        <div className="alu-section__inner alu-split alu-split--top">
          <div>
            <PageEyebrow>{h.aeo.eyebrow}</PageEyebrow>
            <h2 id="aeo-heading" className="alu-display alu-section__title">
              {h.aeo.title}
            </h2>
          </div>
          <div>
            <div className="aeo-answer aeo-answer--statement space-y-4 text-base leading-[1.8] text-foreground/85 sm:text-lead">
              {h.aeo.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <ul className="mt-7 flex flex-wrap gap-2">
              {h.aeo.pillars.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.slug ? localePath(locale, `/services/${item.slug}`) : localePath(locale, item.path ?? "")}
                    data-interactive
                    className="alu-chip alu-chip--link"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="faq" className="faq-section alu-section" aria-labelledby="faq-heading">
        <div className="alu-section__inner alu-split alu-split--top">
          <div data-reveal>
            <PageEyebrow>{h.faq.eyebrow}</PageEyebrow>
            <h2 id="faq-heading" className="alu-display alu-section__title">
              {h.faq.title}
            </h2>
            <p className="alu-lede">
              {h.faq.lede}{" "}
              <Link href={localePath(locale, "/about")} className="font-semibold underline underline-offset-4">
                {h.faq.aboutLink}
              </Link>
            </p>
          </div>
          <ul className="faq-list">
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
