"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { LocalLink } from "@/components/ui/LocalLink";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { translatedPath, type Lang } from "@/lib/i18n/routes";
import { CONTACT } from "@/lib/site/contact";
import { setVisitorAnswer, useVisitorAnswer } from "@/lib/visitor/store";
import {
  getProfile,
  getQuickPicks,
  matchProfile,
  type ProfileId,
} from "@/lib/visitor/profiles";
import { ASK_UI } from "@/lib/visitor/ui";
import { OS_APPS, type AppGlyph } from "./apps";
import { searchCommands, type CommandEntry } from "./command-index";
import { Glyph } from "./Glyph";
import { useOs } from "./os-context";

type Row = {
  key: string;
  label: string;
  hint: string;
  glyph: AppGlyph;
  run: () => void;
};

const COPY: Record<Lang, { ask: string; askHint: string; forYou: string; apps: string; placeholder: string; label: string }> = {
  en: {
    ask: "Ask the assistant",
    askHint: "Answers in seconds",
    forYou: "Where to start",
    apps: "Open",
    placeholder: "Type what your business does, or what you need",
    label: "Ask Quantex or open an app",
  },
  ar: {
    ask: "اسأل المساعد",
    askHint: "إجابة خلال ثوانٍ",
    forYou: "من أين تبدأ",
    apps: "افتح",
    placeholder: "اكتب مجال عملك أو ما تحتاجه",
    label: "اسأل كوانتكس أو افتح تطبيقاً",
  },
  fr: {
    ask: "Demander à l'assistant",
    askHint: "Réponse en quelques secondes",
    forYou: "Par où commencer",
    apps: "Ouvrir",
    placeholder: "Votre activité, ou ce dont vous avez besoin",
    label: "Demander à Quantex ou ouvrir une app",
  },
};

function localHref(lang: Lang, href: string): string {
  if (lang === "en" || !href.startsWith("/")) return href;
  const [path, hash] = href.split("#");
  const translated = translatedPath(lang, path || "/");
  return translated ? `${translated}${hash ? `#${hash}` : ""}` : href;
}

/**
 * The command bar: the way around Quantex OS. Type what your business does
 * and it says where to start; type an app, a service or a guide and it opens
 * it; type anything else and the assistant answers. Matching runs in the
 * browser and sends nothing until the visitor asks the assistant.
 */
export function CommandBar({
  index,
  lang,
  variant,
  onDone,
}: {
  index: CommandEntry[];
  lang: Lang;
  variant: "desktop" | "palette";
  onDone?: () => void;
}) {
  const router = useRouter();
  const { openAssistant } = useOs();
  const ui = ASK_UI[lang];
  const copy = COPY[lang];
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const answer = useVisitorAnswer();
  const [shownProfile, setShownProfile] = useState<ProfileId | null>(null);
  const profileId = shownProfile ?? (variant === "desktop" ? answer?.profile ?? null : null);
  const profile = profileId ? getProfile(profileId, lang) : null;

  const go = (href: string) => {
    router.push(localHref(lang, href));
    onDone?.();
  };

  const choose = (id: ProfileId, text: string) => {
    setVisitorAnswer({ profile: id, text });
    setShownProfile(id);
    setQuery("");
  };

  const rows = useMemo<Row[]>(() => {
    const text = query.trim();
    if (!text) {
      if (variant === "desktop") return [];
      return OS_APPS.filter((app) => app.dock).map((app) => ({
        key: `app-${app.id}`,
        label: app.label[lang],
        hint: copy.apps,
        glyph: app.glyph,
        run: () => (app.id === "assistant" ? (openAssistant(), onDone?.()) : go(app.href)),
      }));
    }
    const result: Row[] = [];
    const matched = matchProfile(text);
    const found = searchCommands(index, text, 5);
    if (matched !== "general") {
      const target = getProfile(matched, lang);
      result.push({
        key: "profile",
        label: target.answerLine,
        hint: copy.forYou,
        glyph: "about",
        run: () => choose(matched, text),
      });
    }
    const ask: Row = {
      key: "ask",
      label: `${copy.ask}: “${text}”`,
      hint: copy.askHint,
      glyph: "assistant",
      run: () => {
        openAssistant(text);
        setQuery("");
        onDone?.();
      },
    };
    if (found.length === 0) result.push(ask);
    result.push(
      ...found.map((entry) => ({
        key: `${entry.kind}-${entry.href}-${entry.title}`,
        label: entry.title,
        hint: entry.hint,
        glyph: entry.glyph,
        run: () => go(entry.href),
      })),
    );
    if (found.length > 0) result.push(ask);
    return result;
    // go/choose/openAssistant are stable enough for a list rebuilt per keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, index, lang, variant]);

  const selected = Math.min(active, Math.max(rows.length - 1, 0));

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && rows.length) {
      event.preventDefault();
      setActive((selected + 1) % rows.length);
    } else if (event.key === "ArrowUp" && rows.length) {
      event.preventDefault();
      setActive((selected - 1 + rows.length) % rows.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      rows[selected]?.run();
    }
  };

  return (
    <div className={`os-command os-command--${variant}`}>
      <div className="os-command__field">
        <Glyph name="search" className="os-command__icon" />
        <input
          type="text"
          role="combobox"
          aria-label={variant === "desktop" ? ui.inputLabel : copy.label}
          aria-expanded={rows.length > 0}
          aria-controls={listId}
          aria-activedescendant={rows.length ? `${listId}-${selected}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          enterKeyHint="go"
          autoFocus={variant === "palette"}
          placeholder={variant === "desktop" ? `${ui.placeholder}…` : copy.placeholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="os-command__input"
        />
        {variant === "palette" ? <kbd className="os-command__kbd">esc</kbd> : null}
      </div>

      {rows.length > 0 ? (
        <ul id={listId} role="listbox" className="os-command__results">
          {rows.map((row, position) => (
            <li
              key={row.key}
              id={`${listId}-${position}`}
              role="option"
              aria-selected={position === selected}
              className="os-command__row"
              onMouseEnter={() => setActive(position)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={row.run}
            >
              <span className="os-command__row-icon">
                <Glyph name={row.glyph} />
              </span>
              <span className="os-command__row-label">{row.label}</span>
              <span className="os-command__row-hint">{row.hint}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {variant === "desktop" && !query ? (
        <div className="os-command__picks" role="group" aria-label={ui.picksLabel}>
          <span className="os-command__picks-label">{ui.picksLabel}</span>
          {getQuickPicks(lang).map((pick) => (
            <button
              key={pick.id}
              type="button"
              className="os-chip"
              aria-pressed={profileId === pick.id}
              onClick={() => choose(pick.id, pick.pick)}
            >
              {pick.pick}
            </button>
          ))}
        </div>
      ) : null}

      {profile && !query ? (
        <section className="os-answer" aria-live="polite">
          <h2 className="os-answer__title">{profile.answerLine}</h2>
          <ol className="os-answer__steps">
            {profile.steps.map((step, position) => (
              <li key={step.title}>
                <LocalLink
                  href={step.href}
                  className="os-answer__step"
                  onClick={onDone}
                  data-conversion={CONVERSION_EVENTS.CTA_CLICK}
                  data-conversion-location={`command_${profile.id}`}
                >
                  <span className="os-answer__n">{position + 1}</span>
                  <span className="os-answer__body">
                    <span className="os-answer__step-title">{step.title}</span>
                    <span className="os-answer__detail">{step.detail}</span>
                  </span>
                  <span className="os-answer__price">{step.price}</span>
                </LocalLink>
              </li>
            ))}
          </ol>
          <div className="os-answer__actions">
            <a
              href={`${CONTACT.whatsapp}?text=${encodeURIComponent(profile.whatsapp)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="os-button os-button--primary"
              data-conversion={CONVERSION_EVENTS.WHATSAPP_CLICK}
              data-conversion-location={`command_${profile.id}`}
            >
              {ui.whatsapp}
            </a>
            <button
              type="button"
              className="os-button"
              onClick={() => {
                openAssistant();
                onDone?.();
              }}
            >
              {copy.ask}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
