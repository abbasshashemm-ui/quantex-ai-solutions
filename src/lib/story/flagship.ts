import type { Locale } from "@/lib/i18n/types";

/**
 * The home page's flagship section: the platform that checks drawings, told
 * beside a drawing being checked. The client is confidential and not named.
 * The readout's parts and figures are an illustration of how a check reads,
 * not results from the project, and the section says so.
 */
export type FlagshipCopy = {
  eyebrow: string;
  status: string;
  /** [plain, emphasised]: the second part is set in chrome italic. */
  title: readonly [string, string];
  body: string;
  more: string;
  /** One line for each part of the drawing, in the order the scene checks them: what is measured, and what was found. */
  checks: readonly { part: string; found: string }[];
  pass: string;
  /** The verdict where the drawing does not show what the rule needs. */
  unproven: string;
  asks: string;
  caption: string;
};

const en: FlagshipCopy = {
  eyebrow: "Flagship",
  status: "In development",
  title: ["30 to 50 drawings. 92 rules. ", "Every finding shown on the sheet."],
  body: "We are building a platform that checks drawing packages against planning and building regulations. It measures each part, cites the clause, and leaves the final call to a person. It runs entirely inside the client's building.",
  more: "Read the case study",
  checks: [
    { part: "Setback", found: "3.00 m" },
    { part: "Parking bay", found: "2.50 m" },
    { part: "Corridor", found: "1.50 m" },
    { part: "Stair width", found: "1.20 m" },
    { part: "Room use", found: "No label" },
  ],
  pass: "Pass",
  unproven: "Cannot verify",
  asks: "A person decides",
  caption: "A drawing being checked, part by part. Sample figures.",
};

const ar: FlagshipCopy = {
  eyebrow: "المشروع الرئيسي",
  status: "قيد التطوير",
  title: ["من 30 إلى 50 مخططاً. 92 قاعدة. ", "وكل ملاحظة ظاهرة على اللوحة."],
  body: "نبني منصة تفحص حزم المخططات مقابل أنظمة التخطيط والبناء. تقيس كل جزء، وتذكر البند، وتترك القرار النهائي لشخص. وتعمل كلها داخل مبنى العميل.",
  more: "اقرأ دراسة الحالة",
  checks: [
    { part: "الارتداد", found: "3.00 m" },
    { part: "موقف السيارة", found: "2.50 m" },
    { part: "الممر", found: "1.50 m" },
    { part: "عرض الدرج", found: "1.20 m" },
    { part: "استخدام الغرفة", found: "بلا تسمية" },
  ],
  pass: "مطابق",
  unproven: "تعذّر التحقق",
  asks: "القرار لشخص",
  caption: "مخطط قيد التدقيق، جزءاً جزءاً. أرقام للتوضيح.",
};

const fr: FlagshipCopy = {
  eyebrow: "Projet phare",
  status: "En développement",
  title: ["30 à 50 plans. 92 règles. ", "Chaque constat montré sur la planche."],
  body: "Nous construisons une plateforme qui vérifie des dossiers de plans par rapport aux règles d'urbanisme et de construction. Elle mesure chaque élément, cite l'article et laisse la décision finale à une personne. Elle fonctionne entièrement dans les locaux du client.",
  more: "Lire l'étude de cas",
  checks: [
    { part: "Recul", found: "3,00 m" },
    { part: "Place de parking", found: "2,50 m" },
    { part: "Couloir", found: "1,50 m" },
    { part: "Largeur d'escalier", found: "1,20 m" },
    { part: "Usage de la pièce", found: "Sans libellé" },
  ],
  pass: "Conforme",
  unproven: "Non vérifiable",
  asks: "Une personne décide",
  caption: "Un plan en cours de vérification, élément par élément. Chiffres d'exemple.",
};

const FLAGSHIP: Record<"en" | Locale, FlagshipCopy> = { en, ar, fr };

export function getFlagshipCopy(lang: "en" | Locale): FlagshipCopy {
  return FLAGSHIP[lang];
}
