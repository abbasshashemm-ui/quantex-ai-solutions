import Link from "next/link";
import { GuidesList } from "./GuidesList";
import { GuideTower } from "@/components/guides/GuideTower";
import { towerGuides } from "@/components/guides/tower-guides";
import { PageEyebrow } from "@/components/ui/PageEyebrow";
import { articlePath, getArticleListing, INSIGHTS_PATH } from "@/lib/articles";
import { AI_ARTICLE_PATH } from "@/lib/site/ai-in-lebanon";

// Shown in this order: private AI and documents first, then how to test and what it costs, then the general guide.
const FEATURED = [
  articlePath("en", "on-premises-ai-guide"),
  articlePath("en", "ai-drawing-compliance-checks"),
  articlePath("en", "ai-document-processing"),
  articlePath("en", "two-week-ai-pilot"),
  articlePath("en", "whatsapp-ai-assistant-cost"),
  AI_ARTICLE_PATH,
];

export function GuidesSection() {
  const all = getArticleListing("en");
  const guides = FEATURED.flatMap((href) => all.filter((g) => g.href === href));

  return (
    <section
      id="guides"
      className="alu-section"
      aria-labelledby="guides-heading"
    >
      <div className="alu-section__inner">
        <div data-reveal>
          <PageEyebrow>Guides</PageEyebrow>
          <h2 id="guides-heading" className="alu-display alu-section__title">
            Read before you buy
          </h2>
          <p className="alu-lede max-w-2xl">
            What AI can do for a business, what it costs and where it goes wrong. Written to be useful even if you hire
            someone else.
          </p>
        </div>

        <GuideTower
          guides={towerGuides("en", FEATURED)}
          rtl={false}
          pace={50}
          labels={{
            read: "Read",
            skip: "Skip to the list",
            skipTo: "#guides-list",
            index: "The guides, one tablet each",
          }}
        />

        <div id="guides-list" className="scroll-mt-24" />
        {/* Only for visitors without the tower (no hardware WebGL, or it
            failed): while the tower is on the page, its cartridges are the
            list, and tower.css hides this one. */}
        <div className="guides-fallback">
          <GuidesList
            guides={guides.map(({ href, title, description, readingTime }) => ({
              href,
              title,
              description,
              readingTime,
            }))}
          />
        </div>

        <ul className="aeo-links mt-8">
          <li>
            <Link href={INSIGHTS_PATH.en} data-interactive className="aeo-link">
              All guides <span aria-hidden>→</span>
            </Link>
          </li>
          <li>
            <Link
              href={INSIGHTS_PATH.ar}
              hrefLang="ar"
              lang="ar"
              dir="rtl"
              data-interactive
              className="aeo-link aeo-link--ar"
            >
              الأدلة بالعربية <span aria-hidden>←</span>
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
