import { getArticles } from "@/lib/articles";
import { getLocaleContent } from "@/lib/i18n";
import { SERVICES } from "@/lib/services/data";
import { AI_ARTICLE, AI_ARTICLE_PATH } from "@/lib/site/ai-in-lebanon";
import { PLATFORM, PLATFORM_PATH } from "@/lib/projects/platform";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/site";

export type OgPage = { eyebrow: string; title: string };

export function ogKeyFromPath(path: string): string {
  return path.replace(/^\/+|\/+$/g, "").replace(/\//g, "-") || "home";
}

function buildPages(): Record<string, OgPage> {
  const pages: Record<string, OgPage> = {
    home: { eyebrow: "Beirut · AI studio", title: "Websites and AI assistants that win customers" },
    pricing: { eyebrow: "Pricing", title: "Clear prices for websites, SEO and AI assistants" },
    "site-check": { eyebrow: "Free tool", title: "Can customers and AI find your website?" },
    "ai-solutions": { eyebrow: "AI solutions", title: "AI solutions for businesses in Lebanon and worldwide" },
    "ai-solutions-lebanon": { eyebrow: "AI in Lebanon", title: "AI chatbots, automation and custom AI across Lebanon" },
    insights: { eyebrow: "Guides", title: "AI and search guides for your business" },
    about: { eyebrow: "About", title: "A Beirut studio you can message directly" },
    work: { eyebrow: "Work", title: "Work you can inspect" },
    contact: { eyebrow: "Contact", title: "Tell us what you need" },
    [ogKeyFromPath(PLATFORM_PATH)]: { eyebrow: "Flagship project", title: PLATFORM.title },
    [ogKeyFromPath(AI_ARTICLE_PATH)]: { eyebrow: "Guide", title: AI_ARTICLE.title },
  };
  for (const service of SERVICES) {
    pages[ogKeyFromPath(`/services/${service.slug}`)] = {
      eyebrow: "Service",
      title: service.nav.label,
    };
  }
  // The French pages: the same cards, in French. (Arabic pages keep the default card: the cards have no Arabic font.)
  const fr = getLocaleContent("fr");
  /** A page's title without the studio's name before or after it. */
  const plain = (title: string) => title.split(" | ").find((part) => !/^quantex$/i.test(part.trim())) ?? title;
  pages.fr = { eyebrow: "Beyrouth · Studio IA", title: plain(fr.home.metaTitle) };
  pages["fr-about"] = { eyebrow: "À propos", title: plain(fr.about.metaTitle) };
  for (const service of SERVICES) {
    const label = fr.services[service.slug]?.label;
    if (label) pages[ogKeyFromPath(`/fr/services/${service.slug}`)] = { eyebrow: "Service", title: label };
  }
  for (const article of getArticles("en")) {
    pages[ogKeyFromPath(`/insights/${article.slug}`)] = {
      eyebrow: "Guide",
      title: article.title,
    };
  }
  return pages;
}

let cache: Record<string, OgPage> | undefined;
export function getOgPages(): Record<string, OgPage> {
  return (cache ??= buildPages());
}

/** Share image for an English or French page path, or the default image if none. */
export function ogImageForPath(path: string): string {
  const key = ogKeyFromPath(path);
  return getOgPages()[key] ? `/og/${key}` : DEFAULT_OG_IMAGE;
}
