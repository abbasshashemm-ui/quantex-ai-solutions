import Link from "next/link";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { localePath } from "@/lib/i18n";
import { CONTACT } from "@/lib/site/contact";
import { getStoryCopy, type StoryLine } from "@/lib/story/content";
import { getStoryProof, type ProofLine } from "@/lib/story/proof";
import { PaintProof } from "./PaintProof";
import { StoryStage } from "./StoryStage";

type Props = { lang: "en" | "ar" | "fr" };

function Line({ line }: { line: StoryLine }) {
  const [plain, em] = line;
  return (
    <>
      {plain}
      {em && <em>{em}</em>}
    </>
  );
}

function Kicker({ main, note }: { main: string; note: string }) {
  return (
    <p className="story__kicker">
      {main} <span>{note}</span>
    </p>
  );
}

/** A chapter's evidence: short lines of published fact, set like the readouts. */
function Proof({ lines, path }: { lines: readonly ProofLine[] | undefined; path: (p: string) => string }) {
  if (!lines?.length) return null;
  return (
    <ul className="story__proof">
      {lines.map((line) => {
        if ("live" in line) return <PaintProof key={line.text} text={line.text} />;
        const words = (
          <>
            {line.text}
            {line.ltr && <bdi dir="ltr">{line.ltr}</bdi>}
            {line.after}
          </>
        );
        return (
          <li key={line.text + (line.ltr ?? "")}>
            {line.href ? (
              <Link href={path(line.href)} data-interactive>
                {words} <span aria-hidden>↗</span>
              </Link>
            ) : (
              words
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The home page as one scroll story around the chrome mark. Every word is in
 * the server HTML: with JavaScript the chapters crossfade over a pinned stage;
 * without it they read top to bottom like any page.
 */
export function StoryHome({ lang }: Props) {
  const c = getStoryCopy(lang);
  const proof = getStoryProof(lang);
  const rtl = lang === "ar";
  const path = (p: string) => (lang === "en" ? p : localePath(lang, p));

  return (
    <StoryStage rtl={rtl} sculptureLabel={c.sculptureLabel} turnHint={c.turnHint} turnKeys={c.turnKeys}>
      <ol className="story__labels" aria-hidden>
        {c.layers.map((layer, k) => (
          <li key={layer.slug} className="story__label" data-layer-label>
            <span className="story__label-in">
              <span>{String(k + 1).padStart(2, "0")}</span> {layer.name}
            </span>
          </li>
        ))}
      </ol>

      <div className="story__copy">
        <div className="story__chapter" data-chapter="intro">
          <Kicker main={c.intro.kicker} note={c.intro.place} />
          <h1 className="story__title">
            <Line line={c.intro.title} />
          </h1>
          <p className="story__body">{c.intro.body}</p>
        </div>

        <div className="story__chapter" data-chapter="turn">
          <Kicker main={c.turn.kicker} note={c.turn.note} />
          <h2 className="story__title">
            <Line line={c.turn.title} />
          </h2>
          <p className="story__body">{c.turn.body}</p>
        </div>

        <div className="story__chapter" data-chapter="stack">
          <Kicker main={c.stack.kicker} note={c.stack.note} />
          <h2 className="story__title">
            <Line line={c.stack.title} />
          </h2>
        </div>

        {c.layers.map((layer, k) => (
          <div key={layer.slug} className="story__chapter" data-chapter={`layer-${k}`}>
            <Kicker main={`${String(k + 1).padStart(2, "0")} / 06`} note={layer.name} />
            <h3 className="story__title">
              <Line line={layer.title} />
            </h3>
            <p className="story__body">{layer.body}</p>
            <Proof lines={proof.layers[layer.slug]} path={path} />
            <Link className="story__more" href={path(`/services/${layer.slug}`)} data-interactive>
              {layer.name} {rtl ? "←" : "→"}
            </Link>
          </div>
        ))}

        <div className="story__chapter" data-chapter="start" id="start">
          <Kicker main={c.start.kicker} note={c.start.note} />
          <h2 className="story__title">
            <Line line={c.start.title} />
          </h2>
          <p className="story__body">{c.start.body}</p>
          <Proof lines={proof.start} path={path} />
          <div className="story__actions">
            <Link
              href={path("/contact")}
              className="btn-primary"
              data-interactive
              data-conversion={CONVERSION_EVENTS.CTA_CLICK}
              data-conversion-location="story"
            >
              {c.start.cta}
            </Link>
            <a
              href={CONTACT.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
              data-interactive
              data-conversion={CONVERSION_EVENTS.WHATSAPP_CLICK}
              data-conversion-location="story"
            >
              {c.start.whatsapp}
            </a>
          </div>
        </div>
      </div>

      <div className="story__rail" aria-hidden data-rail>
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <p className="story__readout" aria-hidden data-readout />
    </StoryStage>
  );
}
