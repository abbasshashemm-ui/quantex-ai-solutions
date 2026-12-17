import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServicePage } from "@/components/services/ServicePage";
import { JsonLd } from "@/components/seo/JsonLd";
import { getLocaleContent } from "@/lib/i18n";
import { absoluteUrl, createPageMetadata, serviceDescription } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema } from "@/lib/seo/json-ld";
import { getAllServiceSlugs, getServiceBySlug } from "@/lib/services/data";

const LOCALE = "fr" as const;
const content = getLocaleContent(LOCALE);
/** Between a service's name and its tagline in the page's title, as the language sets it. */
const COLON = " : ";

export const dynamic = "force-static";
export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllServiceSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const t = content.services[slug];
  if (!t) return { title: "Not found" };
  return createPageMetadata({
    title: `${t.label}${COLON}${t.tagline}`,
    description: serviceDescription(t.description, t.highlights),
    path: `/${LOCALE}/services/${slug}`,
    locale: content.ogLocale,
    languages: {
      en: absoluteUrl(`/services/${slug}`),
      ar: absoluteUrl(`/ar/services/${slug}`),
      fr: absoluteUrl(`/fr/services/${slug}`),
      "x-default": absoluteUrl(`/services/${slug}`),
    },
  });
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  if (!service) notFound();
  const t = content.services[slug];
  return (
    <>
      <JsonLd
        data={[
          buildBreadcrumbSchema([
            { name: content.about.back, path: `/${LOCALE}` },
            { name: t.label, path: `/${LOCALE}/services/${slug}` },
          ]),
        ]}
      />
      <ServicePage locale={LOCALE} service={service} />
    </>
  );
}
