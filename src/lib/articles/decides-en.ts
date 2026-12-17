import type { Article } from "./types";

export const DECIDES_ARTICLE_EN: Article = {
  slug: "why-our-ai-never-decides",
  title: "Why Our AI Never Decides",
  seoTitle: "Why Our AI Never Decides: Rules Engines vs Language Models | Quantex",
  description: "We're building an AI platform that checks drawings against regulations. The AI isn't allowed to pass or fail anything. Here's why.",
  summary:
    "We're building a platform that checks drawing packages against planning and building regulations. It has an AI assistant, and that assistant isn't allowed to pass or fail anything. Ordinary code makes those calls, and a person has the last word.",
  datePublished: "2026-12-17",
  dateModified: "2026-12-17",
  displayDate: "December 17, 2026",
  readingTime: "3 min read",
  keywords: [
    "rules engine vs language model",
    "AI that checks drawings against regulations",
    "why our AI never decides",
    "AI that says cannot verify",
    "test for any AI supplier",
  ],
  sections: [
    {
      id: "fluent-but-wrong",
      heading: "A fluent answer can still be wrong",
      paragraphs: [
        "People sometimes expect the opposite from an AI company. This is why we chose it.",
        "A language model predicts likely text. That makes it very good at explaining, summarizing and finding the right paragraph. It also means a wrong answer can sound as confident as a right one.",
        "Take a rule that says a corridor must be at least 1.5 meters wide. The drawing shows 1.48. Comparing those two numbers is arithmetic, and a few lines of code get it right every time. Asking a language model adds risk and gains nothing.",
      ],
    },
    {
      id: "split-the-work",
      heading: "So we split the work",
      paragraphs: [],
      list: [
        {
          title: "The rules engine decides what it can measure",
          body: "Each rule is written down as data: what to measure, the limit, and the clause it comes from. The same drawing gives the same result every time.",
        },
        {
          title: "The AI explains",
          body: "It puts a finding in plain language, finds the relevant clause and asks the reviewer when something is unclear. Its text is checked too, so it can't slip in a number the engine never produced.",
        },
        { title: "The person judges", body: "A reviewer sees the evidence on the drawing, then accepts it or overrides it with a reason. Both go in the log." },
      ],
    },
    {
      id: "cannot-verify",
      heading: 'The most useful answer is sometimes "cannot verify"',
      paragraphs: [
        "Real drawings are messy. Scales are missing, lines don't meet and labels contradict the geometry. A system that must always answer pass or fail will end up guessing.",
        "Ours has another option: it says it can't verify the item and explains what is missing. That can look like weakness in a demo. In real use, it's the reason a reviewer can trust the other results.",
      ],
    },
    {
      id: "what-it-costs",
      heading: "What this costs us",
      paragraphs: [
        "This approach is slower to build. Someone has to turn each regulation into a precise rule, and regulations are often vague. Some questions have to go back to the authority that wrote them.",
        'It also handles only what can be written as a rule. "Is this staircase wide enough?" works. "Is this building attractive?" does not, and we wouldn\'t pretend otherwise.',
      ],
    },
    {
      id: "when-not-needed",
      heading: "When you don't need any of this",
      paragraphs: [
        "If AI is drafting an email or suggesting tags for photos, a mistake costs a few seconds. Let the model do it and have someone glance at the result.",
        "Use the stricter design when a wrong answer costs money, breaks a rule or has to be defended later.",
      ],
    },
    {
      id: "supplier-test",
      heading: "A test for any AI supplier",
      paragraphs: [
        "Ask three questions:",
        "1. If I run the same document twice, will I get the same result?",
        "2. Can you show me exactly where this finding came from?",
        "3. What does the system do when it doesn't know?",
        'If the third answer is "that doesn\'t happen", keep looking.',
      ],
    },
    {
      id: "next-step",
      heading: "Do you check documents against rules by hand?",
      paragraphs: ["Show us one rule and we'll tell you if a machine can check it."],
    },
  ],
  faq: [],
};
