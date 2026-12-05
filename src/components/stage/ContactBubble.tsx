"use client";

import { useCallback, useEffect, useRef } from "react";
import { StageView } from "./StageView";
import type { View } from "./stage";
import type { ContactView } from "./contact-view";

/**
 * The contact page's chrome speech bubble, answering the form beside it:
 * it fills as the message grows, looks at the field in focus, shakes at a
 * mistake and leaves as an arrow when the message is sent.
 */
export function ContactBubble({ rtl = false }: { rtl?: boolean }) {
  const view = useRef<ContactView | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(() => import("./contact-view").then((m) => m.contactView({ rtl })), [rtl]);

  const sync = useCallback(() => {
    const v = view.current;
    const form = document.querySelector<HTMLFormElement>(".contact-form");
    if (!v || !form) return;
    const message = form.querySelector("textarea");
    v.setLength(message?.value.length ?? 0);
    const field = document.activeElement;
    const el = box.current;
    if (el && field instanceof HTMLElement && form.contains(field)) {
      const a = el.getBoundingClientRect();
      const b = field.getBoundingClientRect();
      v.setLook({
        x: ((b.left + b.width / 2 - a.left) / a.width) * 2 - 1,
        y: -(((b.top + b.height / 2 - a.top) / a.height) * 2 - 1),
      });
    } else {
      v.setLook(null);
    }
  }, []);

  const onView = useCallback(
    (v: View | null) => {
      view.current = v as ContactView | null;
      sync();
    },
    [sync],
  );

  useEffect(() => {
    const sent = () => view.current?.send();
    const invalid = () => view.current?.shake();
    // The form fills its message in after a moment when the visitor answered on the home page.
    const later = window.setTimeout(sync, 600);
    document.addEventListener("input", sync);
    document.addEventListener("focusin", sync);
    document.addEventListener("focusout", sync);
    window.addEventListener("contact:sent", sent);
    window.addEventListener("contact:invalid", invalid);
    return () => {
      window.clearTimeout(later);
      document.removeEventListener("input", sync);
      document.removeEventListener("focusin", sync);
      document.removeEventListener("focusout", sync);
      window.removeEventListener("contact:sent", sent);
      window.removeEventListener("contact:invalid", invalid);
    };
  }, [sync]);

  return (
    <div ref={box} className="contact-bubble" aria-hidden>
      <StageView className="contact-bubble__stage" load={load} onView={onView} land="bubble" />
    </div>
  );
}
