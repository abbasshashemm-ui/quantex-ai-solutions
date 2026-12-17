import type { Article } from "./types";

export const PILOT_ARTICLE_EN: Article = {
  slug: "two-week-ai-pilot",
  title: "Test an AI Project in Two Weeks Before You Pay for a Big One",
  seoTitle: "How to Run a Two-Week AI Pilot | Quantex",
  description: "A day-by-day plan for testing an AI idea on your own data, with clear pass marks and a simple way to decide whether to build, change or stop.",
  summary:
    'Choose one task, collect real examples and agree on the pass mark before anyone builds anything. Then test for two weeks and decide: build, change or stop. A pilot that ends in "stop" is a success, because it saved you the cost of the full project.',
  datePublished: "2026-12-17",
  dateModified: "2026-12-17",
  displayDate: "December 17, 2026",
  readingTime: "3 min read",
  keywords: ["two-week AI pilot", "how to run an AI pilot", "test an AI project in two weeks", "AI pilot pass mark", "warning signs in an AI pilot offer"],
  sections: [
    {
      id: "why-not-full-system",
      heading: "Why not go straight to the full system?",
      paragraphs: [
        "A demo shows the best case. Your business runs on the other cases: the blurry scan, the customer who changes language mid-sentence, the supplier with a strange invoice. You only learn how a system handles those by trying it on your own material.",
      ],
    },
    {
      id: "before-you-start",
      heading: "Before you start",
      paragraphs: ["Write one page that answers four questions:"],
      list: [
        { title: "What is the task?", body: '"Read supplier invoices and fill in the purchase sheet" is clear. "Use AI in finance" is not.' },
        { title: "What does it cost today?", body: "Multiply how often it happens by how long it takes." },
        {
          title: "What is the pass mark?",
          body: "For example: 80 of 100 invoices need no correction, and no wrong total gets through without a warning. Set the pass mark first. If you wait for the results, almost any result can be made to look good.",
        },
        { title: "Who decides?", body: "Name one person." },
      ],
    },
    {
      id: "the-two-weeks",
      heading: "The two weeks",
      paragraphs: [],
      list: [
        {
          title: "Days 1-2: Collect",
          body: "Gather 50 to 100 real examples, including difficult ones. Remove or hide anything confidential if an outside tool will be used.",
        },
        { title: "Day 3: Record the right answers", body: "Someone who does the job writes down the correct result for each example." },
        { title: "Days 4-7: Build the smallest version", body: "It needs no login screen and no polish, only the one task." },
        { title: "Days 8-9: Test", body: "Use examples the builder hasn't seen. Count what was right, what was flagged and what was wrong without warning." },
        { title: "Days 10-12: Let the team use it", body: "Watch them. A correct tool that takes longer than the old way will be abandoned." },
        { title: "Days 13-14: Decide", body: "Compare the results with your one page." },
      ],
    },
    {
      id: "build-change-stop",
      heading: "Build, change or stop?",
      paragraphs: [],
      list: [
        { title: "It passed, and the team wants to keep it", body: "Build, starting with the part that saves the most time." },
        {
          title: "It failed in one clear, fixable way",
          body: "Change that and test once more. Give yourself one retry. A pilot that keeps being extended has become a project nobody approved.",
        },
        { title: "It failed in many different ways", body: "Stop, or choose a simpler task." },
        { title: "It passed but saves little time", body: "Stop." },
      ],
    },
    {
      id: "warning-signs",
      heading: "Warning signs in a pilot offer",
      paragraphs: [
        "The supplier wants to test on their own examples.",
        'The pass mark is "see how it goes".',
        "You won't see the failures.",
        "The pilot is free, but you must sign for the full system first.",
      ],
    },
    {
      id: "what-you-keep",
      heading: "What you should have at the end",
      paragraphs: [
        "Even if you stop, you should own the test examples with correct answers, the results including every failure, and a written estimate for the full build. With those, you can ask any other supplier to beat the score.",
      ],
    },
    {
      id: "next-step",
      heading: "What is the next step?",
      paragraphs: ["We run this as a fixed-fee workflow audit. If you go ahead with the full build, the fee comes off the price."],
    },
  ],
  faq: [
    {
      question: "Is two weeks always enough?",
      answer: "It's enough for one narrow task with examples ready. It isn't enough for connecting several systems or getting security approval.",
    },
    { question: "Should we pay for a pilot?", answer: "Usually, yes. A paid pilot gets proper attention, and you can expect to keep the results." },
    { question: "Can we do it ourselves?", answer: "Yes, if someone on your team has the time and skills. The plan is the same." },
  ],
};
