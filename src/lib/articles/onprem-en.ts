import type { Article } from "./types";

export const ONPREM_ARTICLE_EN: Article = {
  slug: "on-premises-ai-guide",
  title: "On-Premises AI: When Your Documents Can't Go to the Cloud",
  seoTitle: "On-Premises AI: A Practical Guide for Businesses",
  description: "What on-premises AI is, when it's worth the cost, what hardware and upkeep it needs, and when a cloud service is the better choice.",
  summary:
    "On-premises AI runs on a machine you control, so your documents never go to an outside AI provider. It makes sense when contracts, regulation or client trust rule out the cloud. It costs more to set up, and you become responsible for looking after it. If your data isn't sensitive, a cloud service is usually the better choice.",
  datePublished: "2026-12-17",
  dateModified: "2026-12-17",
  displayDate: "December 17, 2026",
  readingTime: "4 min read",
  keywords: [
    "on-premises AI",
    "what does on-premises AI mean",
    "what does on-premises AI cost",
    "what to ask an on-premises AI supplier",
    "on-premises AI or cloud AI",
  ],
  sections: [
    {
      id: "what-it-means",
      heading: "What does on-premises AI mean?",
      paragraphs: [
        "When you use a typical AI tool, your text travels to the provider's servers and the answer comes back. With on-premises AI, the model itself is installed on a computer in your office or server room.",
        "This is possible because many capable models are released with downloadable weights. You can run them without sending each request to the company that made them. Check the license, since some restrict commercial use.",
        "Two related terms are often confused:",
      ],
      list: [
        { title: "Private cloud", body: "The system runs on rented servers reserved for you. Your data still leaves the building." },
        { title: "Air-gapped", body: "The machine has no internet connection at all. This is the strictest option and the hardest to update." },
      ],
    },
    {
      id: "when-worth-it",
      heading: "When is it worth it?",
      paragraphs: [
        "Consider it if at least one of these is true:",
        "A client contract forbids sharing files with third parties.",
        "You handle medical, legal, financial or government records.",
        "A leaked document would do serious damage.",
        "Your site has poor or no internet access.",
      ],
    },
    {
      id: "wrong-choice",
      heading: "When is it the wrong choice?",
      paragraphs: [
        "Don't pay for it because it sounds safer. Cloud AI is usually better if you handle public or low-risk information, need the strongest available model or have nobody to look after a server.",
        "An on-premises system can also be insecure. A server with weak passwords and no updates is worse than a well-run cloud service.",
      ],
    },
    {
      id: "what-you-need",
      heading: "What do you need to run it?",
      paragraphs: [],
      list: [
        {
          title: "A suitable computer",
          body: "The main limit is memory the AI can use quickly. Larger models need more of it, and so does serving several people at once. Choose the model and test it on your task first, then buy the hardware.",
        },
        {
          title: "A narrow task",
          body: "Smaller local models do well at focused work, such as pulling fields from a form or explaining a finding. They are weaker at open-ended reasoning.",
        },
        { title: "Someone responsible", body: "Updates, backups, access rights and monitoring need an owner." },
      ],
    },
    {
      id: "cost",
      heading: "What does it cost?",
      paragraphs: [
        "The costs fall into four parts: hardware, the software build, electricity and maintenance. There is usually no fee per question, so heavy use favors on-premises. Light use favors the cloud.",
        "Ask every supplier for the cost over three years, including support. The purchase price alone will mislead you.",
      ],
    },
    {
      id: "supplier-questions",
      heading: "What should you ask a supplier?",
      paragraphs: [
        "Does anything leave the building, including error reports and usage data?",
        "Which model do you use, and does its license allow our use?",
        "How are updates installed if the machine is offline?",
        "Who can see the documents, and is every access logged?",
        "What happens when the system isn't sure?",
        "Can another company maintain it if you disappear?",
        "Ask to see the system work with the network cable unplugged. It's a simple test, and a truly local system will pass it.",
      ],
    },
    {
      id: "next-step",
      heading: "Not sure which you need?",
      paragraphs: ["Tell us what kind of documents you handle and who is allowed to see them. We'll tell you if the cloud is good enough."],
    },
  ],
  faq: [
    {
      question: "Is on-premises AI as good as ChatGPT?",
      answer: "Not for everything. The strongest cloud models are more capable overall. For a narrow, well-tested task, a local model can be good enough.",
    },
    {
      question: "Does Lebanese law require data to stay in the country?",
      answer:
        "Lebanon's main data protection text is Law 81 of 2018, and published summaries differ on how it treats transfers abroad. Ask a Lebanese lawyer about your own case, and check your client contracts too.",
    },
    {
      question: "Can we start in the cloud and move later?",
      answer: "Yes, if it's planned from the start. Test with sample documents that contain nothing sensitive.",
    },
  ],
};
