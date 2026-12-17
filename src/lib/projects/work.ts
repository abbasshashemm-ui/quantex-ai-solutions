import { getGalleryProjects, PROJECTS, type Project } from "./data";

/** The work page, in the languages it is written in. */
export const WORK_PATH = { en: "/work", ar: "/ar/work" } as const;
export type WorkLang = keyof typeof WORK_PATH;

/** The flagship: it leads the page, and has a case study of its own. */
export const FLAGSHIP_ID = "eacml-copilot";

/** Every project on the work page, in order: the flagship, then the client work as the galleries order it. */
export function getWorkProjects(): Project[] {
  return [...PROJECTS.filter((project) => project.id === FLAGSHIP_ID), ...getGalleryProjects()];
}

/** Where a project is on the work page. */
export const workAnchor = (project: Project) => `work-${project.slug}`;

/** The client projects' one sentence and tags in Arabic, by project id. The flagship's Arabic is with its case study. */
export const WORK_AR: Record<string, { description: string; tags: string[] }> = {
  bahira: {
    description:
      "موقع رحلات تفاعلي ثلاثي الأبعاد لشركة رحلات استكشافية في بيروت. يقطع الزائر المسار من كاتماندو إلى مخيم قاعدة أنابورنا وهو يمرّر الصفحة، مع متابعة الارتفاع مباشرة، ثم يحجز مقعده.",
    tags: ["موقع", "ثلاثي الأبعاد تفاعلي"],
  },
  almanya: {
    description: "موقع لمصنع زيوت تشحيم صناعية في مصر: خط المنتجات والشهادات وطلبات عروض الأسعار.",
    tags: ["موقع", "صناعي"],
  },
  "chandelier-solderie": {
    description: "موقع مشغل إنارة فاخرة لعلامة مقرّها لبنان: ثريات ومعلّقات وإنارة نحتية مختارة.",
    tags: ["موقع", "فاخر"],
  },
  hmayed: {
    description: "معرض أعمال لمصوّر سينمائي وطاقم تصوير في لبنان: أفلام وتلفزيون ووثائقيات وإعلانات.",
    tags: ["معرض أعمال", "ويب"],
  },
  qloyalty: {
    description: "بطاقات أختام رقمية تُحفظ في Apple Wallet وGoogle Wallet، بالعربية والإنجليزية، للمقاهي والمتاجر والصالونات.",
    tags: ["تطبيق ويب", "ولاء"],
  },
  "azzi-osta": {
    description: "أرشيف مجموعات خاص لدار الأزياء الراقية، خلف تسجيل دخول للموظفين.",
    tags: ["تطبيق ويب", "أزياء راقية"],
  },
  trago: {
    description: "موقع تصنيع من الرقمي إلى المادي لطباعة DTF والبليكسيغلاس: ارفع تصميمك واصنع قطعاً ملموسة.",
    tags: ["موقع", "تصنيع"],
  },
  "shop-pro": {
    description: "تطبيق مبيعات ومخزون مخصص بُني لـ Hachem Services: الطلبات والمخزون ولوحات المتابعة والعمليات اليومية.",
    tags: ["تطبيق مخصص", "مبيعات ومخزون"],
  },
};

/** The work page's own words. */
export const WORK_COPY = {
  en: {
    back: "Home",
    eyebrow: "Work",
    title: "What we have built",
    lede: "A flagship AI platform in development, and eight sites and apps built for clients.",
    index: "Index",
    projects: "projects",
    flagship: "Flagship project",
    caseStudy: "Read the case study",
    client: "Client work",
    visit: "Visit the site",
    internal: "Not public",
    sample: "Sample data",
    metaTitle: "Work: projects and case studies",
    metaDescription:
      "What Quantex has built: EACML Copilot, an on-premises AI platform in development, and eight websites, web apps and custom software projects for clients.",
  },
  ar: {
    back: "الرئيسية",
    eyebrow: "أعمالنا",
    title: "ما بنيناه",
    lede: "منصة ذكاء اصطناعي رئيسية قيد التطوير، وثمانية مواقع وتطبيقات بُنيت لعملاء.",
    index: "الفهرس",
    projects: "مشاريع",
    flagship: "المشروع الرئيسي",
    caseStudy: "اقرأ دراسة الحالة",
    client: "أعمال العملاء",
    visit: "زيارة الموقع",
    internal: "غير متاح للعامة",
    sample: "بيانات تجريبية",
    metaTitle: "أعمالنا: مشاريع ودراسات حالة",
    metaDescription: "ما بنته كوانتكس: EACML Copilot، منصة ذكاء اصطناعي تعمل داخل المؤسسة وهي قيد التطوير، وثمانية مواقع وتطبيقات ويب وبرمجيات مخصصة لعملاء.",
  },
} as const;
