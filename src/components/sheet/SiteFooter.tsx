import { LocalLink } from "@/components/ui/LocalLink";
import type { Lang } from "@/lib/i18n/routes";
import { CONTACT } from "@/lib/site/contact";

/**
 * Real revisions of this site, newest first. Add a line when something a
 * visitor would notice changes; never backdate or invent one.
 */
const REVISIONS = [{ rev: "2026.12", note: { en: "Site redrawn as one drawing", ar: "إعادة رسم الموقع كلوحة واحدة", fr: "Site redessiné en un seul plan" } }];

const W: Record<Lang, {
  studio: string; what: string; drawn: string; where: string; contact: string; languages: string; rev: string;
  links: { href: string; label: string }[]; privacy: string; terms: string; strap: string;
}> = {
  en: {
    studio: "Quantex AI Solutions", what: "Websites. Assistants. Software.", drawn: "Drawn in", where: "Beirut, Lebanon",
    contact: "Contact", languages: "Languages", rev: "Rev.",
    links: [
      { href: "/services", label: "Services" }, { href: "/pricing", label: "Prices" }, { href: "/site-check", label: "Free site check" },
      { href: "/work", label: "Work" }, { href: "/insights", label: "Guides" }, { href: "/ai-solutions", label: "AI solutions" },
      { href: "/about", label: "About" }, { href: "/contact", label: "Contact" },
    ],
    privacy: "Privacy", terms: "Terms", strap: "No hype. Just work that works.",
  },
  ar: {
    studio: "كوانتكس للحلول الذكية", what: "مواقع. مساعدون. برمجيات.", drawn: "رُسم في", where: "بيروت، لبنان",
    contact: "تواصل", languages: "اللغات", rev: "الإصدار",
    links: [
      { href: "/services", label: "الخدمات" }, { href: "/pricing", label: "الأسعار" }, { href: "/insights", label: "الأدلة" },
      { href: "/ai-solutions", label: "حلول الذكاء الاصطناعي" }, { href: "/about", label: "من نحن" }, { href: "/contact", label: "تواصل" },
    ],
    privacy: "الخصوصية", terms: "الشروط", strap: "بلا ضجيج. عمل يعمل فعلاً.",
  },
  fr: {
    studio: "Quantex AI Solutions", what: "Sites. Assistants. Logiciels.", drawn: "Dessiné à", where: "Beyrouth, Liban",
    contact: "Contact", languages: "Langues", rev: "Rév.",
    links: [
      { href: "/services", label: "Services" }, { href: "/pricing", label: "Tarifs" }, { href: "/about", label: "À propos" },
      { href: "/contact", label: "Contact" },
    ],
    privacy: "Confidentialité", terms: "Conditions", strap: "Pas de battage. Du travail qui marche.",
  },
};

/** The bottom of the drawing is its title block, as on a real sheet. */
export function SiteFooter({ lang }: { lang: Lang }) {
  const w = W[lang];
  return (
    <footer className="ftr">
      <dl className="tblock">
        <div>
          <dt>{w.studio}</dt>
          <dd>{w.what}</dd>
        </div>
        <div>
          <dt>{w.drawn}</dt>
          <dd>{w.where}</dd>
        </div>
        <div>
          <dt>{w.contact}</dt>
          <dd>
            <a href={`mailto:${CONTACT.email}`} data-conversion="email_click" data-conversion-location="footer">
              {CONTACT.email}
            </a>
            <br />
            <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" dir="ltr" data-conversion="whatsapp_click" data-conversion-location="footer">
              {CONTACT.phoneDisplay}
            </a>
          </dd>
        </div>
        <div>
          <dt>{w.languages}</dt>
          <dd>EN · عربي · FR</dd>
        </div>
        <div>
          <dt>{w.rev}</dt>
          <dd dir="ltr">{REVISIONS[0].rev}</dd>
          <ul className="revs">
            {REVISIONS.map((r) => (
              <li key={r.rev}>{r.note[lang]}</li>
            ))}
          </ul>
        </div>
      </dl>
      <nav className="flinks" aria-label={w.contact}>
        {w.links.map((link) => (
          <LocalLink key={link.href} href={link.href}>
            {link.label}
          </LocalLink>
        ))}
        <LocalLink href="/privacy">{w.privacy}</LocalLink>
        <LocalLink href="/terms">{w.terms}</LocalLink>
        <small>{w.strap}</small>
      </nav>
    </footer>
  );
}
