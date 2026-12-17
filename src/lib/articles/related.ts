import { getArticleListing, type Lang, type ListedGuide } from "./index";

/**
 * Which guides go with which service: the links between the two halves of
 * the site. A service page names its guides under its summary, and a guide
 * names its services at its close. Guides are written in English and Arabic.
 */
const SERVICE_GUIDES: Record<string, string[]> = {
  "high-converting-websites": ["search-visibility-checklist"],
  "custom-intelligent-chatbots": ["ai-in-lebanon", "ai-for-restaurants-lebanon"],
  "business-process-automation": ["ai-for-clinics-lebanon", "ai-for-real-estate-lebanon"],
  "custom-software-development": ["how-to-choose-ai-solutions-provider-lebanon"],
  seo: ["seo-aeo-geo-explained", "get-recommended-by-chatgpt-and-ai-search"],
  "custom-system-architectures": ["how-to-choose-ai-solutions-provider-lebanon"],
};

const GUIDE_SERVICES: Record<string, string[]> = {
  "ai-in-lebanon": ["custom-intelligent-chatbots", "business-process-automation"],
  "how-to-choose-ai-solutions-provider-lebanon": ["custom-intelligent-chatbots", "custom-software-development", "custom-system-architectures"],
  "ai-for-restaurants-lebanon": ["custom-intelligent-chatbots", "business-process-automation"],
  "ai-for-clinics-lebanon": ["custom-intelligent-chatbots", "business-process-automation"],
  "ai-for-real-estate-lebanon": ["custom-intelligent-chatbots", "business-process-automation"],
  "seo-aeo-geo-explained": ["seo"],
  "get-recommended-by-chatgpt-and-ai-search": ["seo"],
  "search-visibility-checklist": ["seo", "high-converting-websites"],
};

/** The guides that go with a service, most relevant first. */
export function guidesForService(slug: string, lang: Lang): ListedGuide[] {
  const all = getArticleListing(lang);
  return (SERVICE_GUIDES[slug] ?? []).flatMap((guide) => all.filter((item) => item.slug === guide));
}

/** The slugs of the services a guide is about. */
export function servicesForGuide(slug: string): string[] {
  return GUIDE_SERVICES[slug] ?? [];
}
