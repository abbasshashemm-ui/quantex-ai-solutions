import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { WorkPage } from "@/components/work/WorkPage";
import { PLATFORM_PATH } from "@/lib/projects/platform";
import { FLAGSHIP_ID, getWorkProjects, WORK_COPY, WORK_PATH } from "@/lib/projects/work";
import { buildBreadcrumbSchema } from "@/lib/seo/json-ld";
import { absoluteUrl, createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-static";

const t = WORK_COPY.en;

export const metadata: Metadata = createPageMetadata({
  title: t.metaTitle,
  description: t.metaDescription,
  path: WORK_PATH.en,
  languages: {
    en: absoluteUrl(WORK_PATH.en),
    ar: absoluteUrl(WORK_PATH.ar),
    "x-default": absoluteUrl(WORK_PATH.en),
  },
  keywords: ["case studies", "portfolio", "client work"],
});

export default function Page() {
  const projects = getWorkProjects();
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "@id": `${absoluteUrl(WORK_PATH.en)}#page`,
            url: absoluteUrl(WORK_PATH.en),
            name: t.eyebrow,
            inLanguage: "en",
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: projects.length,
              itemListElement: projects.map((project, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: project.title,
                // A project's own address where it has a public one: its case study, or its live site.
                ...(project.id === FLAGSHIP_ID ? { url: absoluteUrl(PLATFORM_PATH) } : project.href ? { url: project.href } : {}),
              })),
            },
          },
          buildBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: t.eyebrow, path: WORK_PATH.en },
          ]),
        ]}
      />
      <WorkPage lang="en" />
    </>
  );
}
