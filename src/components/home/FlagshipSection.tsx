import { LocalLink as Link } from "@/components/ui/LocalLink";
import { PageEyebrow } from "@/components/ui/PageEyebrow";
import type { Locale } from "@/lib/i18n/types";
import { PLATFORM_PATH } from "@/lib/projects/platform";
import { getFlagshipCopy } from "@/lib/story/flagship";
import { SheetCheck } from "./SheetCheck";

/**
 * The flagship project on the home page: what the platform does, beside a
 * drawing that is checked as the visitor scrolls. It has an object of its own;
 * the triangle is kept for the six services.
 */
export function FlagshipSection({ lang = "en" }: { lang?: "en" | Locale }) {
  const c = getFlagshipCopy(lang);
  return (
    <section className="alu-section" aria-labelledby="flagship-heading" data-force-dark>
      <div className="alu-section__inner flagship">
        <div className="flagship__words">
          <PageEyebrow>
            {c.eyebrow} · {c.status}
          </PageEyebrow>
          <h2 id="flagship-heading" className="alu-display flagship__title">
            {c.title[0]}
            <em>{c.title[1]}</em>
          </h2>
          <p className="alu-lede flagship__body">{c.body}</p>
          <Link href={PLATFORM_PATH} data-interactive className="btn-primary flagship__more">
            {c.more}
          </Link>
        </div>
        <SheetCheck checks={c.checks} pass={c.pass} unproven={c.unproven} asks={c.asks} caption={c.caption} />
      </div>
    </section>
  );
}
