export type ProjectTag = string;

export type Project = {
  id: string;
  slug: string;
  title: string;
  description: string;
  /** Shown in the preview frame: a domain, or a short label when there is no public address. */
  url: string;
  /** Set only when the live site can be linked. */
  href?: string;
  tags: ProjectTag[];
  /** Defaults to live work. "in-progress" projects are shown with a status tag. */
  status?: "live" | "in-progress";
  /** Short facts shown on a lead card. */
  highlights?: string[];
  /** The screenshot shows sample figures, not the client's own. Labelled on the page. */
  sampleData?: boolean;
  /**
   * A short muted screen recording (mp4, under about 3 MB) in public/projects.
   * It plays over the screenshot on hover, or while on screen on phones.
   */
  videoSrc?: string;
  imageSrc?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
};

/**
 * Client work that service pages can show under "Recent work", in this order.
 * With an odd count the first one is shown full width, so it should have a
 * screenshot at least 1900px wide.
 */
export const GALLERY_PROJECT_IDS = [
  "bahira",
  "almanya",
  "chandelier-solderie",
  "hmayed",
  "qloyalty",
  "azzi-osta",
  "trago",
  "shop-pro",
] as const;

export const PROJECTS: Project[] = [
  {
    id: "drawing-compliance-platform",
    slug: "drawing-compliance-platform",
    title: "Drawing Compliance Platform",
    description:
      "An on-premises AI platform that checks concept drawing packages against planning and building regulations, and helps case officers review the results.",
    url: "On-premises · in development",
    tags: ["AI platform", "Regulation", "On-premises"],
    status: "in-progress",
    highlights: [
      "Reads drawing packages of 30 to 50 sheets (PDF, DXF and DWG) and measures the geometry.",
      "Checks 92 regulation rules, each with its clause and page, and shows the evidence on the drawing.",
      "A rules engine decides every pass or fail. The AI explains and asks questions, and never decides.",
      "Runs entirely on-premises, with an audit log of every officer decision.",
    ],
  },
  {
    id: "bahira",
    slug: "bahira-expeditions",
    title: "Bahira Expeditions",
    description:
      "An interactive 3D trip site for a Beirut expedition company. Visitors travel the route from Kathmandu to Annapurna Base Camp as they scroll, with the altitude tracked live, then reserve a seat.",
    url: "bahiralb.com",
    href: "https://www.bahiralb.com/",
    tags: ["Website", "Interactive 3D"],
    imageSrc: "/projects/bahira.webp",
    imageAlt: "Bahira Expeditions website: a 3D mountain landscape with the trip summary and an altitude gauge",
    imageWidth: 2880,
    imageHeight: 1800,
  },
  {
    id: "chandelier-solderie",
    slug: "chandelier-solderie",
    title: "Chandelier Solderie",
    description:
      "Luxury lighting atelier site for a Lebanon-based brand—curated chandeliers, pendants, and sculptural lighting.",
    // No public address is shown or linked for this project.
    url: "Luxury lighting · Lebanon",
    tags: ["Website", "Luxury"],
    imageSrc: "/projects/chandelier-solderie.webp",
    imageAlt: "Chandelier Solderie website: a chandelier behind the headline and collection buttons",
    imageWidth: 2880,
    imageHeight: 1800,
  },
  {
    id: "hmayed",
    slug: "hmayed",
    title: "Hmayed",
    description:
      "Portfolio for a Lebanon-based cinematographer and camera crew—film, television, documentary and commercial work.",
    url: "hmayed.online",
    href: "https://hmayed.online",
    tags: ["Portfolio", "Web"],
    imageSrc: "/projects/hmayed.webp",
    imageAlt: "Hmayed website: the headline \"The frame serves the story\" over a dark page, with a mountain film still below",
    imageWidth: 2880,
    imageHeight: 1800,
  },
  {
    id: "qloyalty",
    slug: "qloyalty",
    title: "Q Loyalty",
    description:
      "Digital stamp cards that live in Apple Wallet and Google Wallet, in Arabic and English, for cafés, shops and salons.",
    url: "getqloyalty.com",
    href: "https://www.getqloyalty.com",
    tags: ["Web app", "Loyalty"],
    imageSrc: "/projects/qloyalty.webp",
    imageAlt: "Q Loyalty website: the headline \"Every visit counts\" beside a phone showing a café stamp card with seven of ten stamps",
    imageWidth: 2880,
    imageHeight: 1800,
  },
  {
    id: "azzi-osta",
    slug: "azzi-osta",
    title: "Azzi & Osta",
    description:
      "A private collection archive for the couture house, behind a staff sign-in.",
    url: "Azzi & Osta · internal",
    tags: ["Web app", "Couture"],
    imageSrc: "/projects/azzi-osta.webp",
    imageAlt: "Azzi & Osta archive sign-in: a dark card reading \"Private collection access\" with username and password fields, beside a model in a coral gown",
    imageWidth: 1624,
    imageHeight: 1015,
  },
  {
    id: "shop-pro",
    slug: "shop-pro",
    title: "Shop Pro",
    description:
      "Custom sales and stock app built for Hachem Services—orders, inventory, dashboards, and day-to-day operations.",
    url: "Hachem Services · internal",
    tags: ["Custom app", "Sales and stock"],
    sampleData: true,
    imageSrc: "/projects/shop-pro.webp",
    imageAlt: "Shop Pro dashboard with sales totals, a revenue chart, sales by category and recent orders",
    imageWidth: 1920,
    imageHeight: 914,
  },
  {
    id: "almanya",
    slug: "almanya-lubricants",
    title: "Almanya Lubricants Factory",
    description:
      "Website for an industrial lubricants manufacturer in Egypt—product line, certificates, and quote requests.",
    url: "almanya-luboil.com",
    href: "https://almanya-luboil.com",
    tags: ["Website", "Industrial"],
    imageSrc: "/projects/almanya.webp",
    imageAlt: "Almanya Lubricants Factory website: a product hero with the headline and quote buttons",
    imageWidth: 2880,
    imageHeight: 1800,
  },
  {
    id: "trago",
    slug: "trago",
    title: "TRAGO house",
    description:
      "Digital-to-physical fabrication site for DTF and plexiglass—upload a canvas and craft tangible pieces.",
    url: "TRAGO house",
    tags: ["Website", "Fabrication"],
    imageSrc: "/projects/trago.png",
    imageAlt: "TRAGO house website preview",
    imageWidth: 1024,
    imageHeight: 475,
  },
];

export function getGalleryProjects(): Project[] {
  return GALLERY_PROJECT_IDS.flatMap((id) =>
    PROJECTS.filter((project) => project.id === id),
  );
}

/**
 * Websites shown in the moving reel at the top of the websites page, in this
 * order. The reel repeats them until the band is full, so a new project only
 * needs adding here (with a 16:10 screenshot in public/projects, 2880x1800
 * when the source is that large).
 */
export const REEL_PROJECT_IDS = [
  "bahira",
  "almanya",
  "azzi-osta",
  "qloyalty",
  "chandelier-solderie",
  "hmayed",
] as const;

export function getReelProjects(): Project[] {
  return REEL_PROJECT_IDS.flatMap((id) => PROJECTS.filter((project) => project.id === id && project.imageSrc));
}

/** Client work shown on a service page, by service slug. */
export const SERVICE_PROJECT_IDS: Record<string, readonly string[]> = {
  "high-converting-websites": ["bahira", "almanya", "qloyalty", "chandelier-solderie", "azzi-osta"],
  "custom-software-development": ["shop-pro"],
};
