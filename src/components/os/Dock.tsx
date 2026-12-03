"use client";

import { usePathname } from "next/navigation";
import { LocalLink } from "@/components/ui/LocalLink";
import { splitLang } from "@/lib/i18n/routes";
import { OS_APPS, type AppId } from "./apps";
import { Glyph } from "./Glyph";
import { useOs } from "./os-context";

/** On a phone the dock keeps five apps; the rest are a search away. */
const PHONE_APPS: AppId[] = ["work", "services", "assistant", "pricing", "contact"];

const DOCK_LABEL = { en: "Apps", ar: "التطبيقات", fr: "Applications" } as const;

export function Dock({ assistantOpen }: { assistantOpen: boolean }) {
  const pathname = usePathname() ?? "/";
  const { lang, base } = splitLang(pathname);
  const { openAssistant } = useOs();

  return (
    <nav className="os-dock" aria-label={DOCK_LABEL[lang]}>
      <ul className="os-dock__tray">
        {OS_APPS.filter((app) => app.dock).map((app) => {
          const running = app.id === "assistant" ? assistantOpen : app.match(base);
          const phone = PHONE_APPS.includes(app.id) ? undefined : "false";
          const content = (
            <>
              <span className="os-dock__tile">
                <Glyph name={app.glyph} />
              </span>
              <span className="os-dock__label">{app.label[lang]}</span>
            </>
          );
          return (
            <li key={app.id} className="os-dock__app" data-running={running ? "true" : undefined} data-phone={phone}>
              {app.id === "assistant" ? (
                <button type="button" className="os-dock__link os-dock__link--assistant" aria-pressed={assistantOpen} onClick={() => openAssistant()}>
                  {content}
                </button>
              ) : (
                <LocalLink href={app.href} className="os-dock__link" aria-current={running ? "page" : undefined}>
                  {content}
                </LocalLink>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
