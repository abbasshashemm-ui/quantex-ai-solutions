"use client";

import { useState, type FormEvent } from "react";
import { LocalLink } from "@/components/ui/LocalLink";
import { getProfile, getQuickPicks, matchProfile, type ProfileId } from "@/lib/visitor/profiles";
import { setVisitorAnswer, useVisitorAnswer } from "@/lib/visitor/store";
import { ASK_UI } from "@/lib/visitor/ui";

/**
 * One question that changes the page. The answer is matched in the browser
 * and kept for this tab only; the price table and the sample conversation
 * below read it from the same store.
 */
export function AskSection() {
  const ui = ASK_UI.en;
  const answer = useVisitorAnswer();
  const [text, setText] = useState("");
  const profile = answer ? getProfile(answer.profile) : null;

  const choose = (id: ProfileId, said: string) => setVisitorAnswer({ profile: id, text: said.slice(0, 80) });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const said = text.trim();
    if (said) choose(matchProfile(said), said);
  };

  return (
    <section className="band answer" id="ask" aria-labelledby="ask-title">
      <p className="tag mono">
        <span>Your answer</span>
      </p>
      <h2 id="ask-title" className="h">
        What does your business do?
      </h2>
      <form onSubmit={onSubmit}>
        <label htmlFor="ask-input" className="sr-only">
          {ui.inputLabel}
        </label>
        <input
          id="ask-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={`${ui.placeholder}…`}
          maxLength={80}
          autoComplete="off"
        />
        <button type="submit">
          {ui.submit} <span aria-hidden>→</span>
        </button>
      </form>
      <div className="picks" role="group" aria-label={ui.picksLabel}>
        <span className="mono dim">{ui.picksLabel}</span>
        {getQuickPicks().map((pick) => (
          <button
            key={pick.id}
            type="button"
            className="pick"
            aria-pressed={answer?.profile === pick.id}
            onClick={() => choose(pick.id, pick.pick)}
          >
            {pick.pick}
          </button>
        ))}
      </div>

      <div className="route" aria-live="polite">
        {profile ? (
          <>
            <h3>{profile.answerLine}</h3>
            <ol>
              {profile.steps.map((step) => (
                <li key={step.title}>
                  <LocalLink href={step.href}>{step.title}</LocalLink>
                  <span className="dim">{step.detail}</span>
                  <span className="price">{step.price}</span>
                </li>
              ))}
            </ol>
            <p className="mono dim" style={{ marginTop: 16 }}>
              The prices and the sample conversation further down now follow your answer.
            </p>
          </>
        ) : null}
      </div>
    </section>
  );
}
