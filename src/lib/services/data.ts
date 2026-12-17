export type NavServiceIcon =
  | "code"
  | "workflow"
  | "layers"
  | "monitor"
  | "search"
  | "chat";

export type ServiceAccent = "white" | "grey" | "metallic";

export type ServiceNav = {
  label: string;
  tagline: string;
  icon: NavServiceIcon;
};

export type ServiceProcessStep = {
  label: string;
  detail: string;
};

export type ServiceDetail = {
  highlights: string[];
  deliverables: string[];
  processSteps: ServiceProcessStep[];
};

export type Service = {
  id: string;
  slug: string;
  title: string;
  /** The page's search listing. */
  seoTitle: string;
  seoDescription: string;
  /** The line under "Ready to start?" at the page's close. */
  close: string;
  description: string;
  accent: ServiceAccent;
  index: number;
  nav: ServiceNav;
  overview: string;
  detail: ServiceDetail;
};

export const SERVICES: Service[] = [
  {
    id: "websites",
    slug: "high-converting-websites",
    seoTitle: "Website Design in Beirut, from $700 | Quantex",
    seoDescription:
      "Fast, mobile-first websites that say what you do and make it easy to get in touch. You own the site, the code and the domain.",
    close: "Already have a site? Run the free check first. You may only need a few fixes.",
    title: "HIGH-CONVERTING WEBSITES",
    description:
      "Fast, clear websites designed to turn visitors into enquiries.",
    accent: "metallic",
    index: 0,
    nav: {
      label: "Websites",
      tagline: "A website that gets you the call",
      icon: "monitor",
    },
    overview:
      "Visitors want to know three things: what you do, whether you're any good and how to reach you. We build pages that answer all three quickly, even on an older phone with a weak connection.",
    detail: {
      highlights: [
        "Fast on every phone",
        "One clear next step",
        "Found on Google",
      ],
      deliverables: [
        "A fast, mobile-first website designed around one clear goal",
        "Words and layout that explain what you do in seconds",
        "Tracking set up, so you can see which pages bring enquiries",
        "The basics of search visibility built in from day one",
        "A site you can update yourself, or we update it for you",
        "Tested on real phones, tablets and browsers before launch",
      ],
      processSteps: [
        {
          label: "Align",
          detail:
            "We agree who the site is for, what you offer and what visitors should do.",
        },
        {
          label: "Sketch",
          detail: "The key pages are mapped out before any design work begins.",
        },
        {
          label: "Build",
          detail: "Words and design come together in short review rounds.",
        },
        {
          label: "Learn",
          detail:
            "After launch we look at what visitors do and suggest improvements.",
        },
      ],
    },
  },
  {
    id: "chatbots",
    slug: "custom-intelligent-chatbots",
    seoTitle: "WhatsApp and Website AI Assistants in Lebanon | Quantex",
    seoDescription:
      "An assistant that answers from your own prices and policies in Arabic, English and Arabizi, and passes customers to you when it matters. From $120 a month.",
    close: "Send us ten questions your customers really ask. We'll show you how an assistant would answer them.",
    title: "AI CHATBOTS & ASSISTANTS",
    description:
      "Assistants that know your business, answer customers on your website and WhatsApp, and hand over to you when a person is needed.",
    accent: "grey",
    index: 1,
    nav: {
      label: "AI assistants",
      tagline: "Every customer gets an answer, even at midnight",
      icon: "chat",
    },
    overview:
      "Customers ask about prices, hours and availability while you're busy or asleep. The assistant answers from the information you gave it. When it doesn't know, it says so and brings you in.",
    detail: {
      highlights: [
        "Sounds like you",
        "Hands over to people",
        "Web and WhatsApp",
      ],
      deliverables: [
        "An assistant trained on your products, services and policies",
        "Replies on your website, on WhatsApp, or both",
        "Clear limits on what it will and won't answer, with a handover to you",
        "A record of conversations, so you can see what customers ask",
        "A simple way to update what it knows as your business changes",
        "Links to your booking, CRM or support tools where needed",
      ],
      processSteps: [
        {
          label: "Collect",
          detail:
            "We list the questions customers ask most and what the assistant should never answer.",
        },
        {
          label: "Draft",
          detail: "You read sample conversations and tell us what to change.",
        },
        {
          label: "Test",
          detail:
            "We try it against awkward and unusual questions before it goes live.",
        },
        {
          label: "Improve",
          detail: "We review real conversations and tune the answers.",
        },
      ],
    },
  },
  {
    id: "automation",
    slug: "business-process-automation",
    seoTitle: "Business Process Automation in Lebanon | Quantex",
    seoDescription:
      "Stop retyping orders, invoices and approvals. We map your process, automate the steps that waste the most time and keep a record of every run.",
    close: "Describe one task your team repeats every day. We'll tell you whether it's worth automating.",
    title: "BUSINESS AUTOMATION",
    description:
      "Repetitive tasks handled automatically, so your team's time goes to customers.",
    accent: "grey",
    index: 2,
    nav: {
      label: "Automation",
      tagline: "Stop typing the same thing twice",
      icon: "workflow",
    },
    overview:
      "An order arrives on WhatsApp, gets typed into a sheet, then typed again into an invoice. Each copy costs time and adds a chance of error. We connect those steps so information is entered once.",
    detail: {
      highlights: ["Fewer manual steps", "Clear visibility", "Clear records"],
      deliverables: [
        "A written map of how your processes work today",
        "Automations that move information between your tools",
        "Approvals and alerts that reach the right person at the right time",
        "A simple dashboard showing what is slowing things down",
        "Tested workflows, with plain instructions for your team",
        "A record of what ran and when, for peace of mind",
      ],
      processSteps: [
        {
          label: "Map",
          detail: "We follow the work and measure how long each step takes.",
        },
        {
          label: "Rank",
          detail:
            "We pick the automations that save the most time for the least risk.",
        },
        {
          label: "Pilot",
          detail: "One team tries it first, before it reaches everyone.",
        },
        {
          label: "Grow",
          detail: "We adjust based on feedback until the numbers improve.",
        },
      ],
    },
  },
  {
    id: "software",
    slug: "custom-software-development",
    seoTitle: "Custom Software Development in Beirut | Quantex",
    seoDescription:
      "Internal tools, portals and business apps built around your process, delivered in stages you can try. Fixed quote, and you own the code.",
    close: "Show us the spreadsheet or tool you've outgrown.",
    title: "CUSTOM SOFTWARE",
    description:
      "Software built around the way your business works, not the other way round.",
    accent: "white",
    index: 3,
    nav: {
      label: "Custom software",
      tagline: "When the spreadsheet stops coping",
      icon: "code",
    },
    overview:
      "Off-the-shelf software is usually cheaper, and we'll tell you when it's enough. When it isn't, we build the tool your process needs and deliver it in stages your team can try.",
    detail: {
      highlights: [
        "Built for your workflow",
        "Delivered in stages",
        "Yours to keep",
      ],
      deliverables: [
        "A working application designed around how your team works",
        "Different access for staff, customers and administrators",
        "Connections to the other tools you use",
        "Testing on real devices at every stage",
        "Launch support and clear documentation",
        "Optional ongoing help for new features",
      ],
      processSteps: [
        {
          label: "Discover",
          detail:
            "We learn who will use it, what could go wrong and how success will be measured.",
        },
        {
          label: "Prototype",
          detail:
            "The most important screens are tested before the full build.",
        },
        {
          label: "Build",
          detail:
            "Short cycles, with something for you to try at the end of each.",
        },
        {
          label: "Launch",
          detail:
            "We go live together and agree what support looks like afterwards.",
        },
      ],
    },
  },
  {
    id: "seo",
    slug: "seo",
    seoTitle: "SEO and AI Search Services in Lebanon | Quantex",
    seoDescription:
      "We fix what keeps your site out of Google and AI answers, then report the results in plain words. From $250 a month, with no long contract.",
    close: "Start with the free site check. It takes about 20 seconds.",
    title: "SEO",
    description:
      "We fix what holds your site back on Google, so the right customers can find you.",
    accent: "metallic",
    index: 4,
    nav: {
      label: "SEO",
      tagline: "Be there when they search",
      icon: "search",
    },
    overview:
      "Your next customer is already searching for what you sell. We fix the pages Google can't read, write the answers people look for and show you each month what changed. Nobody can guarantee a ranking, so we don't.",
    detail: {
      highlights: ["Site health check", "Faster pages", "Clear reporting"],
      deliverables: [
        "A full health check of your site, with a prioritised list of fixes",
        "Better page titles, descriptions and headings on every key page",
        "Fixes so Google can find and understand your pages",
        "Speed improvements, especially on phones",
        "Search tracking set up, with a starting baseline and monthly reports",
      ],
      processSteps: [
        {
          label: "Check",
          detail:
            "We review how your site is read, how fast it loads and where it ranks today.",
        },
        {
          label: "Fix first",
          detail: "The problems that block Google come first.",
        },
        {
          label: "Improve",
          detail: "Then page structure, speed and the links between pages.",
        },
        {
          label: "Track",
          detail: "A monthly look at how many people see and click your site.",
        },
      ],
    },
  },
  {
    id: "architecture",
    slug: "custom-system-architectures",
    seoTitle: "System Design and Technical Planning | Quantex",
    seoDescription:
      "A written plan for your software, hosting, backups and security, clear enough for managers and detailed enough for engineers.",
    close: "Planning something big? Get a second opinion first.",
    title: "SYSTEM DESIGN",
    description:
      "A clear plan for the technology behind your business, built to grow with you.",
    accent: "white",
    index: 5,
    nav: {
      label: "System design",
      tagline: "Know what to build before you pay for it",
      icon: "layers",
    },
    overview:
      "The most expensive mistakes are made before any code is written. We review what you have, test the risky assumptions and give you a phased plan. You can hand it to us or to any other team.",
    detail: {
      highlights: ["Plain-language plan", "Built to grow", "Phased steps"],
      deliverables: [
        "A written plan your leadership can actually read",
        "Diagrams showing how everything connects",
        "A safe way to test changes before they go live",
        "Security basics matched to your industry's requirements",
        "Recommendations for hosting, backups and monitoring where in scope",
      ],
      processSteps: [
        {
          label: "Review",
          detail:
            "We look at your current systems, who owns them and what limits them.",
        },
        {
          label: "Test",
          detail: "Risky assumptions are checked with small experiments.",
        },
        {
          label: "Plan",
          detail: "A phased route: stabilise first, then improve, then scale.",
        },
        {
          label: "Agree",
          detail: "We refine it with your team until the next steps are clear.",
        },
      ],
    },
  },
];

export function getServiceBySlug(slug: string): Service | undefined {
  return SERVICES.find((service) => service.slug === slug);
}

export function getAllServiceSlugs(): string[] {
  return SERVICES.map((service) => service.slug);
}

