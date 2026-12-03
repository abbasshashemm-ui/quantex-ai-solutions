"use client";

import type { UIMessage } from "ai";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSalesChat } from "@/components/chat/useSalesChat";
import { CONVERSION_EVENTS, trackConversion } from "@/lib/analytics/events";
import { buildWhatsAppQuoteUrl } from "@/lib/chat/whatsapp";
import { CHAT_MESSAGE_LIMITS } from "@/lib/sanitize/chat-message";
import { Glyph } from "./Glyph";

const STARTERS = ["Build a website", "AI assistants", "What does it cost?"] as const;
const LOCATION = "os_assistant";

function textOf(message: UIMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}

/**
 * The live assistant, as an app. It is the same assistant we build for
 * clients, answering from what Quantex actually offers. Loaded only when the
 * visitor opens it, because the chat library is large.
 */
export function AssistantApp({ question }: { question: { text: string; id: number } | null }) {
  const { messages, sendMessage, regenerate, status, error, clearError } = useSalesChat("terminal");
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const opened = useRef(false);
  const lastQuestion = useRef<number | null>(null);
  const busy = status === "submitted" || status === "streaming";
  const asked = messages.some((message) => message.role === "user");

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || busy) return;
      if (!opened.current) {
        opened.current = true;
        trackConversion(CONVERSION_EVENTS.CHAT_OPEN, { location: LOCATION });
      }
      clearError();
      void sendMessage({ text: trimmed });
      setInput("");
      trackConversion(CONVERSION_EVENTS.CHAT_MESSAGE_SENT, { location: LOCATION });
    },
    [busy, clearError, sendMessage],
  );

  // A question typed in the command bar arrives here and is sent once.
  useEffect(() => {
    if (!question || lastQuestion.current === question.id) return;
    lastQuestion.current = question.id;
    send(question.text);
  }, [question, send]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, status]);

  useEffect(() => {
    if (!question) inputRef.current?.focus({ preventScroll: true });
  }, [question]);

  const handoff = () => {
    trackConversion(CONVERSION_EVENTS.CHAT_WHATSAPP_HANDOFF, { location: LOCATION });
    window.open(buildWhatsAppQuoteUrl(), "_blank", "noopener,noreferrer");
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(input);
  };

  return (
    <div className="os-chat">
      <div ref={listRef} className="os-chat__log" tabIndex={0} aria-live="polite" aria-label="Conversation">
        {messages.map((message) => {
          const text = textOf(message);
          if (!text) return null;
          return (
            <p key={message.id} className={`os-chat__msg os-chat__msg--${message.role === "user" ? "out" : "in"}`}>
              {text}
            </p>
          );
        })}
        {busy && messages[messages.length - 1]?.role === "user" ? (
          <span className="os-chat__typing" role="status" aria-label="Typing">
            <span /> <span /> <span />
          </span>
        ) : null}
        {!asked ? (
          <div className="os-chat__starters">
            {STARTERS.map((starter) => (
              <button key={starter} type="button" className="os-chip" disabled={busy} onClick={() => send(starter)}>
                {starter}
              </button>
            ))}
          </div>
        ) : null}
        {error ? (
          <p className="os-chat__error" role="alert">
            Something went wrong.
            <button type="button" onClick={() => { clearError(); void regenerate(); }}>Retry</button>
            <button type="button" onClick={handoff}>WhatsApp</button>
          </p>
        ) : null}
      </div>
      <form className="os-chat__form" onSubmit={onSubmit}>
        <label className="sr-only" htmlFor="os-chat-input">Message</label>
        <textarea
          ref={inputRef}
          id="os-chat-input"
          rows={1}
          value={input}
          maxLength={CHAT_MESSAGE_LIMITS.maxLength}
          placeholder="Ask anything"
          className="os-chat__input"
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send(input);
            }
          }}
        />
        <button type="submit" className="os-chat__send" disabled={busy || !input.trim()} aria-label="Send message">
          <Glyph name="send" />
        </button>
      </form>
      <button type="button" className="os-chat__person" onClick={handoff}>
        Talk to a person on WhatsApp
      </button>
    </div>
  );
}
