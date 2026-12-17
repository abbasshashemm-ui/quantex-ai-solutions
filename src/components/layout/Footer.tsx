"use client";

import { LocalLink as Link } from "@/components/ui/LocalLink";
import { useChrome } from "@/lib/i18n/use-chrome";
import { NAV_SERVICE_ITEMS } from "@/lib/services/nav";
import { ASK_AI, COMPANY, CONTACT, FOOTER_LEGAL, FOOTER_NAV } from "@/lib/site/contact";

const FOOTER_KEY: Record<string, "solutions" | "aiSolutions" | "work" | "guides" | "about" | "contact" | "pricing" | "siteCheck" | "aiLebanon"> = {
  "/#solutions": "solutions",
  "/ai-solutions": "aiSolutions",
  "/work": "work",
  "/insights": "guides",
  "/about": "about",
  "/contact": "contact",
  "/pricing": "pricing",
  "/site-check": "siteCheck",
  "/ai-solutions-lebanon": "aiLebanon",
};

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

/**
 * The footer: what the studio is, how to reach it, where to go next, then
 * the name edge to edge. No logo above it (the name below is the logo), no
 * icons: every link says what it is.
 */
export function Footer() {
  const { t, rtl } = useChrome();
  const year = new Date().getFullYear();

  return (
    <footer
      id="contact"
      dir={rtl ? "rtl" : undefined}
      data-force-dark
      className={`site-footer relative z-20 border-t border-line px-4 sm:px-6${rtl ? " rtl-page" : ""}`}
    >
      <div className="mx-auto max-w-7xl pt-12 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:pt-16">
        <div className="footer-grid">
          <div className="footer-lead">
            <p className="footer-statement">{t.footer.tagline}</p>
            <p className="page-eyebrow-plain">
              {t.footer.place} · <bdi dir="ltr">33.89° N 35.50° E</bdi>
            </p>
          </div>

          <div>
            <h2 className="page-eyebrow-plain">{t.footer.contact}</h2>
            <a href={`mailto:${CONTACT.email}`} className="footer-email" data-interactive>
              <bdi dir="ltr">{CONTACT.email}</bdi>
            </a>
            <ul className="footer-links">
              <li>
                <a href={CONTACT.whatsapp} {...external}>
                  {t.footer.chatOnWhatsapp}
                </a>
              </li>
              <li>
                <a href={`tel:${CONTACT.phoneTel}`}>
                  <bdi dir="ltr">{CONTACT.phoneDisplay}</bdi>
                </a>
              </li>
            </ul>
            <ul className="footer-social">
              <li>
                <a href={CONTACT.instagram} {...external}>
                  Instagram
                </a>
              </li>
              <li>
                <a href={CONTACT.linkedin} {...external}>
                  LinkedIn
                </a>
              </li>
            </ul>
          </div>

          <nav aria-label={t.nav.solutions}>
            <h2 className="page-eyebrow-plain">{t.nav.solutions}</h2>
            <ul className="footer-nav footer-nav--services">
              {NAV_SERVICE_ITEMS.map((item) => (
                <li key={item.slug}>
                  <Link href={item.href}>{t.services[item.slug]?.label ?? item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t.footer.navigate}>
            <h2 className="page-eyebrow-plain">{t.footer.navigate}</h2>
            <ul className="footer-nav">
              {FOOTER_NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{t.nav[FOOTER_KEY[item.href]] ?? item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* The same question, put to the assistants people now ask before they buy. */}
        <div className="footer-ask">
          <h2 className="page-eyebrow-plain">{t.footer.askAi}</h2>
          <ul>
            {ASK_AI.map((ai) => (
              <li key={ai.name}>
                <a href={ai.url(t.footer.askPrompt)} {...external} data-interactive>
                  <bdi dir="ltr">{ai.name}</bdi> <span aria-hidden>↗</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer-base">
          <p>
            <bdi dir="ltr">
              &copy; {year} {COMPANY.name}
            </bdi>
          </p>
          <ul>
            {FOOTER_LEGAL.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.href === "/privacy" ? t.footer.privacy : t.footer.terms}</Link>
              </li>
            ))}
          </ul>
          <p>{t.footer.strap}</p>
        </div>
      </div>
      {/* The page ends on the name, edge to edge, in chrome. */}
      <p className="footer-mark" data-glint aria-hidden>
        Quantex
      </p>
    </footer>
  );
}
