import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { WorkPage } from "@/components/work/WorkPage";
import { WORK_COPY, WORK_PATH } from "@/lib/projects/work";
import { buildBreadcrumbSchema } from "@/lib/seo/json-ld";
import { absoluteUrl, createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-static";

const t = WORK_COPY.ar;

export const metadata: Metadata = createPageMetadata({
  title: t.metaTitle,
  description: t.metaDescription,
  path: WORK_PATH.ar,
  locale: "ar_LB",
  languages: {
    en: absoluteUrl(WORK_PATH.en),
    ar: absoluteUrl(WORK_PATH.ar),
    "x-default": absoluteUrl(WORK_PATH.en),
  },
});

export default function Page() {
  return (
    <>
      <JsonLd
        data={[
          buildBreadcrumbSchema([
            { name: "الرئيسية", path: "/ar" },
            { name: t.eyebrow, path: WORK_PATH.ar },
          ]),
        ]}
      />
      <WorkPage lang="ar" />
    </>
  );
}
