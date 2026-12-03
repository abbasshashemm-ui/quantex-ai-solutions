import Link from "next/link";
import { FaqCartridge } from "@/components/faq/FaqCartridge";
import { PageEyebrow } from "@/components/ui/PageEyebrow";
import { SITE_FAQ } from "@/lib/seo/faq";

export function FaqSection() {
  return (
    <section
      id="faq"
      className="faq-section alu-section"
      aria-labelledby="faq-heading"
    >
      <div className="alu-section__inner alu-split alu-split--top">
        <div data-reveal className="faq-aside">
          <PageEyebrow>Questions</PageEyebrow>
          <h2 id="faq-heading" className="alu-display alu-section__title">
            What do people ask us?
          </h2>
          <p className="alu-lede">
            Straight answers about who we are, what we build and how to get
            started. Want the longer version?{" "}
            <Link
              href="/about"
              className="font-semibold underline underline-offset-4"
            >
              Read about the studio
            </Link>
            .
          </p>
          <FaqCartridge questions={SITE_FAQ.map((item) => item.question)} listId="faq-list" />
        </div>

        <ul className="faq-list" id="faq-list">
          {SITE_FAQ.map((item) => (
            <li key={item.question}>
              <details className="faq-item faq-card faq-card--plain group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 marker:content-none [&::-webkit-details-marker]:hidden">
                  <h3 className="text-base font-semibold sm:text-lead">
                    {item.question}
                  </h3>
                  <span
                    className="text-xl leading-none transition-transform group-open:rotate-45"
                    aria-hidden
                  >
                    +
                  </span>
                </summary>
                <div className="faq-card__answer pb-5 text-base leading-[1.7]">
                  {item.answer}
                </div>
              </details>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
