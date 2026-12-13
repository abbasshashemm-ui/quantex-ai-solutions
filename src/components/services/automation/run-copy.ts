import type { PageLocale } from "@/lib/services/copy";

/** How many stops an order makes. */
export const STOPS = 6;
/** The stop a person keeps unless the visitor says otherwise: the approval. */
export const KEPT = 4;
/** How many orders the last step runs. */
export const BATCH = 10;
/**
 * The times a visitor who does not move the order themselves is shown
 * instead, in seconds a step. They are a sample, and the page says so.
 */
export const SAMPLE_TIMES = [3.1, 6.4, 2.8, 5.0, 1.9, 2.2];

type Words = {
  /** The six stops, in the order an order makes them. */
  stops: string[];
  /** What a person does at each stop, as an instruction. */
  tasks: string[];
  /** Each step named, for a list of them. */
  steps: string[];
  /** What the record says was done at each stop. */
  did: string[];
  sample: string;
  order: (n: number) => string;
  /** The order, before the visitor picks it up. */
  arrived: string;
  pick: string;
  stepOf: (now: number, all: number) => string;
  byHand: string;
  done: string;
  yourTime: string;
  sampleTimes: string;
  seconds: (n: string) => string;
  stepsDone: (now: number, all: number) => string;
  clock: string;
  stopsLeft: (n: number) => string;
  skip: string;
  slowest: string;
  automate: string;
  keep: string;
  took: string;
  tookSample: string;
  kept: string;
  auto: (now: number, all: number) => string;
  runsItself: string;
  pilot: string;
  run: (n: number) => string;
  record: string;
  nothingYet: string;
  waiting: string;
  waitingFor: (stop: string, n: number) => string;
  release: (n: number) => string;
  handSteps: (n: number) => string;
  was: (n: number) => string;
  before: string;
  now: string;
  held: string;
  anOrder: (seconds: string) => string;
  notYet: string;
  nothingWaits: string;
  noneByHand: string;
  runTen: string;
  tenOrders: (done: number, all: number) => string;
  again: string;
  count: (now: number, all: number) => string;
  next: string;
  pilotHint: string;
  growHint: string;
  others: string;
};

export const WORDS: Record<PageLocale, Words> = {
  en: {
    stops: ["WhatsApp", "Sheet", "Stock", "Invoice", "Approval", "Customer"],
    tasks: [
      "Read the order in WhatsApp.",
      "Copy the order into the sheet.",
      "Take 2 laptop stands off the stock count.",
      "Write the invoice.",
      "Approve the order.",
      "Tell the customer it is on its way.",
    ],
    steps: ["Read the WhatsApp message", "Copy the order into the sheet", "Take it off the stock count", "Write the invoice", "Approve the order", "Tell the customer"],
    did: ["read from WhatsApp", "added to the sheet", "stock count lowered", "invoice written", "approved", "customer told"],
    sample: "Sample order",
    order: (n) => `Order ${n}`,
    arrived: "An order just came in: 2 laptop stands. It has six stops to make.",
    pick: "Pick it up: the clock starts",
    stepOf: (now, all) => `Step ${now} of ${all}`,
    byHand: "By hand",
    done: "Done, next stop",
    yourTime: "Your time so far",
    sampleTimes: "Sample times",
    seconds: (n) => `${n} s`,
    stepsDone: (now, all) => `${now} of ${all} steps, each one done by you`,
    clock: "You are the one moving this order. The clock is real.",
    stopsLeft: (n) => (n === 1 ? "1 stop left" : `${n} stops left`),
    skip: "Skip: use sample times",
    slowest: "Your six steps, slowest first",
    automate: "Automate",
    keep: "By hand",
    took: "One order took you",
    tookSample: "One order, in sample times",
    kept: "A person still approves: that step stays by hand unless you change it.",
    auto: (now, all) => `${now} of ${all} steps set to run themselves`,
    runsItself: "Runs itself",
    pilot: "Pilot it",
    run: (n) => `Run order ${n}`,
    record: "The record · what ran and when",
    nothingYet: "Nothing has run yet.",
    waiting: "waiting for you",
    waitingFor: (stop, n) => (n === 1 ? `${stop}: 1 order waiting for you` : `${stop}: ${n} orders waiting for you`),
    release: (n) => (n === 1 ? "Done, send it on" : `Done, send all ${n} on`),
    handSteps: (n) => (n === 1 ? "step by hand" : "steps by hand"),
    was: (n) => `was ${n}`,
    before: "Before",
    now: "Now",
    held: "Held up",
    anOrder: (seconds) => `${seconds} s of your time an order`,
    notYet: "Not run yet",
    nothingWaits: "Nothing is waiting",
    noneByHand: "No step needs a person",
    runTen: "Run ten more",
    tenOrders: (done, all) => `${all} orders · ${done} done`,
    again: "Run them again",
    count: (now, all) => `${now} of ${all}`,
    next: "Next",
    pilotHint: "One order tries it first",
    growHint: "Orders stop only where a person is needed",
    others: "Other services",
  },
  ar: {
    stops: ["واتساب", "الجدول", "المخزون", "الفاتورة", "الموافقة", "الزبون"],
    tasks: [
      "اقرأ الطلب في واتساب.",
      "انسخ الطلب إلى الجدول.",
      "اخصم حاملَي حاسوب من المخزون.",
      "اكتب الفاتورة.",
      "وافق على الطلب.",
      "أخبر الزبون أن طلبه في الطريق.",
    ],
    steps: ["قراءة رسالة واتساب", "نسخ الطلب إلى الجدول", "خصمه من المخزون", "كتابة الفاتورة", "الموافقة على الطلب", "إخبار الزبون"],
    did: ["قُرئ من واتساب", "أُضيف إلى الجدول", "خُصم من المخزون", "كُتبت الفاتورة", "تمت الموافقة", "أُخبر الزبون"],
    sample: "طلب تجريبي",
    order: (n) => `الطلب ${n}`,
    arrived: "وصل طلب للتو: حاملا حاسوب. أمامه ست محطات.",
    pick: "خذه: يبدأ التوقيت",
    stepOf: (now, all) => `الخطوة ${now} من ${all}`,
    byHand: "يدوياً",
    done: "تم، إلى المحطة التالية",
    yourTime: "وقتك حتى الآن",
    sampleTimes: "أوقات تجريبية",
    seconds: (n) => `${n} ث`,
    stepsDone: (now, all) => `${now} من ${all} خطوات، كلها بيدك`,
    clock: "أنت من ينقل هذا الطلب. التوقيت حقيقي.",
    stopsLeft: (n) => (n === 1 ? "بقيت محطة واحدة" : `بقيت ${n} محطات`),
    skip: "تخطَّ: استخدم أوقاتاً تجريبية",
    slowest: "خطواتك الست، الأبطأ أولاً",
    automate: "تلقائي",
    keep: "يدوي",
    took: "استغرق منك طلب واحد",
    tookSample: "طلب واحد، بأوقات تجريبية",
    kept: "الموافقة تبقى لشخص: هذه الخطوة تبقى يدوية ما لم تغيّرها.",
    auto: (now, all) => `${now} من ${all} خطوات ستعمل تلقائياً`,
    runsItself: "تلقائي",
    pilot: "جرّبه",
    run: (n) => `شغّل الطلب ${n}`,
    record: "السجل · ما الذي جرى ومتى",
    nothingYet: "لم يجرِ شيء بعد.",
    waiting: "بانتظارك",
    waitingFor: (stop, n) => (n === 1 ? `${stop}: طلب واحد بانتظارك` : `${stop}: ${n} طلبات بانتظارك`),
    release: (n) => (n === 1 ? "تم، أرسله" : `تم، أرسلها كلها (${n})`),
    handSteps: (n) => (n === 1 ? "خطوة يدوية" : "خطوات يدوية"),
    was: (n) => `كانت ${n}`,
    before: "قبل",
    now: "الآن",
    held: "ما يؤخّر",
    anOrder: (seconds) => `${seconds} ث من وقتك لكل طلب`,
    notYet: "لم يُشغَّل بعد",
    nothingWaits: "لا شيء ينتظر",
    noneByHand: "لا خطوة تحتاج إلى شخص",
    runTen: "شغّل عشرة أخرى",
    tenOrders: (done, all) => `${all} طلبات · اكتمل ${done}`,
    again: "شغّلها من جديد",
    count: (now, all) => `${now} من ${all}`,
    next: "التالي",
    pilotHint: "طلب واحد يجرّبه أولاً",
    growHint: "الطلبات تتوقف فقط حيث يلزم شخص",
    others: "خدمات أخرى",
  },
  fr: {
    stops: ["WhatsApp", "Tableur", "Stock", "Facture", "Validation", "Client"],
    tasks: [
      "Lisez la commande dans WhatsApp.",
      "Recopiez la commande dans le tableur.",
      "Retirez 2 supports d'ordinateur du stock.",
      "Rédigez la facture.",
      "Validez la commande.",
      "Prévenez le client qu'elle est en route.",
    ],
    steps: ["Lire le message WhatsApp", "Recopier la commande dans le tableur", "La retirer du stock", "Rédiger la facture", "Valider la commande", "Prévenir le client"],
    did: ["lue dans WhatsApp", "ajoutée au tableur", "stock mis à jour", "facture rédigée", "validée", "client prévenu"],
    sample: "Commande d'exemple",
    order: (n) => `Commande ${n}`,
    arrived: "Une commande vient d'arriver : 2 supports d'ordinateur. Elle a six arrêts à faire.",
    pick: "Prenez-la : le chrono démarre",
    stepOf: (now, all) => `Étape ${now} sur ${all}`,
    byHand: "À la main",
    done: "Fait, arrêt suivant",
    yourTime: "Votre temps jusqu'ici",
    sampleTimes: "Temps d'exemple",
    seconds: (n) => `${n} s`,
    stepsDone: (now, all) => `${now} étapes sur ${all}, toutes faites par vous`,
    clock: "C'est vous qui déplacez cette commande. Le chrono est réel.",
    stopsLeft: (n) => (n === 1 ? "1 arrêt restant" : `${n} arrêts restants`),
    skip: "Passer : utiliser des temps d'exemple",
    slowest: "Vos six étapes, la plus lente d'abord",
    automate: "Automatiser",
    keep: "À la main",
    took: "Une commande vous a pris",
    tookSample: "Une commande, en temps d'exemple",
    kept: "Une personne valide toujours : cette étape reste à la main, sauf si vous la changez.",
    auto: (now, all) => `${now} étapes sur ${all} réglées pour tourner seules`,
    runsItself: "Tourne seule",
    pilot: "Lancer le pilote",
    run: (n) => `Lancer la commande ${n}`,
    record: "Le journal · ce qui a tourné, et quand",
    nothingYet: "Rien n'a encore tourné.",
    waiting: "vous attend",
    waitingFor: (stop, n) => (n === 1 ? `${stop} : 1 commande vous attend` : `${stop} : ${n} commandes vous attendent`),
    release: (n) => (n === 1 ? "Fait, l'envoyer" : `Fait, envoyer les ${n}`),
    handSteps: (n) => (n === 1 ? "étape à la main" : "étapes à la main"),
    was: (n) => `contre ${n}`,
    before: "Avant",
    now: "Maintenant",
    held: "Ce qui retient",
    anOrder: (seconds) => `${seconds} s de votre temps par commande`,
    notYet: "Pas encore lancé",
    nothingWaits: "Rien n'attend",
    noneByHand: "Aucune étape ne demande une personne",
    runTen: "En lancer dix de plus",
    tenOrders: (done, all) => `${all} commandes · ${done} terminées`,
    again: "Les relancer",
    count: (now, all) => `${now} sur ${all}`,
    next: "Suivant",
    pilotHint: "Une commande l'essaie d'abord",
    growHint: "Les commandes ne s'arrêtent que là où il faut une personne",
    others: "Autres services",
  },
};
