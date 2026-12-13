"use client";

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSalesChat } from "@/components/chat/useSalesChat";
import { CONVERSION_EVENTS, trackConversion } from "@/lib/analytics/events";
import { CHAT_MESSAGE_LIMITS } from "@/lib/sanitize/chat-message";
import { CONTACT } from "@/lib/site/contact";
import { talkAsked, talkBusy } from "./talk-state";

export type TalkLabels = {
  you: string;
  assistant: string;
  live: string;
  typing: string;
  error: string;
  retry: string;
  whatsapp: string;
  ask: string;
  placeholder: string;
  send: string;
  note: string;
  suggestions: string[];
};

type Turn = { id: string; role: "user" | "assistant"; text: string };

type Talk = {
  turns: Turn[];
  busy: boolean;
  failed: boolean;
  /** Which part of the page the visitor's own questions are set in (null until the first). */
  slot: number | null;
  send: (text: string) => void;
  retry: () => void;
  labels: TalkLabels;
};

const TalkContext = createContext<Talk | null>(null);
const LOCATION = "service_conversation";

/**
 * The assistants page's live conversation: the site's real assistant, asked
 * from the bar at the foot of the page. The visitor's questions and its
 * answers are set into the page's own conversation, after the part they were
 * reading when they first asked.
 */
export function TalkChat({ labels, children }: { labels: TalkLabels; children: ReactNode }) {
  const { messages, sendMessage, regenerate, status, error, clearError } = useSalesChat();
  const [slot, setSlot] = useState<number | null>(null);
  const busy = status === "submitted" || status === "streaming";

  const turns = useMemo(
    () =>
      messages
        // The hook opens with a greeting of its own; here the page has already said hello.
        .filter((message) => message.id !== "welcome" && message.role !== "system")
        .map((message) => ({
          id: message.id,
          role: message.role as Turn["role"],
          text: message.parts
            .filter((part) => part.type === "text")
            .map((part) => part.text)
            .join(""),
        }))
        .filter((turn) => turn.text),
    [messages],
  );

  useEffect(() => {
    talkBusy.set(busy);
    return () => talkBusy.set(false);
  }, [busy]);

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || busy) return;
      setSlot((now) => now ?? readingSlot());
      clearError();
      void sendMessage({ text: trimmed });
      talkAsked.set(talkAsked.get() + 1);
      trackConversion(CONVERSION_EVENTS.CHAT_MESSAGE_SENT, { location: LOCATION });
    },
    [busy, clearError, sendMessage],
  );
  const retry = useCallback(() => {
    clearError();
    void regenerate();
  }, [clearError, regenerate]);

  const value = useMemo(() => ({ turns, busy, failed: !!error, slot, send, retry, labels }), [turns, busy, error, slot, send, retry, labels]);
  return <TalkContext.Provider value={value}>{children}</TalkContext.Provider>;
}

/** The part of the conversation on screen now: the last one that starts above the middle of the screen. */
function readingSlot(): number {
  const middle = window.innerHeight * 0.6;
  let found = 0;
  for (const el of document.querySelectorAll<HTMLElement>("[data-talk-turn]")) {
    if (el.getBoundingClientRect().top < middle) found = Number(el.dataset.talkTurn);
  }
  return found;
}

function useTalk(): Talk {
  const talk = useContext(TalkContext);
  if (!talk) throw new Error("TalkChat is missing");
  return talk;
}

/** Where the visitor's own questions and the answers go, if this is the part they asked from. */
export function TalkSlot({ index }: { index: number }) {
  const { turns, busy, failed, slot, retry, labels } = useTalk();
  const end = useRef<HTMLSpanElement>(null);
  const here = slot === index;
  const last = turns[turns.length - 1];
  const waiting = busy && last?.role === "user";

  // The newest words stay on screen as they arrive.
  useEffect(() => {
    if (!here || !turns.length) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    end.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [here, turns, waiting, failed]);

  if (!here || !turns.length) return null;
  return (
    <div className="talk-slot" aria-live="polite" aria-busy={busy}>
      {turns.map((turn) =>
        turn.role === "user" ? (
          <div key={turn.id} className="talk-ask talk-ask--live">
            <p className="talk-code">{labels.you}</p>
            <p className="alu-display talk-ask__text">{turn.text}</p>
          </div>
        ) : (
          <div key={turn.id} className="talk-say talk-say--live">
            <p className="talk-code">
              {labels.assistant} · {labels.live}
            </p>
            <p className="talk-say__text">{turn.text}</p>
          </div>
        ),
      )}
      {waiting ? (
        <p className="talk-typing" role="status">
          <span className="sr-only">{labels.typing}</span>
          <i />
          <i />
          <i />
        </p>
      ) : null}
      {failed ? (
        <p className="talk-say talk-error" role="alert">
          <span>{labels.error}</span>
          <button type="button" className="talk-link" onClick={retry}>
            {labels.retry}
          </button>
          <a
            className="talk-link"
            href={CONTACT.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackConversion(CONVERSION_EVENTS.CHAT_WHATSAPP_HANDOFF, { location: LOCATION })}
          >
            {labels.whatsapp}
          </a>
        </p>
      ) : null}
      <span ref={end} className="talk-slot__end" />
    </div>
  );
}

/** The bar at the foot of the page: ask the real assistant, from anywhere in the conversation. */
export function TalkComposer() {
  const { busy, send, turns, labels } = useTalk();
  const [text, setText] = useState("");
  const id = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy || !text.trim()) return;
    send(text);
    setText("");
  };

  return (
    <form className="talk-composer" onSubmit={submit}>
      <div className="talk-composer__bar">
        <p className="talk-code talk-composer__note">{labels.note}</p>
        {turns.length ? null : (
          <ul className="talk-composer__tries">
            {labels.suggestions.map((item) => (
              <li key={item}>
                <button type="button" className="talk-link" disabled={busy} onClick={() => send(item)}>
                  {item}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="talk-composer__field">
        <label className="sr-only" htmlFor={id}>
          {labels.ask}
        </label>
        <input
          id={id}
          className="talk-composer__input"
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={labels.placeholder}
          maxLength={CHAT_MESSAGE_LIMITS.maxLength}
          autoComplete="off"
          enterKeyHint="send"
        />
        <button type="submit" className="talk-composer__send" disabled={busy || !text.trim()}>
          {labels.send}
        </button>
      </div>
    </form>
  );
}
