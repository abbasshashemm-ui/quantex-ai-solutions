import type { Article } from "./types";

export const DOCPROC_ARTICLE_EN: Article = {
  slug: "ai-document-processing",
  title: "AI Document Processing: What to Automate First",
  seoTitle: "AI Document Processing: What to Automate First | Quantex",
  description:
    "How to choose the right first document to automate, what accuracy really means, how to handle Arabic and scans, and how to keep errors out of your systems.",
  summary:
    "Start with a document you receive often, in a similar layout, where mistakes are easy to spot. Supplier invoices are a common choice. Leave contracts and unusual cases until later. Have a person approve the results until you've measured how often the system is right.",
  datePublished: "2026-12-17",
  dateModified: "2026-12-17",
  displayDate: "December 17, 2026",
  readingTime: "3 min read",
  keywords: [
    "AI document processing",
    "what to automate first",
    "which document to automate first",
    "document AI accuracy",
    "AI document processing Arabic and scans",
  ],
  sections: [
    {
      id: "what-it-does",
      heading: "What can it do?",
      paragraphs: [
        "Document AI does four different jobs, and it helps to know which one you need.",
        "Each one is harder to get right than it looks in a demo. Choose one to begin with.",
      ],
      list: [
        { title: "Sort", body: "Decide if a file is an invoice, an ID or a complaint." },
        { title: "Extract", body: "Pull out the supplier, date, total and line items." },
        { title: "Check", body: "Compare those details with an order, a rule or a price list." },
        { title: "Search", body: 'Answer "which contracts end in March?" and show the source.' },
      ],
    },
    {
      id: "which-first",
      heading: "Which document should go first?",
      paragraphs: [
        "Score each type from 1 to 5 on these questions, and start with the highest total.",
        "If a document arrives five times a month, type it in by hand.",
      ],
      list: [
        { title: "How many arrive each month?", body: "A high score means hundreds." },
        { title: "How similar are the layouts?", body: "A high score means nearly identical." },
        { title: "How clean are the files?", body: "A high score means digital PDFs, not photos." },
        { title: "How easy is an error to catch?", body: "A high score means a total that doesn't add up is obvious." },
        { title: "How little harm would a mistake do?", body: "A high score means it's caught before any payment." },
      ],
    },
    {
      id: "accuracy",
      heading: 'What does "95% accurate" mean?',
      paragraphs: [
        "On its own, very little. Imagine an invoice with ten fields. If each field is right 95% of the time and errors are independent, only about 60% of invoices will be completely correct.",
        "Ask for three numbers instead. First, how many whole documents needed no correction? Second, how many errors did the system flag itself? Third, how many errors got through without any warning?",
        "The third number decides whether you can trust it.",
      ],
    },
    {
      id: "stop-errors",
      heading: "How do you stop errors reaching your books?",
      paragraphs: [],
      list: [
        { title: "Check the math", body: "Line items should add up to the total." },
        { title: "Check against records", body: "The supplier and order number should already exist." },
        { title: "Look for duplicates", body: "The same invoice number twice needs a person." },
        { title: "Send doubtful items to someone", body: "Show the original next to the extracted value." },
        { title: "Never pay automatically", body: "Keep approval with a person." },
      ],
    },
    {
      id: "arabic-scans",
      heading: "What about Arabic and scans?",
      paragraphs: [
        "Both work, and both need testing on your own files. Look closely at names with several spellings, Arabic and Western numerals on the same page, dates in different orders, stamps over text and handwriting.",
        "A phone photo taken at an angle in poor light will cause more errors than any choice of AI model. Better scanning is often the cheapest improvement.",
      ],
    },
    {
      id: "first-month",
      heading: "A simple first month",
      paragraphs: [],
      list: [
        { title: "Week 1", body: "Collect 100 real documents, including ugly ones. Write down the correct values." },
        { title: "Week 2", body: "Run the system on them and measure the three numbers above." },
        { title: "Week 3", body: "Fix the most common failure and add the checks." },
        { title: "Week 4", body: "Run it beside the manual process and compare. If it doesn't save time by then, stop or choose another document." },
      ],
    },
  ],
  faq: [
    { question: "Do we need to replace our accounting system?", answer: "Usually not. Most systems can import a file or connect to other software." },
    {
      question: "Is it safe to upload our documents to a public AI tool?",
      answer: "Read the provider's terms and your client contracts first. If they rule it out, the system can run on your own computer.",
    },
    { question: "How long should we keep a person checking?", answer: "Until your own numbers show that errors are being caught. For payments, always." },
  ],
};
