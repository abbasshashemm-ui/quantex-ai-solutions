import type { Locale } from "@/lib/i18n/types";

/**
 * The evidence under each chapter of the home story: short lines of fact, set
 * like the readouts. Every line here is already published elsewhere on the
 * site (the pricing page, the about page, the AI solutions page); nothing is
 * claimed here first. A chapter with no line yet shows none.
 *
 * To add a figure from a project (a speed score, a reply time, hours saved),
 * add a line to that layer here, in all three languages, once it can be shown.
 */
export type ProofLine =
  /** Plain text, with an optional part that always reads left to right (a price). */
  | { text: string; ltr?: string; after?: string; href?: string }
  /** How fast this page drew on the visitor's own connection, measured in their browser. */
  | { live: "paint"; text: string };

export type StoryProof = {
  /** By service slug. */
  layers: Record<string, readonly ProofLine[]>;
  start: readonly ProofLine[];
};

const en: StoryProof = {
  layers: {
    "high-converting-websites": [
      { text: "From ", ltr: "$700" },
      { text: "You own the site, the code and the domain" },
      { live: "paint", text: "This page: drawn in {s} s on your connection" },
    ],
    seo: [
      { text: "From ", ltr: "$250", after: " a month" },
      { text: "Check your site now", href: "/site-check" },
    ],
    "custom-software-development": [{ text: "100% yours: code, domain, accounts" }],
    "custom-intelligent-chatbots": [
      { text: "Arabic · French · English" },
      { text: "Website and WhatsApp, around the clock" },
      { text: "From ", ltr: "$120", after: " a month" },
    ],
  },
  start: [{ text: "10+ paying clients" }, { text: "A reply within 24 hours" }],
};

const ar: StoryProof = {
  layers: {
    "high-converting-websites": [
      { text: "ابتداءً من ", ltr: "$700" },
      { text: "الموقع والكود والنطاق ملكك" },
      { live: "paint", text: "هذه الصفحة: رُسمت في {s} ث على اتصالك" },
    ],
    seo: [
      { text: "ابتداءً من ", ltr: "$250", after: " شهرياً" },
      { text: "افحص موقعك الآن", href: "/site-check" },
    ],
    "custom-software-development": [{ text: "ملكك بالكامل: الكود والنطاق والحسابات" }],
    "custom-intelligent-chatbots": [
      { text: "العربية · الفرنسية · الإنجليزية" },
      { text: "على موقعك وواتساب، على مدار الساعة" },
      { text: "ابتداءً من ", ltr: "$120", after: " شهرياً" },
    ],
  },
  start: [{ text: "أكثر من 10 عملاء يدفعون" }, { text: "رد خلال 24 ساعة" }],
};

const fr: StoryProof = {
  layers: {
    "high-converting-websites": [
      { text: "À partir de ", ltr: "700 $" },
      { text: "Le site, le code et le domaine sont à vous" },
      { live: "paint", text: "Cette page : affichée en {s} s sur votre connexion" },
    ],
    seo: [
      { text: "À partir de ", ltr: "250 $", after: " par mois" },
      { text: "Testez votre site", href: "/site-check" },
    ],
    "custom-software-development": [{ text: "100 % à vous : code, domaine, comptes" }],
    "custom-intelligent-chatbots": [
      { text: "Arabe · français · anglais" },
      { text: "Site web et WhatsApp, jour et nuit" },
      { text: "À partir de ", ltr: "120 $", after: " par mois" },
    ],
  },
  start: [{ text: "Plus de 10 clients payants" }, { text: "Une réponse sous 24 heures" }],
};

const PROOF: Record<"en" | Locale, StoryProof> = { en, ar, fr };

export function getStoryProof(lang: "en" | Locale): StoryProof {
  return PROOF[lang];
}
