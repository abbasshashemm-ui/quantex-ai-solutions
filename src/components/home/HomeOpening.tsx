import Link from "next/link";
import type { CSSProperties } from "react";
import { HeroAsk } from "@/components/hero/HeroAsk";
import { LiquidOpening } from "@/components/liquid/LiquidOpening";

/** What's wrong with vibe-coded work, our answer, and where the proof is. */
const FIGHT = [
  {
    wrong: "All the same",
    answer: "Designed for one business, not generated.",
    proof: "See the work",
    href: "/work",
  },
  {
    wrong: "Slow on phones",
    answer: "Fast on the phone your customer actually has.",
    proof: "Check your site",
    href: "/site-check",
  },
  {
    wrong: "Can't be maintained",
    answer: "Engineered, documented, and yours to keep.",
    proof: "How we hand over",
    href: "/about",
  },
] as const;

/** Stagger index for an element that surfaces with its chapter. */
const at = (index: number) => ({ "--i": index }) as CSSProperties;

/**
 * The opening story, told over the liquid metal: the illusion, the trick,
 * the fight, then the visitor's own business.
 */
export function HomeOpening() {
  return (
    <LiquidOpening>
      <section className="lq-chapter" data-chapter aria-labelledby="home-title">
        <div className="lq-copy lq-copy--bottom">
          <p className="lq-eyebrow lq-surface" style={at(0)}>
            Websites · AI assistants · Software — Beirut
          </p>
          <h1 id="home-title" className="lq-title film-text lq-surface" style={at(1)}>
            Everyone&apos;s selling magic.
          </h1>
          <p className="lq-lede lq-surface" style={at(2)}>
            We build websites and AI that do real work for your business.
            Keep scrolling. We&apos;ll show you the trick.
          </p>
        </div>
        <p className="lq-hint" aria-hidden>
          Touch the surface
        </p>
      </section>

      <section className="lq-chapter" data-chapter aria-labelledby="home-trick">
        <div className="lq-copy lq-copy--left">
          <p className="lq-eyebrow lq-surface" style={at(0)}>
            The trick
          </p>
          <h2 id="home-trick" className="lq-h2 lq-surface" style={at(1)}>
            It isn&apos;t endless. It&apos;s 17 triangles, each placed exactly
            on&nbsp;the&nbsp;last.
          </h2>
          <p className="lq-title lq-title--md film-text lq-surface" style={at(2)}>
            It&apos;s engineering.
          </p>
          <p className="lq-lede lq-surface" style={at(3)}>
            So is our AI. It books, quotes and checks; it doesn&apos;t just
            chat. No hype. Just work that works.
          </p>
        </div>
      </section>

      <section className="lq-chapter" data-chapter aria-labelledby="home-fight">
        <div className="lq-copy lq-copy--wide">
          <p className="lq-eyebrow lq-surface" style={at(0)}>
            What we fight
          </p>
          <h2 id="home-fight" className="lq-h2 lq-surface" style={at(1)}>
            Anyone can generate a website now. That&apos;s why they all look
            the same.
          </h2>
          <ul className="lq-cards">
            {FIGHT.map((item, index) => (
              <li key={item.wrong} className="lq-surface" style={at(index + 2)}>
                <Link href={item.href} data-interactive className="lq-card">
                  <span className="lq-card__wrong">{item.wrong}</span>
                  <span className="lq-card__answer">{item.answer}</span>
                  <span className="lq-card__proof">
                    {item.proof} <span aria-hidden>→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="ask" className="lq-chapter" data-chapter>
        <div className="lq-copy lq-copy--left">
          <div className="lq-surface" style={at(0)}>
            <HeroAsk
              heading="h2"
              className="lq-ask"
              eyebrow="Your turn · 10+ paying clients · Replies within 24 hours"
            />
          </div>
        </div>
      </section>
    </LiquidOpening>
  );
}
