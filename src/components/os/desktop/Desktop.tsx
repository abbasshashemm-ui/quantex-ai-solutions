import Image from "next/image";
import Link from "next/link";
import { LocalLink } from "@/components/ui/LocalLink";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { articlePath, getArticleListing } from "@/lib/articles";
import { ABOUT_STATS } from "@/lib/site/about";
import { AI_ARTICLE_PATH } from "@/lib/site/ai-in-lebanon";
import { CONTACT } from "@/lib/site/contact";
import { PROCESS } from "@/lib/site/process";
import { SITE_FAQ } from "@/lib/seo/faq";
import { GALLERY_PROJECT_IDS, PROJECTS } from "@/lib/projects/data";
import { SERVICES } from "@/lib/services/data";
import { ASK_UI } from "@/lib/visitor/ui";
import { buildCommandIndex } from "../command-index";
import { CommandBar } from "../CommandBar";
import { OpenAssistantButton } from "./DesktopClient";
import { Widget } from "./Widget";

const FEATURED_GUIDES = [
  articlePath("en", "get-recommended-by-chatgpt-and-ai-search"),
  AI_ARTICLE_PATH,
  articlePath("en", "ai-for-restaurants-lebanon"),
];

const PROMISES = [
  { title: "You own everything", body: "Code, domain and accounts are handed over to you." },
  { title: "Reply within 24 hours", body: "Message us and you get a real answer, not a form letter." },
  { title: "A direct line", body: "You talk to the person building it, on WhatsApp or email." },
] as const;

/**
 * The home page is the desktop of Quantex OS: one line that says what the
 * studio does, the command bar that answers "where do I start?", and the
 * apps laid out as panes. Everything here is in the server's HTML.
 */
export function Desktop() {
  const ui = ASK_UI.en;
  const guides = getArticleListing("en");
  const featured = FEATURED_GUIDES.flatMap((href) => guides.filter((guide) => guide.href === href));
  const gallery = GALLERY_PROJECT_IDS.flatMap((id) => PROJECTS.filter((project) => project.id === id)).slice(0, 4);
  const flagship = PROJECTS.find((project) => project.status === "in-progress");

  return (
    <>
      <section className="os-hero" aria-labelledby="os-hero-title">
        <p className="os-hero__eyebrow">
          <span className="os-live" aria-hidden /> Beirut AI studio · 10+ paying clients · Replies within 24 hours
        </p>
        <h1 id="os-hero-title" className="os-hero__title">
          Websites that win customers. <span>Assistants that answer them.</span>
        </h1>
        <p className="os-hero__ask">{ui.question.join(" ")}</p>
        <CommandBar index={buildCommandIndex("en")} lang="en" variant="desktop" />
      </section>

      <div className="os-panes">
        <Widget id="readme" app="Read me" glyph="about" heading="What does Quantex do?" open={{ href: "/about", label: "About" }} className="os-widget--readme">
          <div className="os-prose">
            <p>
              Quantex is a Beirut studio. We build websites that turn visitors into customers, and AI assistants that
              answer customer questions on your website and WhatsApp—plus the custom software, automation and search
              work behind your business.
            </p>
            <p>
              Assistants are trained on your own information, such as your products, prices and policies, and they hand
              the conversation to a real person whenever one is needed. Websites are fast, clear and easy to find on
              Google.
            </p>
            <p>
              We use the right tools for each project, you own everything we build, and you work directly with the
              person leading the work.
            </p>
          </div>
          <dl className="os-stats" aria-label="Quantex at a glance">
            {ABOUT_STATS.map((stat) => (
              <div key={stat.label}>
                <dd dir="ltr">{stat.value}</dd>
                <dt>{stat.label}</dt>
              </div>
            ))}
          </dl>
        </Widget>

        <Widget id="assistant" app="Assistant" glyph="assistant" heading="Ask the studio anything" className="os-widget--assistant">
          <p className="os-widget__text">
            <span className="os-live" aria-hidden /> Live, not a sample. This is the kind of assistant we build for
            clients. Ask it about websites, assistants or pricing, or talk to a person any time.
          </p>
          <div className="os-widget__actions">
            <OpenAssistantButton label="Open the assistant" />
            <a
              href={CONTACT.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="os-button"
              data-conversion={CONVERSION_EVENTS.WHATSAPP_CLICK}
              data-conversion-location="desktop_assistant"
            >
              Talk to a person
            </a>
          </div>
        </Widget>

        <Widget id="work" app="Work" glyph="work" heading="Work we have shipped" open={{ href: "/work", label: "Open Work" }} className="os-widget--work">
          <p className="os-widget__text">Websites and apps running today for businesses in Lebanon and the region.</p>
          <ul className="os-thumbs">
            {gallery.map((project) => (
              <li key={project.id}>
                <LocalLink href={`/work#${project.slug}`} className="os-thumb">
                  {project.imageSrc ? (
                    <Image
                      src={project.imageSrc}
                      alt={project.imageAlt ?? project.title}
                      width={project.imageWidth ?? 1600}
                      height={project.imageHeight ?? 1000}
                      sizes="(min-width: 1100px) 220px, 45vw"
                      className="os-thumb__image"
                    />
                  ) : null}
                  <span className="os-thumb__name">{project.title}</span>
                </LocalLink>
              </li>
            ))}
          </ul>
          {flagship ? (
            <p className="os-widget__note">
              In progress: <LocalLink href="/work/eacml-copilot">{flagship.title}</LocalLink>, {flagship.description.charAt(0).toLowerCase() + flagship.description.slice(1)}
            </p>
          ) : null}
        </Widget>

        <Widget id="solutions" app="Services" glyph="services" heading="One studio, six ways to grow" open={{ href: "/services", label: "Open Services" }}>
          <p className="os-widget__text">
            Start with a website and an assistant, or pick exactly what you need. Everything is designed to work together.
          </p>
          <ul className="os-list">
            {SERVICES.map((service) => (
              <li key={service.slug}>
                <LocalLink
                  href={`/services/${service.slug}`}
                  className="os-list__row"
                  data-conversion={CONVERSION_EVENTS.SERVICE_CLICK}
                  data-conversion-location="desktop"
                >
                  <span className="os-list__title">{service.nav.label}</span>
                  <span className="os-list__hint">{service.nav.tagline}</span>
                </LocalLink>
              </li>
            ))}
          </ul>
        </Widget>

        <Widget id="site-check" app="Site check" glyph="site-check" heading="Can customers and AI find your website?" open={{ href: "/site-check", label: "Open" }}>
          <p className="os-widget__text">
            Free tool · 20 seconds. Get a score for Google, AI search and mobile speed, with a fix list in plain words.
          </p>
          <form action="/site-check" method="get" className="os-inline-form">
            <label className="sr-only" htmlFor="desktop-site-check">{ui.checkInput}</label>
            <input id="desktop-site-check" name="url" type="text" inputMode="url" placeholder="yourbusiness.com" autoComplete="url" />
            <button type="submit" className="os-button os-button--primary">Check it</button>
          </form>
        </Widget>

        <Widget id="process" app="Process" glyph="about" heading={PROCESS.heading}>
          <p className="os-widget__text">{PROCESS.support}</p>
          <ol className="os-steps">
            {PROCESS.stages.map((stage) => (
              <li key={stage.n}>
                <span className="os-steps__n" aria-hidden>{stage.n}</span>
                <span>
                  <strong>{stage.title}</strong>
                  <span className="os-steps__body">{stage.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </Widget>

        <Widget id="guides" app="Guides" glyph="guides" heading="Read before you spend" open={{ href: "/insights", label: "All guides" }}>
          <ul className="os-list">
            {featured.map((guide) => (
              <li key={guide.href}>
                <Link href={guide.href} className="os-list__row">
                  <span className="os-list__title">{guide.title}</span>
                  <span className="os-list__hint">{guide.readingTime}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Widget>

        <Widget id="faq" app="Questions" glyph="guides" heading="What do people ask us?" className="os-widget--faq">
          <ul className="os-faq">
            {SITE_FAQ.map((item) => (
              <li key={item.question}>
                <details>
                  <summary>
                    <h3>{item.question}</h3>
                  </summary>
                  <p>{item.answer}</p>
                </details>
              </li>
            ))}
          </ul>
        </Widget>

        <Widget id="start" app="Contact" glyph="contact" heading="Tell us about your business" open={{ href: "/contact", label: "Open Contact" }} className="os-widget--start">
          <ul className="os-promises">
            {PROMISES.map((promise) => (
              <li key={promise.title}>
                <strong>{promise.title}</strong>
                <span>{promise.body}</span>
              </li>
            ))}
          </ul>
          <div className="os-widget__actions">
            <LocalLink
              href="/contact"
              className="os-button os-button--primary"
              data-conversion={CONVERSION_EVENTS.CTA_CLICK}
              data-conversion-location="desktop_start"
            >
              Start a project
            </LocalLink>
            <a
              href={CONTACT.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="os-button"
              data-conversion={CONVERSION_EVENTS.WHATSAPP_CLICK}
              data-conversion-location="desktop_start"
            >
              Message us on WhatsApp
            </a>
          </div>
        </Widget>
      </div>
    </>
  );
}
