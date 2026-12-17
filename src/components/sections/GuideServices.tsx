import { LocalLink as Link } from "@/components/ui/LocalLink";
import type { Lang } from "@/lib/articles";
import { servicesForGuide } from "@/lib/articles/related";
import { getLocaleContent } from "@/lib/i18n";
import { getServiceBySlug } from "@/lib/services/data";

const LEAD = { en: "Related services:", ar: "خدمات ذات صلة:" } as const;

/** The services a guide is about, as a line of links at its close. */
export function GuideServices({ slug, lang }: { slug: string; lang: Lang }) {
  const services = servicesForGuide(slug).flatMap((service) => {
    const label = lang === "ar" ? getLocaleContent("ar").services[service]?.label : getServiceBySlug(service)?.nav.label;
    return label ? [{ label, href: `${lang === "ar" ? "/ar" : ""}/services/${service}` }] : [];
  });
  if (!services.length) return null;
  return (
    <p className="mt-3 text-sm text-foreground/70">
      {LEAD[lang]}{" "}
      {services.map((service, i) => (
        <span key={service.href}>
          {i ? (lang === "ar" ? "، " : ", ") : null}
          <Link href={service.href} className="underline decoration-1 underline-offset-4">
            {service.label}
          </Link>
        </span>
      ))}
      .
    </p>
  );
}
