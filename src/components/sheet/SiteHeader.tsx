"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LocalLink } from "@/components/ui/LocalLink";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { splitLang, translatedPath, type Lang } from "@/lib/i18n/routes";
import { CONTACT } from "@/lib/site/contact";
import { ASSISTANT_EVENT } from "./assistant-event";
import { Mark } from "./Mark";

const Assistant = dynamic(
  () => import("./Assistant").then((module) => ({ default: module.Assistant })),
  { ssr: false, loading: () => <div className="os-chat os-chat--loading" aria-busy="true" /> },
);

const NAV: { href: string; label: Record<Lang, string> }[] = [
  { href: "/work", label: { en: "Work", ar: "أعمالنا", fr: "Réalisations" } },
  { href: "/services", label: { en: "Services", ar: "الخدمات", fr: "Services" } },
  { href: "/pricing", label: { en: "Prices", ar: "الأسعار", fr: "Tarifs" } },
  { href: "/insights", label: { en: "Guides", ar: "الأدلة", fr: "Guides" } },
  { href: "/about", label: { en: "About", ar: "من نحن", fr: "À propos" } },
];

const LANGS: { code: Lang; label: string; name: string }[] = [
  { code: "en", label: "EN", name: "English" },
  { code: "ar", label: "عربي", name: "العربية" },
  { code: "fr", label: "FR", name: "Français" },
];

const WORDS: Record<Lang, { start: string; ask: string; menu: string; close: string; assistant: string; whatsapp: string; home: string; languages: string; primary: string }> = {
  en: { start: "Start a project", ask: "Ask", menu: "Menu", close: "Close", assistant: "Quantex assistant", whatsapp: "WhatsApp", home: "Quantex, home", languages: "Language", primary: "Primary" },
  ar: { start: "ابدأ مشروعاً", ask: "اسأل", menu: "القائمة", close: "إغلاق", assistant: "مساعد كوانتكس", whatsapp: "واتساب", home: "كوانتكس، الرئيسية", languages: "اللغة", primary: "التنقل الرئيسي" },
  fr: { start: "Lancer un projet", ask: "Demander", menu: "Menu", close: "Fermer", assistant: "Assistant Quantex", whatsapp: "WhatsApp", home: "Quantex, accueil", languages: "Langue", primary: "Navigation principale" },
};

/**
 * The top of the drawing: the wordmark, five places to go, the language and
 * one way to start. The live assistant opens as a sheet pinned to the side,
 * from here or from any page that sends ASSISTANT_EVENT.
 */
export function SiteHeader({ lang }: { lang: Lang }) {
  const pathname = usePathname() ?? "/";
  const { base } = splitLang(pathname);
  const w = WORDS[lang];
  const [menu, setMenu] = useState(false);
  const [assistant, setAssistant] = useState(false);
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setMenu(false);
  }

  useEffect(() => {
    const open = () => {
      setMenu(false);
      setAssistant(true);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        setAssistant(false);
      }
    };
    window.addEventListener(ASSISTANT_EVENT, open);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(ASSISTANT_EVENT, open);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const home = lang === "en" ? "/" : `/${lang}`;
  const current = (href: string) => (base === href || base.startsWith(`${href}/`) ? "page" : undefined);
  const langs = (
    <div className="langs" role="group" aria-label={w.languages}>
      {LANGS.map((l) => (
        <Link
          key={l.code}
          href={translatedPath(l.code, base) ?? (l.code === "en" ? "/" : `/${l.code}`)}
          hrefLang={l.code}
          lang={l.code}
          title={l.name}
          aria-current={l.code === lang ? "true" : undefined}
        >
          {l.label}
        </Link>
      ))}
    </div>
  );

  return (
    <>
      <header className="hdr">
        <Link href={home} className="wm" aria-label={w.home}>
          <Mark />
          <b>QUANTEX</b>
        </Link>
        <nav aria-label={w.primary}>
          {NAV.map((item) => (
            <LocalLink key={item.href} href={item.href} aria-current={current(item.href)}>
              {item.label[lang]}
            </LocalLink>
          ))}
          {langs}
        </nav>
        <button type="button" className="btn ask-btn" onClick={() => setAssistant(true)} aria-expanded={assistant}>
          {w.ask}
        </button>
        <LocalLink href="/contact" className="btn btn--ink" data-conversion={CONVERSION_EVENTS.CTA_CLICK} data-conversion-location="header">
          {w.start}
        </LocalLink>
        <button
          type="button"
          className="menu-btn"
          aria-expanded={menu}
          aria-controls="mmenu"
          onClick={() => setMenu((value) => !value)}
        >
          {menu ? w.close : w.menu}
        </button>
      </header>

      <div id="mmenu" className="mmenu" data-open={menu} hidden={!menu}>
        {NAV.map((item) => (
          <LocalLink key={item.href} href={item.href} aria-current={current(item.href)}>
            {item.label[lang]} <span aria-hidden>→</span>
          </LocalLink>
        ))}
        <LocalLink href="/contact">
          {w.start} <span aria-hidden>→</span>
        </LocalLink>
        <button type="button" onClick={() => { setMenu(false); setAssistant(true); }}>
          {w.ask} <span aria-hidden>→</span>
        </button>
        <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer">
          {w.whatsapp} <span aria-hidden>↗</span>
        </a>
        {langs}
      </div>

      {assistant ? (
        <section className="asst" aria-label={w.assistant}>
          <header>
            <span className="mono">{w.assistant}</span>
            <button type="button" onClick={() => setAssistant(false)} aria-label={w.close}>
              ×
            </button>
          </header>
          <Assistant question={null} />
        </section>
      ) : null}
    </>
  );
}
