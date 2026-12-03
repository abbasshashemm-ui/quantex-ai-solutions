"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useChrome } from "@/lib/i18n/use-chrome";
import {
  CONVERSION_EVENTS,
  trackConversion,
} from "@/lib/analytics/events";

const ChatPanel = dynamic(
  () => import("./ChatPanel").then((mod) => mod.ChatPanel),
  { ssr: false },
);

const LAUNCHER = {
  en: { ask: "Ask", close: "Close" },
  ar: { ask: "اسأل", close: "إغلاق" },
  fr: { ask: "Demander", close: "Fermer" },
} as const;

export function ChatWidget() {
  const pathname = usePathname();
  const { lang, rtl } = useChrome();
  const [open, setOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const hideOnHome = pathname === "/";

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return;

    const scrollY = window.scrollY;
    const body = document.body;
    const html = document.documentElement;
    const viewportMeta = document.querySelector('meta[name="viewport"]');

    const previousBody = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    const previousHtmlOverflow = html.style.overflow;
    const previousViewport = viewportMeta?.getAttribute("content") ?? null;

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";

    if (viewportMeta) {
      viewportMeta.setAttribute(
        "content",
        "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover",
      );
    }

    return () => {
      body.style.position = previousBody.position;
      body.style.top = previousBody.top;
      body.style.left = previousBody.left;
      body.style.right = previousBody.right;
      body.style.width = previousBody.width;
      body.style.overflow = previousBody.overflow;
      html.style.overflow = previousHtmlOverflow;

      if (viewportMeta && previousViewport) {
        viewportMeta.setAttribute("content", previousViewport);
      }

      window.scrollTo(0, scrollY);
    };
  }, [open]);

  function toggleOpen() {
    setOpen((value) => {
      const next = !value;
      if (next) {
        trackConversion(CONVERSION_EVENTS.CHAT_OPEN, { location: "chat_widget" });
      }
      return next;
    });
  }

  if (hideOnHome) return null;
  const word = LAUNCHER[lang];

  return (
    <div
      className={`chat-widget ${open ? "chat-widget--open" : ""} ${reducedMotion ? "chat-widget--reduced-motion" : ""}`}
    >
      {open ? <ChatPanel onClose={() => setOpen(false)} /> : null}

      <button
        type="button"
        className="chat-widget__launcher"
        onClick={toggleOpen}
        aria-expanded={open}
        aria-controls="quantex-chat-panel"
        aria-label={open ? "Close chat" : "Open chat assistant"}
      >
        <BrandLogo
          variant="mark"
          className="chat-widget__mark h-7 w-auto"
        />
        <span className="chat-widget__label" lang={lang}>{open ? word.close : word.ask}</span>
        <span className="chat-widget__arrow" aria-hidden>{open ? "×" : rtl ? "↖" : "↗"}</span>
      </button>
    </div>
  );
}
