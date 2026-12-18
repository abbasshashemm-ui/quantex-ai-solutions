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
};

const en: StoryProof = {
  layers: {
    "high-converting-websites": [
      { text: "From ", ltr: "$700" },
      { live: "paint", text: "This page: drawn in {s} s on your connection" },
    ],
    seo: [
      { text: "From ", ltr: "$250", after: " a month" },
      { text: "Check your site now", href: "/site-check" },
    ],
    "custom-software-development": [{ text: "You own the code" }],
    "business-process-automation": [{ text: "Fixed quote after we map the process" }],
    "custom-system-architectures": [{ text: "Written for managers and engineers" }],
    "custom-intelligent-chatbots": [{ text: "From ", ltr: "$120", after: " a month" }, { text: "Arabic · English · Arabizi" }],
  },
};

const ar: StoryProof = {
  layers: {
    "high-converting-websites": [
      { text: "ابتداءً من ", ltr: "$700" },
      { live: "paint", text: "هذه الصفحة: رُسمت في {s} ث على اتصالك" },
    ],
    seo: [
      { text: "ابتداءً من ", ltr: "$250", after: " شهرياً" },
      { text: "افحص موقعك الآن", href: "/site-check" },
    ],
    "custom-software-development": [{ text: "الكود ملكك" }],
    "business-process-automation": [{ text: "عرض سعر ثابت بعد أن نرسم العملية" }],
    "custom-system-architectures": [{ text: "مكتوبة للمديرين والمهندسين" }],
    "custom-intelligent-chatbots": [{ text: "ابتداءً من ", ltr: "$120", after: " شهرياً" }, { text: "العربية · الإنجليزية · العربيزي" }],
  },
};

const fr: StoryProof = {
  layers: {
    "high-converting-websites": [
      { text: "À partir de ", ltr: "700 $" },
      { live: "paint", text: "Cette page : affichée en {s} s sur votre connexion" },
    ],
    seo: [
      { text: "À partir de ", ltr: "250 $", after: " par mois" },
      { text: "Testez votre site", href: "/site-check" },
    ],
    "custom-software-development": [{ text: "Le code est à vous" }],
    "business-process-automation": [{ text: "Devis fixe après avoir cartographié le processus" }],
    "custom-system-architectures": [{ text: "Écrit pour les dirigeants et les ingénieurs" }],
    "custom-intelligent-chatbots": [{ text: "À partir de ", ltr: "120 $", after: " par mois" }, { text: "Arabe · anglais · arabizi" }],
  },
};

const PROOF: Record<"en" | Locale, StoryProof> = { en, ar, fr };

export function getStoryProof(lang: "en" | Locale): StoryProof {
  return PROOF[lang];
}
