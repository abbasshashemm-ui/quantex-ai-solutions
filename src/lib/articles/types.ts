export type ArticleSection = {
  id: string;
  heading: string;
  paragraphs: string[];
  list?: { title: string; body: string }[];
};

export type Article = {
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  summary: string;
  datePublished: string;
  dateModified: string;
  displayDate: string;
  readingTime: string;
  keywords: string[];
  sections: ArticleSection[];
  faq: { question: string; answer: string }[];
  /** Outside pages the guide's facts come from, listed at its close. */
  sources?: { label: string; href: string }[];
};
