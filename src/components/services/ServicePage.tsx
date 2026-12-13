import type { ComponentType } from "react";
import { LocalizedServiceDetail } from "@/components/sections/LocalizedServiceDetail";
import { ServiceDetailSection } from "@/components/sections/ServiceDetailSection";
import { getServiceCopy, type PageLocale, type ServiceCopy } from "@/lib/services/copy";
import type { Service } from "@/lib/services/data";
import { AutomationPage } from "./automation/AutomationPage";
import { ChatbotsPage } from "./chatbots/ChatbotsPage";
import { SeoPage } from "./seo/SeoPage";
import { SoftwarePage } from "./software/SoftwarePage";
import { SystemsPage } from "./systems/SystemsPage";

/** Services with a page of their own, in every language. The rest use the shared service page. */
const OWN_PAGES: Record<string, ComponentType<{ copy: ServiceCopy }>> = {
  "business-process-automation": AutomationPage,
  "custom-intelligent-chatbots": ChatbotsPage,
  "custom-software-development": SoftwarePage,
  seo: SeoPage,
  "custom-system-architectures": SystemsPage,
};

export function ServicePage({ locale, service }: { locale: PageLocale; service: Service }) {
  const Own = OWN_PAGES[service.slug];
  const copy = Own ? getServiceCopy(locale, service.slug) : undefined;
  if (Own && copy) return <Own copy={copy} />;
  return locale === "en" ? <ServiceDetailSection service={service} /> : <LocalizedServiceDetail locale={locale} service={service} />;
}
