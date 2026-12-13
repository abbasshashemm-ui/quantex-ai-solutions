import type { PageLocale } from "@/lib/services/copy";

export type Role = "staff" | "customer" | "admin";
export type Risk = "runout" | "mistake";
export type Measure = "sales" | "value";
export type Device = "desktop" | "tablet" | "phone";

/** The sample application's stock at the start: how many of each item, and its price in dollars. */
export const STOCK: readonly { count: number; price: number }[] = [
  { count: 14, price: 32 },
  { count: 3, price: 9 },
  { count: 6, price: 140 },
  { count: 9, price: 45 },
];

/** At or under this many, an item is low. */
export const LOW = 3;

/**
 * The custom software page's own words: the questions it asks, and everything
 * the sample application says. The service's own words (its steps, what you
 * get) come from the copy every service page shares.
 */
type Words = {
  /** The three things the first step finds out, each a question with its answers. */
  who: { ask: string; options: Record<Role, string> };
  wrong: { ask: string; options: Record<Risk, string> };
  measure: { ask: string; options: Record<Measure, string> };
  shape: string;
  /** What takes the visitor on from each stop of the build, and from one thing they get to the next. */
  next: [prototype: string, build: string, cycle: string, launch: string, get: string];
  sketch: string;
  tested: string;
  testHint: string;
  /** The sketched screens that are not named by an answer. */
  screens: { list: string; roles: string };
  cycle: (now: number, all: number) => string;
  /** What to try at the end of each cycle. */
  hints: [string, string, string];
  sample: string;
  items: [string, string, string, string];
  stock: string;
  inStock: (count: number) => string;
  available: string;
  low: string;
  out: string;
  sell: string;
  order: string;
  add: string;
  today: string;
  sales: (count: number) => string;
  undo: string;
  orders: string;
  reorder: string;
  nothing: string;
  devices: Record<Device, string>;
  export: string;
  exported: string;
  guide: string;
  guideLines: [string, string, string];
  feature: string;
  count: (now: number, all: number) => string;
  proof: string;
  sampleNote: string;
  others: string;
};

export const WORDS: Record<PageLocale, Words> = {
  en: {
    who: { ask: "Who will use it?", options: { staff: "Staff", customer: "Customers", admin: "Administrators" } },
    wrong: { ask: "What could go wrong?", options: { runout: "An item runs out", mistake: "A sale is entered by mistake" } },
    measure: { ask: "How will success be measured?", options: { sales: "Sales today", value: "Value of stock" } },
    shape: "Your answers shape the next three stages",
    next: ["Prototype it", "Build it", "Next cycle", "Launch it", "Next"],
    sketch: "Sketch",
    tested: "Tested",
    testHint: "Open a sketch to mark it tested",
    screens: { list: "Stock list", roles: "Who sees what" },
    cycle: (now, all) => `Cycle ${now} of ${all}`,
    hints: ["Try it: sell an item and the stock goes down", "Try it: every sale adds to the figure", "Try it: change who is using it"],
    sample: "Sample data",
    items: ["Laptop stand", "USB-C cable", "24-inch monitor", "Keyboard"],
    stock: "Stock",
    inStock: (count) => `${count} in stock`,
    available: "Available",
    low: "Low",
    out: "Out",
    sell: "Sell 1",
    order: "Order 1",
    add: "Add 5",
    today: "Today",
    sales: (count) => `${count} ${count === 1 ? "sale" : "sales"}`,
    undo: "Undo last sale",
    orders: "Your orders",
    reorder: "To reorder",
    nothing: "Nothing to reorder",
    devices: { desktop: "Desktop", tablet: "Tablet", phone: "Phone" },
    export: "Export",
    exported: "Saved",
    guide: "Guide",
    guideLines: [
      "Sell 1 records a sale and lowers the stock.",
      "Export saves the day's sales as a file for a spreadsheet.",
      "The device control shows the same app at each screen size.",
    ],
    feature: "New feature",
    count: (now, all) => `${now} of ${all}`,
    proof: "That one was a sample. This one is real.",
    sampleNote: "Shown with sample data",
    others: "Other services",
  },
  ar: {
    who: { ask: "من سيستخدمه؟", options: { staff: "الموظفون", customer: "العملاء", admin: "المدراء" } },
    wrong: { ask: "ما الذي قد يسوء؟", options: { runout: "نفاد صنف من المخزون", mistake: "تسجيل عملية بيع بالخطأ" } },
    measure: { ask: "كيف يُقاس النجاح؟", options: { sales: "مبيعات اليوم", value: "قيمة المخزون" } },
    shape: "إجاباتك تحدّد شكل المراحل الثلاث التالية",
    next: ["إلى النموذج الأولي", "إلى البناء", "الدورة التالية", "إلى الإطلاق", "التالي"],
    sketch: "مخطط أولي",
    tested: "تم اختباره",
    testHint: "افتح مخططاً لتعليمه كمُختبَر",
    screens: { list: "قائمة المخزون", roles: "من يرى ماذا" },
    cycle: (now, all) => `الدورة ${now} من ${all}`,
    hints: ["جرّب: بِع صنفاً وسينقص المخزون", "جرّب: كل عملية بيع تُضاف إلى الرقم", "جرّب: بدّل المستخدم"],
    sample: "بيانات تجريبية",
    items: ["حامل حاسوب محمول", "كابل USB-C", "شاشة 24 بوصة", "لوحة مفاتيح"],
    stock: "المخزون",
    inStock: (count) => `${count} في المخزون`,
    available: "متوفر",
    low: "منخفض",
    out: "نفد",
    sell: "بِع 1",
    order: "اطلب 1",
    add: "أضف 5",
    today: "اليوم",
    sales: (count) => `عمليات البيع: ${count}`,
    undo: "تراجع عن آخر عملية بيع",
    orders: "طلباتك",
    reorder: "يحتاج إعادة طلب",
    nothing: "لا شيء يحتاج إعادة طلب",
    devices: { desktop: "حاسوب", tablet: "لوحي", phone: "هاتف" },
    export: "تصدير",
    exported: "تم الحفظ",
    guide: "الدليل",
    guideLines: [
      "«بِع 1» يسجّل عملية بيع وينقص المخزون.",
      "«تصدير» يحفظ مبيعات اليوم في ملف لجدول بيانات.",
      "زر الأجهزة يعرض التطبيق نفسه بكل مقاس شاشة.",
    ],
    feature: "ميزة جديدة",
    count: (now, all) => `${now} من ${all}`,
    proof: "ذاك كان نموذجاً. وهذا تطبيق حقيقي.",
    sampleNote: "معروض ببيانات تجريبية",
    others: "خدمات أخرى",
  },
  fr: {
    who: { ask: "Qui va l'utiliser ?", options: { staff: "Le personnel", customer: "Les clients", admin: "Les administrateurs" } },
    wrong: { ask: "Qu'est-ce qui pourrait mal tourner ?", options: { runout: "Un article tombe en rupture", mistake: "Une vente est saisie par erreur" } },
    measure: { ask: "Comment mesurer la réussite ?", options: { sales: "Ventes du jour", value: "Valeur du stock" } },
    shape: "Vos réponses façonnent les trois étapes suivantes",
    next: ["Prototyper", "Construire", "Cycle suivant", "Lancer", "Suivant"],
    sketch: "Esquisse",
    tested: "Testé",
    testHint: "Ouvrez une esquisse pour la marquer testée",
    screens: { list: "Liste du stock", roles: "Qui voit quoi" },
    cycle: (now, all) => `Cycle ${now} sur ${all}`,
    hints: ["Essayez : vendez un article, le stock baisse", "Essayez : chaque vente s'ajoute au chiffre", "Essayez : changez d'utilisateur"],
    sample: "Données d'exemple",
    items: ["Support d'ordinateur", "Câble USB-C", "Écran 24 pouces", "Clavier"],
    stock: "Stock",
    inStock: (count) => `${count} en stock`,
    available: "Disponible",
    low: "Bas",
    out: "Épuisé",
    sell: "Vendre 1",
    order: "Commander 1",
    add: "Ajouter 5",
    today: "Aujourd'hui",
    sales: (count) => `${count} ${count === 1 ? "vente" : "ventes"}`,
    undo: "Annuler la dernière vente",
    orders: "Vos commandes",
    reorder: "À réapprovisionner",
    nothing: "Rien à réapprovisionner",
    devices: { desktop: "Ordinateur", tablet: "Tablette", phone: "Téléphone" },
    export: "Exporter",
    exported: "Enregistré",
    guide: "Guide",
    guideLines: [
      "« Vendre 1 » enregistre une vente et baisse le stock.",
      "« Exporter » enregistre les ventes du jour dans un fichier pour tableur.",
      "Le sélecteur d'appareil montre la même application à chaque taille d'écran.",
    ],
    feature: "Nouvelle fonction",
    count: (now, all) => `${now} sur ${all}`,
    proof: "Celle-là était un exemple. Celle-ci est réelle.",
    sampleNote: "Présentée avec des données d'exemple",
    others: "Autres services",
  },
};
