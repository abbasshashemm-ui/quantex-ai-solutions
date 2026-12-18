export type FaqItem = {
  question: string;
  answer: string;
};

export const SITE_FAQ: FaqItem[] = [
  {
    question: "What does Quantex do?",
    answer:
      "We build AI systems, automation, custom software and websites. Our main focus is work where a wrong answer is expensive: checking documents, applying rules and answering customers accurately.",
  },
  {
    question: "Who will I work with?",
    answer:
      "Abbas Hachem, the founder. He scopes the project, leads the build and answers your messages.",
  },
  {
    question: "Can the AI run on our own servers?",
    answer:
      "Yes. For sensitive work we can run the model and the data on a machine inside your building, with nothing sent to an outside AI service.",
  },
  {
    question: "Will the AI make things up?",
    answer:
      "Any AI model can. We limit it by having it answer from your information, using fixed rules for decisions, testing difficult cases before launch and passing uncertain ones to a person.",
  },
  {
    question: "Will I own what you build?",
    answer:
      "For websites and custom software, yes: code, domain, accounts and content. Assistants are a monthly service that we host, and your content and conversation records remain yours.",
  },
  {
    question: "What does it cost?",
    answer:
      "Websites start at $700, SEO at $250 a month and assistants at $120 a month plus setup. Automation and custom software get a fixed quote after a short call.",
  },
  {
    question: "Do you work outside Lebanon?",
    answer:
      "Yes. We are based in Beirut and work remotely with clients abroad.",
  },
];
