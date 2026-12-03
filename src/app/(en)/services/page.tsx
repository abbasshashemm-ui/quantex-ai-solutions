import { ServicesPage as ServicesSheet } from "@/components/sheet/pages/ServicesPage";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-static";

export const metadata = createPageMetadata({
  title: "Services",
  description:
    "Websites, AI assistants, automation, custom software, search visibility and system design from Quantex, a Beirut studio.",
  path: "/services",
  keywords: ["web development Lebanon", "AI chatbots Beirut", "business automation Lebanon"],
});

export default function ServicesPage() {
  return <ServicesSheet />;
}
