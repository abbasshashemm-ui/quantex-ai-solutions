import type { Locale } from "@/lib/i18n/types";

/**
 * The words of the home page story: the chrome mark seen from above, turned
 * into a pyramid, split into the six services, and folded back into the mark.
 * A headline is [plain, emphasised]: the second part is set in chrome italic.
 *
 * Arabic and French are drafts written with the English; a native speaker
 * should read them before they are final.
 */
export type StoryLine = readonly [string, string];

export type StoryLayer = {
  /** Service slug, so the layer links to its page. */
  slug: string;
  name: string;
  title: StoryLine;
  body: string;
};

export type StoryCopy = {
  intro: { kicker: string; place: string; title: StoryLine; body: string };
  turn: { kicker: string; note: string; title: StoryLine; body: string };
  stack: { kicker: string; note: string; title: StoryLine };
  /** Base of the pyramid first. */
  layers: readonly StoryLayer[];
  start: {
    kicker: string;
    note: string;
    title: StoryLine;
    body: string;
    cta: string;
    whatsapp: string;
  };
  /** Read by screen readers in place of the moving sculpture. */
  sculptureLabel: string;
  /** Shown by the sculpture while it can be turned by hand. */
  turnHint: string;
  /** Read by screen readers once the sculpture can be turned from the keyboard. */
  turnKeys: string;
};

const en: StoryCopy = {
  intro: {
    kicker: "Quantex",
    place: "Beirut",
    title: ["It looks like ", "magic."],
    body: "Scroll, and we'll show you what it really is.",
  },
  turn: {
    kicker: "Turn it",
    note: "17 rings · 7.8%",
    title: ["And it's ", "engineering."],
    body: "Seventeen rings, one rule: every corner sits 7.8% along the edge of the ring before it. Seen from the side, the logo is a pyramid.",
  },
  stack: {
    kicker: "The stack",
    note: "6 layers",
    title: ["Six layers. Take one, or the ", "whole stack."],
  },
  layers: [
    {
      slug: "custom-system-architectures",
      name: "System design",
      title: ["A plan before a single line of code.", ""],
      body: "A clear plan for the technology behind your business, built to grow with you.",
    },
    {
      slug: "high-converting-websites",
      name: "Websites",
      title: ["Fast on the phone your customer ", "actually has."],
      body: "Fast, clear websites designed to turn visitors into enquiries.",
    },
    {
      slug: "seo",
      name: "SEO",
      title: ["Found by the people already ", "looking."],
      body: "We fix what holds your site back on Google, so the right customers can find you.",
    },
    {
      slug: "custom-software-development",
      name: "Custom software",
      title: ["Built around how you work.", ""],
      body: "Apps and portals shaped to the way your business already runs, not the other way round.",
    },
    {
      slug: "business-process-automation",
      name: "Automation",
      title: ["The repetitive work, ", "done for you."],
      body: "Repetitive tasks handled automatically, so your team's time goes to customers.",
    },
    {
      slug: "custom-intelligent-chatbots",
      name: "AI assistants",
      title: ["It doesn't chat. It ", "books the table."],
      body: "Assistants that know your business, answer customers on your website and WhatsApp, and hand over to you when a person is needed.",
    },
  ],
  start: {
    kicker: "Start",
    note: "Replies within 24 hours",
    title: ["If it works here, it works ", "anywhere."],
    body: "Websites, AI assistants and software, built in Beirut.",
    cta: "Start a project",
    whatsapp: "WhatsApp",
  },
  sculptureLabel:
    "The Quantex mark, seventeen nested chrome triangles, seen from above and then from the side as a pyramid of six layers, which closes back into one pyramid.",
  turnHint: "Drag to turn it",
  turnKeys: "Turn it with the left and right arrow keys.",
};

const ar: StoryCopy = {
  intro: {
    kicker: "كوانتكس",
    place: "بيروت",
    title: ["يبدو وكأنه ", "سحر."],
    body: "مرّر للأسفل، وسنريك حقيقته.",
  },
  turn: {
    kicker: "أدِره",
    note: "17 حلقة · 7.8%",
    title: ["لكنه ", "هندسة."],
    body: "سبع عشرة حلقة وقاعدة واحدة: كل زاوية تقع على بُعد 7.8% من طول ضلع الحلقة التي قبلها. ومن الجانب، الشعار هرم.",
  },
  stack: {
    kicker: "البنية",
    note: "6 طبقات",
    title: ["ست طبقات. خذ واحدة، أو ", "الهرم كاملاً."],
  },
  layers: [
    {
      slug: "custom-system-architectures",
      name: "تصميم الأنظمة",
      title: ["خطة قبل أول سطر من الكود.", ""],
      body: "خطة واضحة للتقنية التي تقوم عليها أعمالك، مبنية لتنمو معك.",
    },
    {
      slug: "high-converting-websites",
      name: "المواقع",
      title: ["سريع على الهاتف الذي ", "يحمله عميلك فعلاً."],
      body: "مواقع سريعة وواضحة، مصممة لتحويل الزوار إلى طلبات.",
    },
    {
      slug: "seo",
      name: "تحسين الظهور على Google",
      title: ["يجدك من ", "يبحث عنك أصلاً."],
      body: "نصلح ما يعيق موقعك على Google، ليجدك العملاء المناسبون.",
    },
    {
      slug: "custom-software-development",
      name: "برمجيات مخصصة",
      title: ["مبنية على طريقة عملك.", ""],
      body: "تطبيقات وبوابات مصممة على طريقة عمل شركتك، لا العكس.",
    },
    {
      slug: "business-process-automation",
      name: "الأتمتة",
      title: ["العمل المتكرر، ", "يُنجز عنك."],
      body: "المهام المتكررة تُنجز تلقائياً، ليذهب وقت فريقك إلى العملاء.",
    },
    {
      slug: "custom-intelligent-chatbots",
      name: "المساعدات الذكية",
      title: ["لا يدردش. بل ", "يحجز الطاولة."],
      body: "مساعدات تعرف أعمالك، تجيب عملاءك على موقعك وعلى واتساب، وتحوّل المحادثة إليك حين يلزم شخص.",
    },
  ],
  start: {
    kicker: "ابدأ",
    note: "نرد خلال 24 ساعة",
    title: ["إن نجح هنا، ينجح ", "في أي مكان."],
    body: "مواقع ومساعدات ذكية وبرمجيات، تُبنى في بيروت.",
    cta: "ابدأ مشروعاً",
    whatsapp: "واتساب",
  },
  sculptureLabel:
    "شعار كوانتكس: سبعة عشر مثلثاً من الكروم، يُرى من الأعلى ثم من الجانب كهرم من ست طبقات، تعود في النهاية هرماً واحداً.",
  turnHint: "اسحبه لتدويره",
  turnKeys: "أدِره بمفتاحَي السهم الأيمن والأيسر.",
};

const fr: StoryCopy = {
  intro: {
    kicker: "Quantex",
    place: "Beyrouth",
    title: ["On dirait de la ", "magie."],
    body: "Faites défiler : on vous montre ce que c'est vraiment.",
  },
  turn: {
    kicker: "Tournez-le",
    note: "17 anneaux · 7,8 %",
    title: ["Et c'est de l'", "ingénierie."],
    body: "Dix-sept anneaux, une seule règle : chaque coin se place à 7,8 % le long du côté de l'anneau précédent. Vu de côté, le logo est une pyramide.",
  },
  stack: {
    kicker: "La pile",
    note: "6 couches",
    title: ["Six couches. Prenez-en une, ou ", "toute la pile."],
  },
  layers: [
    {
      slug: "custom-system-architectures",
      name: "Conception de systèmes",
      title: ["Un plan avant la première ligne de code.", ""],
      body: "Un plan clair pour la technologie de votre entreprise, pensé pour grandir avec vous.",
    },
    {
      slug: "high-converting-websites",
      name: "Sites web",
      title: ["Rapide sur le téléphone que vos clients ", "ont vraiment."],
      body: "Des sites rapides et clairs, conçus pour transformer les visiteurs en demandes.",
    },
    {
      slug: "seo",
      name: "SEO",
      title: ["Trouvé par ceux qui ", "cherchent déjà."],
      body: "Nous corrigeons ce qui freine votre site sur Google, pour que les bons clients vous trouvent.",
    },
    {
      slug: "custom-software-development",
      name: "Logiciels sur mesure",
      title: ["Construit autour de votre façon de travailler.", ""],
      body: "Applications et portails pensés selon le fonctionnement de votre entreprise, et pas l'inverse.",
    },
    {
      slug: "business-process-automation",
      name: "Automatisation",
      title: ["Le travail répétitif, ", "fait pour vous."],
      body: "Les tâches répétitives se font toutes seules, et le temps de votre équipe va aux clients.",
    },
    {
      slug: "custom-intelligent-chatbots",
      name: "Assistants IA",
      title: ["Il ne bavarde pas. Il ", "réserve la table."],
      body: "Des assistants qui connaissent votre entreprise, répondent à vos clients sur votre site et sur WhatsApp, et vous passent la main quand il faut une personne.",
    },
  ],
  start: {
    kicker: "Démarrer",
    note: "Réponse sous 24 h",
    title: ["Si ça marche ici, ça marche ", "partout."],
    body: "Sites web, assistants IA et logiciels, conçus à Beyrouth.",
    cta: "Démarrer un projet",
    whatsapp: "WhatsApp",
  },
  sculptureLabel:
    "Le logo Quantex, dix-sept triangles de chrome imbriqués, vu de dessus puis de côté comme une pyramide de six couches, qui se referme à la fin en une seule pyramide.",
  turnHint: "Faites-le tourner",
  turnKeys: "Faites-le tourner avec les flèches gauche et droite.",
};

const STORY: Record<"en" | Locale, StoryCopy> = { en, ar, fr };

export function getStoryCopy(lang: "en" | Locale): StoryCopy {
  return STORY[lang];
}
