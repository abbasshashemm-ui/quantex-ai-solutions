import { LocalLink as Link } from "@/components/ui/LocalLink";
import { guidesForService } from "@/lib/articles/related";
import type { PageLocale } from "@/lib/services/copy";

const LABEL = { en: "Guides", ar: "أدلة" } as const;

/**
 * The guides that go with a service: one line of links under its summary.
 * Nothing in French, which the guides are not written in.
 */
export function ServiceGuides({ slug, locale, className }: { slug: string; locale: PageLocale; className?: string }) {
  if (locale === "fr") return null;
  const guides = guidesForService(slug, locale);
  if (!guides.length) return null;
  return (
    <p className={`service-guides${className ? ` ${className}` : ""}`}>
      <span className="service-guides__label">{LABEL[locale]}</span>
      {guides.map((guide) => (
        <Link key={guide.slug} href={guide.href} data-interactive>
          {guide.title}
        </Link>
      ))}
    </p>
  );
}
