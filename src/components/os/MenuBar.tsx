"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LocalLink } from "@/components/ui/LocalLink";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { splitLang, translatedPath, type Lang } from "@/lib/i18n/routes";
import { useChrome } from "@/lib/i18n/use-chrome";
import { CONTACT } from "@/lib/site/contact";
import { NAV_SERVICE_ITEMS } from "@/lib/services/nav";
import { appForPath, isDesktopPath } from "./apps";
import { Clock } from "./Clock";
import { Glyph } from "./Glyph";
import { useOs } from "./os-context";

const LANGS: { code: Lang; label: string; name: string }[] = [
  { code: "en", label: "EN", name: "English" },
  { code: "ar", label: "عربي", name: "العربية" },
  { code: "fr", label: "FR", name: "Français" },
];

const DESKTOP: Record<Lang, string> = { en: "Desktop", ar: "سطح المكتب", fr: "Bureau" };
const ASK: Record<Lang, string> = { en: "Ask", ar: "اسأل", fr: "Demander" };

type MenuId = "quantex" | "services" | null;

/**
 * The bar along the top. The triangle opens the studio menu (who we are,
 * how to reach us, the legal pages); the name beside it is the app in front.
 * Menus are in the page even when closed, so their links can be followed by
 * search engines and by people without JavaScript.
 */
export function MenuBar() {
  const pathname = usePathname() ?? "/";
  const { lang, base } = splitLang(pathname);
  const { t } = useChrome();
  const { openCommand } = useOs();
  const [open, setOpen] = useState<MenuId>(null);
  const barRef = useRef<HTMLElement>(null);
  const app = appForPath(base);
  const front = isDesktopPath(pathname) ? DESKTOP[lang] : app?.label[lang] ?? DESKTOP[lang];
  // Close menus on navigation: the pathname is part of the key.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(null);
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: globalThis.PointerEvent) => {
      if (!barRef.current?.contains(event.target as Node)) setOpen(null);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = (id: Exclude<MenuId, null>) => setOpen((value) => (value === id ? null : id));

  return (
    <header ref={barRef} className="os-menubar">
      <nav className="os-menubar__left" aria-label={t.nav.primary}>
        <div className="os-menu">
          <button
            type="button"
            className="os-menubar__brand"
            aria-expanded={open === "quantex"}
            aria-controls="os-menu-quantex"
            onClick={() => toggle("quantex")}
          >
            <svg viewBox="0 0 24 24" aria-hidden className="os-menubar__mark">
              <path d="M12 3.5 21 19.5H3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M12 9.2 16.2 16.6H7.8z" fill="currentColor" />
            </svg>
            <span className="brand-wordmark os-menubar__word">Quantex</span>
          </button>
          <div id="os-menu-quantex" className="os-menu__panel" hidden={open !== "quantex"}>
            <LocalLink href="/" className="os-menu__item">{t.nav.home}</LocalLink>
            <LocalLink href="/about" className="os-menu__item">{t.nav.about}</LocalLink>
            <LocalLink href="/contact" className="os-menu__item">{t.nav.contact}</LocalLink>
            <LocalLink href="/ai-solutions" className="os-menu__item">{t.nav.aiSolutions}</LocalLink>
            <LocalLink href="/ai-solutions-lebanon" className="os-menu__item">{t.nav.aiLebanon}</LocalLink>
            <hr className="os-menu__rule" />
            <a href={`mailto:${CONTACT.email}`} className="os-menu__item" data-conversion={CONVERSION_EVENTS.EMAIL_CLICK}>
              {CONTACT.email}
            </a>
            <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="os-menu__item" dir="ltr">
              {CONTACT.phoneDisplay}
            </a>
            <a href={CONTACT.instagram} target="_blank" rel="noopener noreferrer" className="os-menu__item">Instagram</a>
            <a href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer" className="os-menu__item">LinkedIn</a>
            <hr className="os-menu__rule" />
            <Link href="/privacy" className="os-menu__item">{t.footer.privacy}</Link>
            <Link href="/terms" className="os-menu__item">{t.footer.terms}</Link>
            <ul className="os-menu__langs" aria-label={t.nav.language}>
              {LANGS.map((item) => (
                <li key={item.code}>
                  <Link
                    href={translatedPath(item.code, base) ?? (item.code === "en" ? "/" : `/${item.code}`)}
                    hrefLang={item.code}
                    lang={item.code}
                    aria-label={item.name}
                    aria-current={item.code === lang ? "true" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="os-menubar__front" aria-current="page">{front}</p>

        <div className="os-menu os-menu--services">
          <button
            type="button"
            className="os-menubar__item"
            aria-expanded={open === "services"}
            aria-controls="os-menu-services"
            onClick={() => toggle("services")}
          >
            {t.nav.solutions}
          </button>
          <div id="os-menu-services" className="os-menu__panel os-menu__panel--wide" hidden={open !== "services"}>
            {NAV_SERVICE_ITEMS.map((item) => {
              const local = t.services[item.slug];
              return (
                <LocalLink
                  key={item.slug}
                  href={item.href}
                  className="os-menu__item os-menu__item--two"
                  data-conversion={CONVERSION_EVENTS.SERVICE_CLICK}
                  data-conversion-location="menubar"
                >
                  <span>{local?.label ?? item.label}</span>
                  <span className="os-menu__hint">{local?.tagline ?? item.tagline}</span>
                </LocalLink>
              );
            })}
            <hr className="os-menu__rule" />
            <LocalLink href="/services" className="os-menu__item">{t.nav.allSolutions}</LocalLink>
            <LocalLink href="/pricing" className="os-menu__item">{t.nav.pricing}</LocalLink>
          </div>
        </div>
      </nav>

      <div className="os-menubar__right">
        <button type="button" className="os-menubar__ask" onClick={openCommand} aria-keyshortcuts="Control+K Meta+K">
          <Glyph name="search" />
          <span>{ASK[lang]}</span>
          <kbd>⌘K</kbd>
        </button>
        <ul className="os-menubar__langs" aria-label={t.nav.language}>
          {LANGS.map((item) => (
            <li key={item.code}>
              <Link
                href={translatedPath(item.code, base) ?? (item.code === "en" ? "/" : `/${item.code}`)}
                hrefLang={item.code}
                lang={item.code}
                aria-label={item.name}
                aria-current={item.code === lang ? "true" : undefined}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <Clock place={t.footer.place} />
        <a
          href={CONTACT.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="os-menubar__cta"
          data-conversion={CONVERSION_EVENTS.WHATSAPP_CLICK}
          data-conversion-location="menubar"
        >
          {t.nav.startProject}
        </a>
      </div>
    </header>
  );
}
