import { LocalLink } from "@/components/ui/LocalLink";
import { PRICE_GROUPS, type PricePlan } from "@/lib/pricing/data";
import { SITE_FAQ } from "@/lib/seo/faq";
import { CONTACT } from "@/lib/site/contact";
import { PROCESS } from "@/lib/site/process";
import { SERVICES } from "@/lib/services/data";
import { AssistantButton } from "../AssistantButton";
import { AskSection } from "./AskSection";
import { EacmlCheck } from "./EacmlCheck";
import { HeroScene } from "./HeroScene";
import { PriceTable, type PriceRow } from "./PriceTable";
import { ringTriangles } from "./rings";
import { SampleChat } from "./SampleChat";
import { SiteCheckBand } from "./SiteCheckBand";
import { WorkExploded } from "./WorkExploded";

const FAQ_PICKS = ["What does Quantex do?", "Who is behind Quantex?", "Can Quantex build a chatbot for WhatsApp?", "Will I own what you build?"];

const STRIKES = [
  { word: "All the same", answer: "Designed for one business.", proof: "No two projects below look alike." },
  { word: "Slow on phones", answer: "Fast on the phone your customer has.", proof: "Check yours in 20 seconds." },
  { word: "Unmaintainable", answer: "Engineered, documented, yours.", proof: "Fire us any time. You keep everything." },
];

function priceOf(plan: PricePlan): string {
  const base = plan.price.startsWith("From") ? plan.price : `From ${plan.price}`;
  return plan.period ? `${base} ${plan.period}` : base;
}

function priceRows(): PriceRow[] {
  return [...SERVICES]
    .sort((a, b) => a.index - b.index)
    .map((service) => {
      const group = PRICE_GROUPS.find((g) => g.serviceSlug === service.slug);
      return {
        slug: service.slug,
        label: service.nav.label,
        tagline: service.nav.tagline,
        from: group?.plans[0] ? priceOf(group.plans[0]) : "Quoted",
        plans: group ? group.plans.map((plan) => ({ id: plan.id, name: plan.name, price: priceOf(plan) })) : [],
      };
    });
}

/**
 * The English home page, drawn as one continuous sheet: the mark turning into
 * engineering, one question that reshapes the page, the proof, and the price.
 */
export function HomePage() {
  const assistantFrom = PRICE_GROUPS.find((g) => g.id === "assistants")?.plans[0];
  const faq = FAQ_PICKS.flatMap((q) => SITE_FAQ.filter((item) => item.question === q));

  return (
    <>
      <span className="spine" aria-hidden />
      <HeroScene
        rings={ringTriangles()}
        labels={{
          rule: ["7.8% of the edge,", "every corner, every ring"],
          count: "17 rings · 1 rule · 0 magic",
          hint: "Scroll ↓ to turn it",
          fig: "Fig. 1 —",
        }}
        copy={
          <>
            <p className="scene__eyebrow mono">Beirut AI studio · 10+ paying clients · Replies within 24 hours</p>
            <h1 id="hero-title">
              <span className="p1">It looks like magic.</span> <span className="p2">Turn it,</span>{" "}
              <span className="p3">and it&apos;s engineering.</span>
            </h1>
            <p className="lede">
              AI got big. Most businesses got a chatbot. We build websites designed for one business, and AI that does the work:
              books the table, quotes the job, checks 92 building rules.
            </p>
            <div className="cta">
              <a className="btn btn--sig" href="#check">
                Check your site in 20 seconds
              </a>
              <a className="btn" href="#work">
                See the work
              </a>
            </div>
          </>
        }
      />

      <AskSection />

      <section className="band" aria-labelledby="problem-title">
        <p className="tag mono">
          <span>The problem</span>
        </p>
        <h2 id="problem-title" className="sr-only">
          What is wrong with most websites now
        </h2>
        <p className="prob-intro">
          Anyone can generate a website now. That&apos;s why they all look the same, and why most of them are:
        </p>
        <ul className="strikes">
          {STRIKES.map((s) => (
            <li key={s.word}>
              <s>{s.word}</s>
              <p>
                <b>{s.answer}</b>
                <span className="dim">{s.proof}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <WorkExploded />

      <section className="band ai" aria-labelledby="ai-title">
        <p className="tag mono">
          <span>AI as a tool</span>
        </p>
        <div>
          <h2 id="ai-title">
            It doesn&apos;t chat. <em>It books the table.</em>
          </h2>
          <p className="lede">
            An assistant that answers only from your own information, books, quotes and qualifies, and hands over to a person when
            one is needed.
          </p>
          <dl className="facts">
            <div>
              <dt className="mono">Channels</dt>
              <dd>Web + WhatsApp</dd>
            </div>
            {assistantFrom ? (
              <div>
                <dt className="mono">From</dt>
                <dd>
                  {assistantFrom.price.replace(/^From /, "")} {assistantFrom.period}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="mono">Who decides</dt>
              <dd>Your rules</dd>
            </div>
          </dl>
          <div className="cta">
            <AssistantButton className="btn btn--sig">Try ours now</AssistantButton>
            <LocalLink href="/services/custom-intelligent-chatbots" className="btn">
              How assistants work
            </LocalLink>
          </div>
        </div>
        <SampleChat />
      </section>

      <EacmlCheck />

      <section className="band" id="prices" aria-labelledby="prices-title">
        <p className="tag mono">
          <span>Prices</span>
        </p>
        <div className="svc">
          <div>
            <h2 id="prices-title">
              Six things we build. <em>Prices on the page.</em>
            </h2>
            <p className="dim" style={{ marginTop: 14 }}>
              USD, from prices, confirmed after a short call.
            </p>
            <LocalLink href="/pricing" className="more">
              Every plan and what it includes <span aria-hidden>→</span>
            </LocalLink>
          </div>
          <PriceTable rows={priceRows()} />
        </div>
        <div style={{ marginTop: "clamp(56px, 8vw, 96px)" }}>
          <SiteCheckBand />
        </div>
      </section>

      <section className="band low" aria-label="How it works, and questions">
        <p className="tag mono">
          <span>How it works</span>
        </p>
        <div>
          <h2>{PROCESS.heading}</h2>
          <ol className="steps">
            {PROCESS.stages.map((stage) => (
              <li key={stage.n}>
                <span>{stage.n}</span>
                <p style={{ margin: 0 }}>
                  <b>{stage.title}.</b>{" "}
                  <span className="dim">{stage.body}</span>
                </p>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h2>What do people ask us?</h2>
          <div className="faq">
            {faq.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="band close" aria-labelledby="close-title">
        <h2 id="close-title">
          If it works here, <em>it works anywhere.</em>
        </h2>
        <p className="lede">
          Built in Beirut, where it has to work in three languages, on WhatsApp, on a slow phone.
        </p>
        <div className="cta">
          <LocalLink href="/contact" className="btn btn--sig" data-conversion="cta_click" data-conversion-location="home_close">
            Start a project
          </LocalLink>
          <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="btn" data-conversion="whatsapp_click" data-conversion-location="home_close">
            Message us on WhatsApp
          </a>
        </div>
      </section>
    </>
  );
}
