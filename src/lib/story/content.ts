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
  intro: { kicker: string; place: string; title: StoryLine; body: string; cta: string; work: string; cue: string };
  turn: { kicker: string; note: string; title: StoryLine; body: string };
  stack: { kicker: string; note: string; title: StoryLine };
  /** Tip of the pyramid first: the order the story shows them in. */
  layers: readonly StoryLayer[];
  start: {
    kicker: string;
    note: string;
    title: StoryLine;
    body: string;
    cta: string;
    project: string;
  };
  /** Read by screen readers in place of the moving sculpture. */
  sculptureLabel: string;
  /** What the still picture of the mark shows, for search engines and wherever the picture is shown alone. */
  markAlt: string;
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
    body: "Quantex builds AI that reads your documents, answers your customers and stays under your control.",
    cta: "Book a 15-minute call",
    work: "See what we've built",
    cue: "Scroll to see how it works",
  },
  turn: {
    kicker: "Turn it",
    note: "17 rings · 7.8%",
    title: ["And it's ", "engineering."],
    body: "When a system makes checks for you, it should show its working: where a result came from, which rule was applied and who approved it. The logo follows one rule too. Each corner sits 7.8% along the edge of the ring before it.",
  },
  stack: {
    kicker: "The stack",
    note: "6 layers",
    title: ["Six layers. Take one, or the ", "whole stack."],
  },
  layers: [
    {
      slug: "custom-intelligent-chatbots",
      name: "AI assistants",
      title: ["It doesn't just chat. It ", "books the table."],
      body: "Answers customers on WhatsApp and your website from your own prices and policies, then passes the conversation to you when it matters.",
    },
    {
      slug: "business-process-automation",
      name: "Automation",
      title: ["Typed once. ", "Right everywhere."],
      body: "Orders, invoices and approvals move between your tools without anyone copying them across.",
    },
    {
      slug: "custom-software-development",
      name: "Custom software",
      title: ["Built around how you work.", ""],
      body: "Portals and internal tools for the process no off-the-shelf product fits.",
    },
    {
      slug: "custom-system-architectures",
      name: "System design",
      title: ["A plan before a line of code.", ""],
      body: "We map what you have, find what will break first and set out what to build, in order.",
    },
    {
      slug: "high-converting-websites",
      name: "Websites",
      title: ["Fast on the phone your customer ", "actually has."],
      body: "Clear pages that say what you do and make it easy to call, message or ask for a quote.",
    },
    {
      slug: "seo",
      name: "SEO",
      title: ["Found by people already ", "looking."],
      body: "We fix what keeps your site out of Google and AI answers, starting with what matters most.",
    },
  ],
  start: {
    kicker: "Start",
    note: "Replies within 24 hours",
    title: ["Which job should nobody be doing ", "by hand?"],
    body: "Tell us in two lines. You'll hear back within 24 hours from the person who would build it, including if we think you don't need us.",
    cta: "Book a 15-minute call",
    project: "Start a project",
  },
  sculptureLabel:
    "The Quantex mark, seventeen nested chrome triangles, seen from above and then from the side as a pyramid. The pyramid then parts into six layers, shown from the tip down, and closes back into one.",
  markAlt: "The Quantex mark: seventeen nested chrome triangles",
  turnHint: "Drag to turn it",
  turnKeys: "Turn it with the left and right arrow keys.",
};

const ar: StoryCopy = {
  intro: {
    kicker: "كوانتكس",
    place: "بيروت",
    title: ["يبدو وكأنه ", "سحر."],
    body: "تبني كوانتكس ذكاءً اصطناعياً يقرأ مستنداتك، ويجيب عملاءك، ويبقى تحت سيطرتك.",
    cta: "احجز مكالمة 15 دقيقة",
    work: "شاهد ما بنيناه",
    cue: "مرّر لترى كيف يعمل",
  },
  turn: {
    kicker: "أدِره",
    note: "17 حلقة · 7.8%",
    title: ["لكنه ", "هندسة."],
    body: "حين يدقّق نظامٌ عنك، عليه أن يُظهر طريقة عمله: من أين جاءت النتيجة، وأي قاعدة طُبّقت، ومن وافق عليها. والشعار يتبع قاعدة واحدة أيضاً: كل زاوية تقع على بُعد 7.8% من طول ضلع الحلقة التي قبلها.",
  },
  stack: {
    kicker: "البنية",
    note: "6 طبقات",
    title: ["ست طبقات. خذ واحدة، أو ", "الهرم كاملاً."],
  },
  layers: [
    {
      slug: "custom-intelligent-chatbots",
      name: "المساعدات الذكية",
      title: ["لا يكتفي بالدردشة. بل ", "يحجز الطاولة."],
      body: "يجيب العملاء على واتساب وموقعك من أسعارك وسياساتك، ثم يحوّل المحادثة إليك حين يلزم.",
    },
    {
      slug: "business-process-automation",
      name: "الأتمتة",
      title: ["يُكتب مرة واحدة. ", "ويصحّ في كل مكان."],
      body: "الطلبات والفواتير والموافقات تتنقل بين أدواتك دون أن ينسخها أحد.",
    },
    {
      slug: "custom-software-development",
      name: "برمجيات مخصصة",
      title: ["مبنية على طريقة عملك.", ""],
      body: "بوابات وأدوات داخلية للعمل الذي لا يناسبه أي منتج جاهز.",
    },
    {
      slug: "custom-system-architectures",
      name: "تصميم الأنظمة",
      title: ["خطة قبل أول سطر من الكود.", ""],
      body: "نرسم ما لديك، ونحدد ما سينكسر أولاً، ونرتّب ما يجب بناؤه.",
    },
    {
      slug: "high-converting-websites",
      name: "المواقع",
      title: ["سريع على الهاتف الذي ", "يحمله عميلك فعلاً."],
      body: "صفحات واضحة تقول ما تقدّمه وتسهّل الاتصال أو المراسلة أو طلب عرض سعر.",
    },
    {
      slug: "seo",
      name: "تحسين الظهور على Google",
      title: ["يجدك من ", "يبحث عنك أصلاً."],
      body: "نصلح ما يُبقي موقعك خارج Google وإجابات الذكاء الاصطناعي، بدءاً بالأهم.",
    },
  ],
  start: {
    kicker: "ابدأ",
    note: "نرد خلال 24 ساعة",
    title: ["أي عمل لا ينبغي أن يُنجزه أحد ", "يدوياً؟"],
    body: "أخبرنا في سطرين. ستسمع خلال 24 ساعة ممّن سيبنيه، حتى لو رأينا أنك لا تحتاج إلينا.",
    cta: "احجز مكالمة 15 دقيقة",
    project: "ابدأ مشروعاً",
  },
  sculptureLabel:
    "شعار كوانتكس: سبعة عشر مثلثاً من الكروم، يُرى من الأعلى ثم من الجانب كهرم. ثم ينفصل الهرم إلى ست طبقات تُعرض من القمة نزولاً، وتعود هرماً واحداً.",
  markAlt: "شعار كوانتكس: سبعة عشر مثلثاً متداخلاً من الكروم",
  turnHint: "اسحبه لتدويره",
  turnKeys: "أدِره بمفتاحَي السهم الأيمن والأيسر.",
};

const fr: StoryCopy = {
  intro: {
    kicker: "Quantex",
    place: "Beyrouth",
    title: ["On dirait de la ", "magie."],
    body: "Quantex crée une IA qui lit vos documents, répond à vos clients et reste sous votre contrôle.",
    cta: "Réserver un appel de 15 minutes",
    work: "Voir nos réalisations",
    cue: "Faites défiler pour voir comment ça marche",
  },
  turn: {
    kicker: "Tournez-le",
    note: "17 anneaux · 7,8 %",
    title: ["Et c'est de l'", "ingénierie."],
    body: "Quand un système vérifie à votre place, il doit montrer son raisonnement : d'où vient un résultat, quelle règle a été appliquée et qui l'a validé. Le logo suit lui aussi une seule règle : chaque coin se place à 7,8 % le long du côté de l'anneau précédent.",
  },
  stack: {
    kicker: "La pile",
    note: "6 couches",
    title: ["Six couches. Prenez-en une, ou ", "toute la pile."],
  },
  layers: [
    {
      slug: "custom-intelligent-chatbots",
      name: "Assistants IA",
      title: ["Il ne se contente pas de bavarder. Il ", "réserve la table."],
      body: "Il répond aux clients sur WhatsApp et sur votre site à partir de vos prix et de vos règles, puis vous passe la conversation quand il le faut.",
    },
    {
      slug: "business-process-automation",
      name: "Automatisation",
      title: ["Saisi une fois. ", "Juste partout."],
      body: "Commandes, factures et validations passent d'un outil à l'autre sans que personne ne les recopie.",
    },
    {
      slug: "custom-software-development",
      name: "Logiciels sur mesure",
      title: ["Construit autour de votre façon de travailler.", ""],
      body: "Portails et outils internes pour le processus qu'aucun produit du commerce ne couvre.",
    },
    {
      slug: "custom-system-architectures",
      name: "Conception de systèmes",
      title: ["Un plan avant la première ligne de code.", ""],
      body: "Nous cartographions l'existant, repérons ce qui cassera en premier et établissons quoi construire, dans l'ordre.",
    },
    {
      slug: "high-converting-websites",
      name: "Sites web",
      title: ["Rapide sur le téléphone que vos clients ", "ont vraiment."],
      body: "Des pages claires qui disent ce que vous faites et facilitent l'appel, le message ou la demande de devis.",
    },
    {
      slug: "seo",
      name: "SEO",
      title: ["Trouvé par ceux qui ", "cherchent déjà."],
      body: "Nous corrigeons ce qui écarte votre site de Google et des réponses des IA, en commençant par l'essentiel.",
    },
  ],
  start: {
    kicker: "Démarrer",
    note: "Réponse sous 24 h",
    title: ["Quelle tâche ne devrait plus être faite ", "à la main ?"],
    body: "Dites-le-nous en deux lignes. Vous aurez une réponse sous 24 heures de la personne qui le construirait, y compris si nous pensons que vous n'avez pas besoin de nous.",
    cta: "Réserver un appel de 15 minutes",
    project: "Démarrer un projet",
  },
  sculptureLabel:
    "Le logo Quantex, dix-sept triangles de chrome imbriqués, vu de dessus puis de côté comme une pyramide. La pyramide se sépare ensuite en six couches, montrées du sommet vers la base, puis se referme.",
  markAlt: "Le logo Quantex : dix-sept triangles de chrome imbriqués",
  turnHint: "Faites-le tourner",
  turnKeys: "Faites-le tourner avec les flèches gauche et droite.",
};

const STORY: Record<"en" | Locale, StoryCopy> = { en, ar, fr };

export function getStoryCopy(lang: "en" | Locale): StoryCopy {
  return STORY[lang];
}
