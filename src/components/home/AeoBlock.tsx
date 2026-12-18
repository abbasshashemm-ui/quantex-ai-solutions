import Link from "next/link";
import { ChromeSweep } from "@/components/home/ChromeSweep";
import { PageEyebrow } from "@/components/ui/PageEyebrow";

const PILLARS = [
  { href: "/services/high-converting-websites", label: "Websites" },
  { href: "/services/custom-intelligent-chatbots", label: "AI assistants" },
  { href: "/services/seo", label: "SEO" },
  { href: "/about", label: "About Quantex" },
] as const;

/**
 * A plain, quotable answer to "what does Quantex do?" for readers and search
 * tools. On screen it is one statement that lights up in chrome as it
 * scrolls by; the detail is a click away (and in the HTML either way).
 */
export function AeoBlock() {
  return (
    <section className="aeo-block alu-section" aria-labelledby="aeo-heading">
      <div className="alu-section__inner">
        <PageEyebrow>The studio</PageEyebrow>
        <h2 id="aeo-heading" className="sr-only">
          What does Quantex do?
        </h2>
        <ChromeSweep
          className="aeo-sweep"
          text="Quantex is a Beirut studio. We build AI that checks documents, applies rules and answers customers accurately, and the automation, software and websites around it."
        />

        <div className="aeo-foot">
          <ul className="aeo-links">
            {PILLARS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} data-interactive className="aeo-link">
                  {item.label} <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>

          <details className="aeo-more">
            <summary data-interactive>
              How we work <span aria-hidden>+</span>
            </summary>
            <div className="aeo-more__body">
              <p>
                We also build the custom software, automation and search work
                behind your business. Assistants are trained on your own
                information, such as your products, prices and policies, and
                they hand the conversation to a real person whenever one is
                needed. Websites are fast, clear and easy to find on Google.
              </p>
              <p>
                We use the right tools for each project, you own the websites
                and software we build, and you work directly with the person
                leading the work.
              </p>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
