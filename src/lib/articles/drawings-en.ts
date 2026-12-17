import type { Article } from "./types";

export const DRAWINGS_ARTICLE_EN: Article = {
  slug: "ai-drawing-compliance-checks",
  title: "Can AI Check Building Drawings Against Regulations?",
  seoTitle: "AI Drawing Checks for Engineers, Developers and Permit Teams | Quantex",
  description:
    "Which building rules software can check from PDF, DXF and DWG drawings, which still need an engineer, and how to prepare files for reliable results.",
  summary:
    "Partly. Software can reliably check rules that come down to a measurement, such as setbacks, corridor widths and parking bay sizes, if the drawing is clean and its scale can be proven. Rules that need judgment still belong to an engineer or a permit officer. The best use is to clear the repetitive first pass.",
  datePublished: "2026-12-17",
  dateModified: "2026-12-17",
  displayDate: "December 17, 2026",
  readingTime: "3 min read",
  keywords: [
    "AI drawing checks",
    "can AI check building drawings against regulations",
    "AI drawing compliance checks",
    "which building rules can be checked automatically",
    "how to prepare drawings for AI checks",
  ],
  sections: [
    {
      id: "which-rules",
      heading: "Which rules can be checked automatically?",
      paragraphs: [
        "A simple test helps. If two engineers would always reach the same answer with a ruler and the rulebook, software can probably check it. If they might disagree, it needs a person.",
      ],
      list: [
        {
          title: "Usually suitable",
          body: "Setbacks and plot coverage, parking bay dimensions and counts, corridor and stair widths, and missing sheets or title block details.",
        },
        {
          title: "Needs help from a person",
          body: "Room use when labels are unclear, rules with exceptions, heights taken from several sheets, and conflicting dimensions.",
        },
        { title: "Leave to a professional", body: "Structural safety, fire strategy, design quality, and final approval." },
      ],
    },
    {
      id: "file-type",
      heading: "Does the file type matter?",
      paragraphs: [
        "It matters a lot.",
        "To see which PDF you have, zoom in as far as you can. Lines that stay sharp are vector. Lines that turn into blocks are a scan.",
      ],
      list: [
        { title: "DWG and DXF", body: "Hold real geometry and layers, so they are the best starting point." },
        { title: "Vector PDF", body: "Keeps the lines but often loses the layers and joins. It can work with more effort." },
        { title: "Scanned PDF or photo", body: "Is only an image. Measurements taken from it are much less reliable." },
      ],
    },
    {
      id: "how-it-works",
      heading: "How does a check work?",
      paragraphs: [
        "1. Identify each sheet from its title block.",
        "2. Recover the true scale and compare it with dimensions printed on the sheet.",
        "3. Work out what the lines represent: walls, plot boundary, parking bays.",
        "4. Measure, and compare the result with the rule.",
        "5. Show the finding on the drawing, next to the clause.",
        "6. Send unclear items to a person.",
        "Step 3 is the hard one. A drawing is made for people, who know that two parallel lines are a wall. Software has to prove it.",
      ],
    },
    {
      id: "prepare-drawings",
      heading: "How can you prepare your drawings?",
      paragraphs: [
        "Export from CAD. Don't print and scan. Use consistent layer names across the whole package. Draw plot boundaries and rooms as closed shapes. Put the scale on every sheet and include key dimensions. Don't type over dimensions by hand. The text and the geometry will disagree.",
        "These habits help human reviewers too.",
      ],
    },
    {
      id: "who-benefits",
      heading: "Who benefits?",
      paragraphs: [],
      list: [
        { title: "Permit teams", body: "Get a consistent first review, with evidence attached." },
        { title: "Engineering and architecture firms", body: "Catch simple errors before submission, when they're cheap to fix." },
        { title: "Developers", body: "Can check a consultant's package against their own design standards." },
      ],
    },
    {
      id: "ten-rules",
      heading: "Start with ten rules",
      paragraphs: [
        "Don't begin with the whole rulebook. Pick ten rules your team checks most often, and gather past packages where you already know the right answers. Run the system on them and count three things: correct findings, wrong findings and items it couldn't verify.",
        'Wrong findings matter most. A missed item that is clearly marked "not verified" is safe. A confident wrong pass is not.',
        "Pick the rule your team is most tired of checking. We'll tell you whether software can take it over.",
      ],
    },
  ],
  faq: [
    { question: "Will this replace permit officers?", answer: "No. It reduces measuring and leaves more time for judgment." },
    { question: "Can it work without sending drawings to the cloud?", answer: "Yes. The checks and the AI model can run on a machine in your own office." },
    { question: "Can it handle our local regulations?", answer: "Yes, but each rule has to be written out and confirmed by someone who knows the code." },
  ],
};
