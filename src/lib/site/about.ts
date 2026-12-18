export const FOUNDER = {
  name: "Abbas Hachem",
  role: "Full-stack developer",
  title: "Founder",
} as const;

export const ABOUT_HERO = {
  eyebrow: "About Quantex",
  title: "You work with the person who builds it",
  lead: "I'm Abbas Hachem, founder of Quantex. I kept seeing the same problems: slow websites, chatbots that invented answers and software nobody could change once the builder left. I started Quantex to build things that keep working after the handover.",
} as const;

export const ABOUT_STORY = {
  eyebrow: "Background",
  title: "Who is behind Quantex?",
  paragraphs: [
    "Quantex was founded by Abbas Hachem, a full-stack developer, who scopes each project, leads the build and answers your messages.",
    "We explain things in plain language, test the risky parts early, and hand over work your team can actually run. We choose the right tools for each project instead of forcing every client into the same template.",
  ],
} as const;

export const ABOUT_VALUES = [
  {
    index: "01",
    title: "Straight answers",
    body: "If a cheaper tool will do the job, we say so.",
  },
  {
    index: "02",
    title: "Risk first",
    body: "We test the part most likely to fail before building the rest.",
  },
  {
    index: "03",
    title: "Clear ownership",
    body: "Websites and custom software are yours. Hosted services are labelled as hosted, with the terms in writing.",
  },
  {
    index: "04",
    title: "A person in charge",
    body: "Our AI shows its evidence and hands uncertain cases to people.",
  },
] as const;

export const ABOUT_CAPABILITIES = {
  eyebrow: "Services",
  title: "What can Quantex build?",
  lead: "Pick one service or combine several. Everything is designed to work together, from your website to your assistant to the systems behind them.",
} as const;

export const ABOUT_CTA = {
  eyebrow: "Next step",
  title: "Ready to start a project?",
  lead: "Tell us what you need. We will reply within 24 hours with options and a realistic first step.",
  primaryLabel: "Start a project",
  primaryHref: "/contact",
  secondaryLabel: "See what we build",
} as const;
