import Link from "next/link";
import type { ReactNode } from "react";
import { AnswerNote } from "@/components/visitor/AnswerNote";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { PRICE_GROUPS_FR } from "@/lib/i18n/pricing-fr";
import { PRICE_GROUPS } from "@/lib/pricing/data";
import { PRICE_GROUPS_AR } from "@/lib/pricing/data-ar";
import { BOOK_MESSAGE, type ServiceCopy } from "@/lib/services/copy";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import { ServiceGuides } from "../ServiceGuides";
import { TalkChat, TalkComposer, TalkSlot } from "./TalkChat";
import { TalkWorld } from "./TalkWorld";

const SLUG = "custom-intelligent-chatbots";

/** The assistants page's own words, beyond those every service page shares. */
const COPY = {
  en: {
    system: "SYS-02",
    board: {
      web: "Website",
      whatsapp: "WhatsApp",
      products: "Products",
      prices: "Prices",
      policies: "Policies",
      person: "A person",
      closed: "Not answered",
      booking: "Booking",
      crm: "CRM",
      support: "Support",
      card: "What it knows",
      record: "Recorded",
    },
    typing: "Typing",
    customer: "Customer",
    assistant: "Assistant",
    team: "Quantex · a person",
    you: "You",
    live: "Live",
    asks: ["What is it, in plain words?", "What do I get?", "How does it work?", "What does it cost?", "Can I talk to a person?"],
    handover: "Of course. Handing you over now.",
    handed: "Handed over to a person",
    step: "Step",
    ask: "Ask the assistant",
    placeholder: "Ask it anything about Quantex",
    send: "Send",
    note: "Live · our real assistant",
    suggestions: ["Does it speak Arabic?", "Can it take bookings?", "What do you need from me?"],
    error: "The assistant can't answer right now.",
    retry: "Try again",
  },
  ar: {
    system: "SYS-02",
    board: {
      web: "الموقع",
      whatsapp: "واتساب",
      products: "المنتجات",
      prices: "الأسعار",
      policies: "السياسات",
      person: "شخص حقيقي",
      closed: "لا يُجاب",
      booking: "الحجز",
      crm: "CRM",
      support: "الدعم",
      card: "ما يعرفه",
      record: "مسجَّلة",
    },
    typing: "يكتب",
    customer: "العميل",
    assistant: "المساعد",
    team: "كوانتكس · شخص حقيقي",
    you: "أنت",
    live: "مباشر",
    asks: ["ما هو، بكلمات بسيطة؟", "على ماذا أحصل؟", "كيف يعمل؟", "كم يكلّف؟", "هل يمكنني التحدث إلى شخص؟"],
    handover: "بالتأكيد. أحوّلك الآن.",
    handed: "تم التحويل إلى شخص حقيقي",
    step: "الخطوة",
    ask: "اسأل المساعد",
    placeholder: "اسأله أي شيء عن كوانتكس",
    send: "إرسال",
    note: "مباشر · مساعدنا الحقيقي",
    suggestions: ["هل يتكلم العربية؟", "هل يستطيع أخذ الحجوزات؟", "ماذا تحتاجون مني؟"],
    error: "المساعد لا يستطيع الرد الآن.",
    retry: "حاول مجدداً",
  },
  fr: {
    system: "SYS-02",
    board: {
      web: "Site web",
      whatsapp: "WhatsApp",
      products: "Produits",
      prices: "Prix",
      policies: "Règles",
      person: "Une personne",
      closed: "Sans réponse",
      booking: "Agenda",
      crm: "CRM",
      support: "Support",
      card: "Ce qu'il sait",
      record: "Journal",
    },
    typing: "Écrit",
    customer: "Client",
    assistant: "Assistant",
    team: "QUANTEX · une personne",
    you: "Vous",
    live: "En direct",
    asks: ["C'est quoi, en clair ?", "Qu'est-ce que j'obtiens ?", "Comment ça marche ?", "Combien ça coûte ?", "Je peux parler à quelqu'un ?"],
    handover: "Bien sûr. Je vous passe à une personne.",
    handed: "Conversation transmise à une personne",
    step: "Étape",
    ask: "Demander à l'assistant",
    placeholder: "Posez-lui une question sur QUANTEX",
    send: "Envoyer",
    note: "En direct · assistant réel",
    suggestions: ["Parle-t-il arabe ?", "Peut-il prendre des réservations ?", "De quoi avez-vous besoin ?"],
    error: "L'assistant ne peut pas répondre pour le moment.",
    retry: "Réessayer",
  },
} as const;

/** Which of the service's deliverables is the way to update what the assistant knows: the board's card lifts out for it. */
const UPDATE = 4;

const PRICES = { en: PRICE_GROUPS, ar: PRICE_GROUPS_AR, fr: PRICE_GROUPS_FR };

/**
 * AI assistants, as one conversation. A chrome switchboard is held on screen
 * for the whole page, with everything the service delivers on its face: the
 * lines in, what the assistant knows, what it does not answer, a person, the
 * record, and the lines out. Beside it the page is a customer asking and the
 * assistant answering: what it is, what you get, how it works, what it costs,
 * and last a handover to a person, which is where the page ends and where its
 * calls to action are. Each question sends the board's cord to the socket
 * that answers it. The bar at the foot of the page asks the site's real
 * assistant, and its answers join the conversation.
 */
export function ChatbotsPage({ copy }: { copy: ServiceCopy }) {
  const { t, ui, locale, path } = copy;
  const words = COPY[locale];
  const rtl = copy.dir === "rtl";
  const back = rtl ? "→" : "←";
  const arrow = rtl ? "←" : "→";
  const prices = PRICES[locale].find((group) => group.serviceSlug === SLUG);

  /** One exchange: the customer's question as the part's heading, then what the assistant says. */
  const turn = (index: number, children: ReactNode, handover = false) => (
    <section className="talk-turn" aria-labelledby={`talk-ask-${index}`} data-talk-turn={index} data-talk-handover={handover || undefined}>
      <header className="talk-ask" data-talk-ask data-reveal>
        <p className="talk-code">
          {String(index).padStart(2, "0")} · {words.customer}
        </p>
        <h2 id={`talk-ask-${index}`} className="alu-display talk-ask__text">
          {words.asks[index - 1]}
        </h2>
      </header>
      {children}
      <TalkSlot index={index} />
    </section>
  );

  return (
    <article lang={copy.htmlLang} dir={copy.dir} className={`talk-page${rtl ? " rtl-page" : ""}`}>
      <TalkChat
        labels={{
          you: words.you,
          assistant: words.assistant,
          live: words.live,
          typing: words.typing,
          error: words.error,
          retry: words.retry,
          whatsapp: ui.whatsapp,
          ask: words.ask,
          placeholder: words.placeholder,
          send: words.send,
          note: words.note,
          suggestions: [...words.suggestions],
        }}
      >
        <div className="talk-body">
          <TalkWorld rtl={rtl} labels={words.board} />

          <header className="talk-hero">
            <Link href={path("/#solutions")} data-interactive className="page-back">
              {back} {ui.allServices}
            </Link>
            <p className="talk-code talk-hero__system">
              {words.system} / {ui.eyebrow}
            </p>
            <h1 className="alu-display talk-hero__title">{t.label}</h1>
            <p className="service-tagline">{t.tagline}</p>
            <p className="talk-hero__lede">{t.description}</p>
            <AnswerNote slug={SLUG} locale={locale} />
            <div className="talk-hero__actions">
              <Link href={path("/contact")} data-interactive className="btn-primary">
                {ui.startProject}
              </Link>
              <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="btn-secondary">
                {ui.whatsapp}
              </a>
            </div>
            <ul className="talk-code talk-hero__facts">
              {t.highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </header>

          <div className="talk-thread" data-talk-thread>
            <div data-talk-turn={0}>
              <TalkSlot index={0} />
            </div>

            {turn(
              1,
              <div className="talk-say" data-reveal>
                <p className="talk-code">{words.assistant}</p>
                <p className="talk-say__text talk-say__text--lead">{t.overview}</p>
                <ServiceGuides slug={SLUG} locale={locale} />
              </div>,
            )}

            {turn(
              2,
              <div className="talk-say" data-reveal>
                <p className="talk-code">
                  {words.assistant} · {ui.whatYouGet}
                </p>
                <ol className="talk-list">
                  {t.deliverables.map((item, i) => (
                    <li key={item} data-talk-update={i === UPDATE || undefined}>
                      <span className="talk-code">{String(i + 1).padStart(2, "0")}</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>
              </div>,
            )}

            {turn(
              3,
              <div className="talk-say" data-reveal>
                <p className="talk-code">
                  {words.assistant} · {ui.howItWorks}
                </p>
                <ol className="talk-log">
                  {t.steps.map((step, i) => (
                    <li key={step.label}>
                      <span className="talk-code">
                        {words.step} {i + 1}/{t.steps.length}
                      </span>
                      <h3 className="talk-log__name">{step.label}</h3>
                      <p>{step.detail}</p>
                    </li>
                  ))}
                </ol>
              </div>,
            )}

            {turn(
              4,
              <div className="talk-say" data-reveal>
                <p className="talk-code">
                  {words.assistant} · {ui.pricingTitle}
                </p>
                {prices ? (
                  <>
                    <p className="talk-say__text">{prices.intro}</p>
                    <dl className="talk-prices">
                      {prices.plans.map((plan) => (
                        <div key={plan.id}>
                          <dt>
                            <span className="talk-prices__name">{plan.name}</span>
                            <span className="talk-prices__blurb">{plan.blurb}</span>
                          </dt>
                          <dd>
                            <span className="alu-display talk-prices__figure">
                              {plan.price}
                              {plan.period ? <small> {plan.period}</small> : null}
                            </span>
                            {plan.setup ? <span className="talk-code">{plan.setup}</span> : null}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {prices.note ? <p className="talk-say__small">{prices.note}</p> : null}
                  </>
                ) : (
                  <p className="talk-say__text">{ui.scopedTitle}</p>
                )}
                <Link href={path("/pricing")} data-interactive className="talk-link">
                  {ui.seePricing} {arrow}
                </Link>
              </div>,
            )}

            {turn(
              5,
              <>
                <div className="talk-say" data-reveal>
                  <p className="talk-code">{words.assistant}</p>
                  <p className="talk-say__text">{words.handover}</p>
                </div>
                <p className="talk-code talk-handed" data-reveal>
                  <span>{words.handed}</span>
                </p>
                <div className="talk-say talk-say--person" data-reveal>
                  <p className="talk-code">{words.team}</p>
                  <p className="talk-say__text talk-say__text--lead">{t.close}</p>
                  <div className="talk-say__actions">
                    <Link href={path("/contact")} data-interactive className="btn-primary">
                      {ui.startProject}
                    </Link>
                    <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="btn-secondary">
                      {ui.whatsapp}
                    </a>
                    <a
                      href={bookCallHref(BOOK_MESSAGE[locale])}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-interactive
                      data-conversion={CONVERSION_EVENTS.BOOK_CALL_CLICK}
                      data-conversion-location="service_cta"
                      className="btn-secondary"
                    >
                      {ui.bookCall}
                    </a>
                  </div>
                </div>
              </>,
              true,
            )}
          </div>

          <TalkComposer />
        </div>
      </TalkChat>
    </article>
  );
}
