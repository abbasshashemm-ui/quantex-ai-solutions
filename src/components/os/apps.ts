import type { Lang } from "@/lib/i18n/routes";

/**
 * The apps of Quantex OS. Each one is a real page with its own URL; the shell
 * opens it as a window. `match` decides which app a pathname belongs to, so
 * the window can show the right title and the dock the right light.
 */
export type AppId =
  | "work"
  | "services"
  | "assistant"
  | "pricing"
  | "guides"
  | "about"
  | "contact"
  | "site-check"
  | "ai"
  | "legal";

export type AppGlyph =
  | "work"
  | "services"
  | "assistant"
  | "pricing"
  | "guides"
  | "about"
  | "contact"
  | "site-check"
  | "ai"
  | "legal";

export type OsApp = {
  id: AppId;
  /** English path; translated per language where a version exists. */
  href: string;
  /** In the dock. Legal and AI pages are reached from menus, not the dock. */
  dock: boolean;
  glyph: AppGlyph;
  label: Record<Lang, string>;
  /** Words a visitor might type in the command bar to open it. */
  keywords: string[];
  match: (base: string) => boolean;
};

export const OS_APPS: OsApp[] = [
  {
    id: "work",
    href: "/work",
    dock: true,
    glyph: "work",
    label: { en: "Work", ar: "أعمالنا", fr: "Réalisations" },
    keywords: ["work", "projects", "portfolio", "clients", "case", "examples", "shipped"],
    match: (base) => base === "/work" || base.startsWith("/work/"),
  },
  {
    id: "services",
    href: "/services",
    dock: true,
    glyph: "services",
    label: { en: "Services", ar: "الخدمات", fr: "Services" },
    keywords: ["services", "solutions", "website", "chatbot", "automation", "software", "seo", "build"],
    match: (base) => base === "/services" || base.startsWith("/services/"),
  },
  {
    id: "assistant",
    href: "/#assistant",
    dock: true,
    glyph: "assistant",
    label: { en: "Assistant", ar: "المساعد", fr: "Assistant" },
    keywords: ["ask", "chat", "assistant", "ai", "help", "question"],
    match: () => false,
  },
  {
    id: "pricing",
    href: "/pricing",
    dock: true,
    glyph: "pricing",
    label: { en: "Prices", ar: "الأسعار", fr: "Tarifs" },
    keywords: ["price", "prices", "pricing", "cost", "budget", "quote", "how much", "plans"],
    match: (base) => base === "/pricing",
  },
  {
    id: "guides",
    href: "/insights",
    dock: true,
    glyph: "guides",
    label: { en: "Guides", ar: "الأدلة", fr: "Guides" },
    keywords: ["guides", "articles", "blog", "read", "insights", "learn"],
    match: (base) => base === "/insights" || base.startsWith("/insights/"),
  },
  {
    id: "site-check",
    href: "/site-check",
    dock: true,
    glyph: "site-check",
    label: { en: "Site check", ar: "فحص الموقع", fr: "Analyse" },
    keywords: ["site check", "audit", "speed", "test my site", "check", "score"],
    match: (base) => base === "/site-check",
  },
  {
    id: "about",
    href: "/about",
    dock: true,
    glyph: "about",
    label: { en: "About", ar: "من نحن", fr: "À propos" },
    keywords: ["about", "team", "founder", "who", "story", "abbas"],
    match: (base) => base === "/about",
  },
  {
    id: "contact",
    href: "/contact",
    dock: true,
    glyph: "contact",
    label: { en: "Contact", ar: "تواصل", fr: "Contact" },
    keywords: ["contact", "email", "phone", "whatsapp", "call", "meeting", "start", "hire"],
    match: (base) => base === "/contact",
  },
  {
    id: "ai",
    href: "/ai-solutions",
    dock: false,
    glyph: "ai",
    label: { en: "AI Solutions", ar: "حلول الذكاء الاصطناعي", fr: "Solutions IA" },
    keywords: ["ai solutions", "artificial intelligence", "lebanon", "ai in lebanon"],
    match: (base) => base === "/ai-solutions" || base === "/ai-solutions-lebanon",
  },
  {
    id: "legal",
    href: "/privacy",
    dock: false,
    glyph: "legal",
    label: { en: "Legal", ar: "قانوني", fr: "Mentions" },
    keywords: ["privacy", "terms", "legal"],
    match: (base) => base === "/privacy" || base === "/terms",
  },
];

export function appForPath(base: string): OsApp | null {
  return OS_APPS.find((app) => app.match(base)) ?? null;
}

/**
 * True for the desktop itself. The Arabic and French home pages open as
 * windows until their desktops are written.
 */
export function isDesktopPath(pathname: string): boolean {
  return pathname === "/";
}
