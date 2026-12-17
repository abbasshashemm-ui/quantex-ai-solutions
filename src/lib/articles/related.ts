import { getArticleListing, type Lang, type ListedGuide } from "./index";

/**
 * Which guides go with which service: the links between the two halves of
 * the site. A service page names its guides under its summary, and a guide
 * names its services at its close. Guides are written in English and Arabic.
 */
const SERVICE_GUIDES: Record<string, string[]> = {
  "high-converting-websites": ["search-visibility-checklist"],
  "custom-intelligent-chatbots": ["whatsapp-ai-assistant-cost", "ai-in-lebanon", "ai-for-restaurants-lebanon"],
  "business-process-automation": ["ai-document-processing", "ai-for-clinics-lebanon", "ai-for-real-estate-lebanon"],
  "custom-software-development": ["on-premises-ai-guide", "ai-drawing-compliance-checks", "why-our-ai-never-decides"],
  seo: ["seo-aeo-geo-explained", "get-recommended-by-chatgpt-and-ai-search"],
  "custom-system-architectures": ["two-week-ai-pilot", "how-to-choose-ai-solutions-provider-lebanon"],
};

const GUIDE_SERVICES: Record<string, string[]> = {
  "on-premises-ai-guide": ["custom-software-development", "custom-system-architectures"],
  "ai-drawing-compliance-checks": ["custom-software-development"],
  "ai-document-processing": ["business-process-automation", "custom-software-development"],
  "why-our-ai-never-decides": ["custom-software-development", "business-process-automation"],
  "two-week-ai-pilot": ["custom-system-architectures", "business-process-automation"],
  "whatsapp-ai-assistant-cost": ["custom-intelligent-chatbots"],
  "ai-in-lebanon": ["custom-intelligent-chatbots", "business-process-automation"],
  "how-to-choose-ai-solutions-provider-lebanon": ["custom-intelligent-chatbots", "custom-software-development", "custom-system-architectures"],
  "ai-for-restaurants-lebanon": ["custom-intelligent-chatbots", "business-process-automation"],
  "ai-for-clinics-lebanon": ["custom-intelligent-chatbots", "business-process-automation"],
  "ai-for-real-estate-lebanon": ["custom-intelligent-chatbots", "business-process-automation"],
  "seo-aeo-geo-explained": ["seo"],
  "get-recommended-by-chatgpt-and-ai-search": ["seo"],
  "search-visibility-checklist": ["seo", "high-converting-websites"],
};

/** The guides a guide points its reader to next: listed first under "More guides". */
const GUIDE_NEXT: Record<string, string[]> = {
  "on-premises-ai-guide": ["why-our-ai-never-decides", "ai-document-processing"],
  "ai-drawing-compliance-checks": ["on-premises-ai-guide", "two-week-ai-pilot"],
  "ai-document-processing": ["on-premises-ai-guide", "two-week-ai-pilot"],
  "why-our-ai-never-decides": ["on-premises-ai-guide", "ai-drawing-compliance-checks"],
  "two-week-ai-pilot": ["ai-document-processing", "how-to-choose-ai-solutions-provider-lebanon"],
  "whatsapp-ai-assistant-cost": ["ai-for-restaurants-lebanon", "how-to-choose-ai-solutions-provider-lebanon"],
  "ai-for-restaurants-lebanon": ["whatsapp-ai-assistant-cost"],
  "how-to-choose-ai-solutions-provider-lebanon": ["two-week-ai-pilot"],
};

/** Every other guide, the ones this guide points to first. */
export function guidesAfter(slug: string, lang: Lang): ListedGuide[] {
  const others = getArticleListing(lang).filter((item) => item.slug !== slug);
  const next = GUIDE_NEXT[slug] ?? [];
  return [...next.flatMap((guide) => others.filter((item) => item.slug === guide)), ...others.filter((item) => !next.includes(item.slug))];
}

/** The guides that go with a service, most relevant first. */
export function guidesForService(slug: string, lang: Lang): ListedGuide[] {
  const all = getArticleListing(lang);
  return (SERVICE_GUIDES[slug] ?? []).flatMap((guide) => all.filter((item) => item.slug === guide));
}

/** The slugs of the services a guide is about. */
export function servicesForGuide(slug: string): string[] {
  return GUIDE_SERVICES[slug] ?? [];
}
