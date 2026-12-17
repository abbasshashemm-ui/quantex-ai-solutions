import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServicePage as ServiceBody } from "@/components/services/ServicePage";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl, createPageMetadata, serviceDescription } from "@/lib/seo/metadata";
import {
  buildBreadcrumbSchema,
  buildServiceSchema,
} from "@/lib/seo/json-ld";
import { getAllServiceSlugs, getServiceBySlug } from "@/lib/services/data";

type ServicePageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamic = "force-static";

export function generateStaticParams() {
  return getAllServiceSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: ServicePageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = getServiceBySlug(slug);

  if (!service) {
    return { title: "Service not found" };
  }

  return createPageMetadata({
    title: `${service.nav.label}: ${service.nav.tagline}`,
    description: serviceDescription(service.description, service.detail.highlights),
    path: `/services/${service.slug}`,
    languages: {
      en: absoluteUrl(`/services/${service.slug}`),
      ar: absoluteUrl(`/ar/services/${service.slug}`),
      fr: absoluteUrl(`/fr/services/${service.slug}`),
      "x-default": absoluteUrl(`/services/${service.slug}`),
    },
    keywords: [
      service.nav.label,
      service.nav.tagline,
      "Quantex",
    ],
  });
}

export default async function ServicePage({ params }: ServicePageProps) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);

  if (!service) {
    notFound();
  }

  return (
    <>
      <JsonLd
        data={[
          buildServiceSchema(service),
          buildBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Solutions", path: "/#solutions" },
            {
              name: service.nav.label,
              path: `/services/${service.slug}`,
            },
          ]),
        ]}
      />
      <ServiceBody locale="en" service={service} />
    </>
  );
}
