import { getArticleListing } from "@/lib/articles";
import { SERVICES } from "@/lib/services/data";
import { PRICE_GROUPS } from "@/lib/pricing/data";
import type { Lang } from "@/lib/i18n/routes";
import { OS_APPS, type AppGlyph } from "./apps";

/** One thing the command bar can open. Built on the server, so the browser
 *  gets titles and links only, never the guides' full text. */
export type CommandEntry = {
  kind: "app" | "service" | "guide" | "price";
  title: string;
  hint: string;
  href: string;
  glyph: AppGlyph;
  /** Lower-case text the query is matched against. */
  terms: string;
};

const KIND_HINT: Record<Lang, Record<CommandEntry["kind"], string>> = {
  en: { app: "App", service: "Service", guide: "Guide", price: "Prices" },
  ar: { app: "تطبيق", service: "خدمة", guide: "دليل", price: "الأسعار" },
  fr: { app: "App", service: "Service", guide: "Guide", price: "Tarifs" },
};

export function buildCommandIndex(lang: Lang): CommandEntry[] {
  const hint = KIND_HINT[lang];
  const apps: CommandEntry[] = OS_APPS.filter((app) => app.id !== "assistant").map((app) => ({
    kind: "app",
    title: app.label[lang],
    hint: hint.app,
    href: app.href,
    glyph: app.glyph,
    terms: [app.label.en, app.label[lang], ...app.keywords].join(" ").toLowerCase(),
  }));

  const services: CommandEntry[] = SERVICES.map((service) => ({
    kind: "service",
    title: service.nav.label,
    hint: service.nav.tagline,
    href: `/services/${service.slug}`,
    glyph: "services",
    terms: [service.nav.label, service.nav.tagline, service.description, ...service.detail.highlights]
      .join(" ")
      .toLowerCase(),
  }));

  const prices: CommandEntry[] = PRICE_GROUPS.map((group) => ({
    kind: "price",
    title: `${group.title}: ${group.plans.map((plan) => plan.price).join(" · ")}`,
    hint: hint.price,
    href: "/pricing",
    glyph: "pricing",
    terms: [group.title, group.intro, "price cost how much", ...group.plans.map((plan) => plan.name)]
      .join(" ")
      .toLowerCase(),
  }));

  const guides: CommandEntry[] = getArticleListing(lang === "ar" ? "ar" : "en").map((guide) => ({
    kind: "guide",
    title: guide.title,
    hint: `${hint.guide} · ${guide.readingTime}`,
    href: guide.href,
    glyph: "guides",
    terms: `${guide.title} ${guide.description}`.toLowerCase(),
  }));

  return [...apps, ...services, ...prices, ...guides];
}

/** Ranks entries for a query: every word must appear; titles count double. */
export function searchCommands(index: CommandEntry[], query: string, limit = 6): CommandEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word.length > 1);
  if (words.length === 0) return [];
  return index
    .map((entry) => {
      const title = entry.title.toLowerCase();
      let score = 0;
      for (const word of words) {
        if (title.includes(word)) score += 2;
        else if (entry.terms.includes(word)) score += 1;
      }
      return { entry, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry);
}
