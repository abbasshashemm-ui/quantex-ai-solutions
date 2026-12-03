"use client";

import { LocalLink as Link } from "@/components/ui/LocalLink";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { SITE_NAV } from "@/lib/site/contact";
import { BrandLogo } from "./BrandLogo";
import { MobileNav } from "./MobileNav";
import { ServicesNavDropdown } from "./ServicesNavDropdown";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { usePathname } from "next/navigation";
import { splitLang } from "@/lib/i18n/routes";
import { useChrome } from "@/lib/i18n/use-chrome";
import { useHeaderOverDark } from "@/lib/visitor/header-tone";
import { getProfile } from "@/lib/visitor/profiles";
import { useVisitorAnswer } from "@/lib/visitor/store";

const NAV_LINKS = SITE_NAV.filter(
  (item) => item.href !== "/" && item.label !== "Solutions",
);

const NAV_KEY = {
  "/ai-solutions": "aiSolutions",
  "/insights": "guides",
  "/about": "about",
  "/contact": "contact",
} as const;

/** True on the link's page, or a page below it, in any language. */
function isCurrent(pathname: string, href: string): boolean {
  const { base } = splitLang(pathname);
  return base === href || base.startsWith(`${href}/`);
}

export function Navbar() {
  const { t, rtl, lang } = useChrome();
  const pathname = usePathname() ?? "/";
  const answer = useVisitorAnswer();
  // Every page opens on a dark band, so the header starts dark everywhere.
  const overHero = useHeaderOverDark(true, [
    pathname,
    answer?.profile,
  ]);
  const startLabel =
    (answer ? getProfile(answer.profile, lang).cta : null) ??
    t.nav.startProject;
  return (
    <header data-force-dark={overHero ? "" : undefined} dir={rtl ? "rtl" : undefined} className={`site-header fixed inset-x-0 top-0 z-50 px-4 pt-[env(safe-area-inset-top)] sm:px-6${rtl ? " rtl-page" : ""}`}>
      <nav
        aria-label={t.nav.primary}
        className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 py-3 sm:py-3.5"
      >
        <Link
          href="/"
          className="relative z-[41] inline-flex min-h-11 shrink-0 items-center sm:min-h-12"
        >
          <BrandLogo className="text-heading lg:text-[2.3rem]" />
        </Link>

        <ul className="hidden items-center gap-1 whitespace-nowrap lg:flex xl:gap-2">
          <li>
            <ServicesNavDropdown />
          </li>
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={isCurrent(pathname, link.href) ? "page" : undefined}
                className="nav-link inline-flex min-h-11 items-center px-3 sm:px-4"
              >
                {t.nav[NAV_KEY[link.href as keyof typeof NAV_KEY]] ?? link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/contact"
            data-conversion={CONVERSION_EVENTS.CTA_CLICK}
            data-conversion-location="navbar"
            className="btn-primary site-header__cta min-h-11! whitespace-nowrap sm:px-4 lg:px-5"
          >
            {startLabel}
          </Link>
          <LanguageSwitcher className="hidden sm:flex" />
          <MobileNav />
        </div>
      </nav>
    </header>
  );
}
