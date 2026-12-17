import { getLocaleContent, localePath } from "@/lib/i18n";
import type { LocalizedService, ServiceUi } from "@/lib/i18n/types";
import { getServiceBySlug } from "./data";

export type PageLocale = "en" | "ar" | "fr";

const EN_UI: ServiceUi = {
  allServices: "All services",
  eyebrow: "Services",
  inShort: "In short",
  inPlainWords: "In plain words",
  whatYouGet: "What you get",
  howItWorks: "How it works",
  whatElse: "What else do we offer?",
  scopedTitle: "Scoped per project",
  getQuote: "Get a quote",
  readyTitle: "Ready to start?",
  readyLead: "Tell us what you need. We will reply within 24 hours with a practical plan and a realistic first step.",
  startProject: "Start a project",
  whatsapp: "Message us on WhatsApp",
  bookCall: "Book a 15-minute call",
  pricingTitle: "Pricing",
  seePricing: "See all pricing",
  facts: [
    { label: "Ownership", value: "Yours" },
    { label: "Replies", value: "Within 24h" },
    { label: "Contact", value: "Direct" },
  ],
  aboutLink: { label: "About the studio", tagline: "Who builds this" },
  contactLink: { label: "Start a project", tagline: "Tell us what you need" },
};

/** Booking message for the 15-minute call, by language. */
export const BOOK_MESSAGE: Record<PageLocale, string | undefined> = {
  en: undefined,
  ar: "مرحباً كوانتكس، أود حجز مكالمة مدتها 15 دقيقة.",
  fr: "Bonjour QUANTEX, je souhaite réserver un appel de 15 minutes.",
};

/** One service's words and the service pages' shared words, in one language. */
export type ServiceCopy = {
  locale: PageLocale;
  dir: "ltr" | "rtl";
  htmlLang: string;
  t: LocalizedService;
  ui: ServiceUi;
  /** A site path in this language. */
  path: (p: string) => string;
  /** Another service's name and tagline in this language. */
  other: (slug: string) => { label: string; tagline: string } | undefined;
};

export function getServiceCopy(locale: PageLocale, slug: string): ServiceCopy | undefined {
  const service = getServiceBySlug(slug);
  if (!service) return undefined;
  if (locale === "en") {
    const fromEnglish = (s: NonNullable<ReturnType<typeof getServiceBySlug>>): LocalizedService => ({
      label: s.nav.label,
      tagline: s.nav.tagline,
      seoTitle: s.seoTitle,
      seoDescription: s.seoDescription,
      close: s.close,
      description: s.description,
      overview: s.overview,
      highlights: s.detail.highlights,
      deliverables: s.detail.deliverables,
      steps: s.detail.processSteps,
    });
    return {
      locale,
      dir: "ltr",
      htmlLang: "en",
      t: fromEnglish(service),
      ui: EN_UI,
      path: (p) => p,
      other: (s) => {
        const found = getServiceBySlug(s);
        return found ? { label: found.nav.label, tagline: found.nav.tagline } : undefined;
      },
    };
  }
  const c = getLocaleContent(locale);
  const t = c.services[slug];
  if (!t) return undefined;
  return {
    locale,
    dir: c.dir,
    htmlLang: c.htmlLang,
    t,
    ui: c.serviceUi,
    path: (p) => localePath(locale, p),
    other: (s) => c.services[s],
  };
}
