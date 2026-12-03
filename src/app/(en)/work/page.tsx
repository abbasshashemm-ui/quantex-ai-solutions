import { WorkPage as WorkSheet } from "@/components/sheet/pages/WorkPage";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-static";

export const metadata = createPageMetadata({
  title: "Work",
  description:
    "Websites and apps Quantex has shipped for businesses in Lebanon and the region, and the AI platform in progress.",
  path: "/work",
  keywords: ["web design portfolio Lebanon", "Quantex projects", "website examples Beirut"],
});

export default function WorkPage() {
  return <WorkSheet />;
}
