"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LocalLink } from "@/components/ui/LocalLink";
import { splitLang, type Lang } from "@/lib/i18n/routes";
import { appForPath, isDesktopPath } from "./apps";
import { CommandBar } from "./CommandBar";
import type { CommandEntry } from "./command-index";
import { Dock } from "./Dock";
import { Glyph } from "./Glyph";
import { MenuBar } from "./MenuBar";
import { OsContext, type OsControls } from "./os-context";
import { Wallpaper } from "./Wallpaper";
import { Window } from "./Window";

const AssistantApp = dynamic(
  () => import("./AssistantApp").then((module) => ({ default: module.AssistantApp })),
  { ssr: false, loading: () => <div className="os-chat os-chat--loading" aria-busy="true" /> },
);

const WORDS: Record<Lang, { skip: string; close: string; maximize: string; restore: string; home: string; assistant: string; command: string }> = {
  en: { skip: "Skip to content", close: "Close window", maximize: "Fill the screen", restore: "Restore size", home: "Home", assistant: "Assistant", command: "Ask Quantex" },
  ar: { skip: "انتقل إلى المحتوى", close: "إغلاق النافذة", maximize: "ملء الشاشة", restore: "الحجم الأصلي", home: "الرئيسية", assistant: "المساعد", command: "اسأل كوانتكس" },
  fr: { skip: "Aller au contenu", close: "Fermer la fenêtre", maximize: "Plein écran", restore: "Taille d'origine", home: "Accueil", assistant: "Assistant", command: "Demander à Quantex" },
};

/** A readable location for the window: /services/seo reads "services / seo". */
function locationOf(base: string): string {
  return base.split("/").filter(Boolean).join(" / ");
}

/**
 * Quantex OS: the whole site as one interface. The home page is the desktop;
 * every other page keeps its own URL and server-rendered content and opens
 * as a window over it. The assistant is a window of its own that stays open
 * while the visitor moves between pages, and the command bar (⌘K, or Ask in
 * the menu bar) reaches everything.
 */
export function OsShell({ lang, index, children }: { lang: Lang; index: CommandEntry[]; children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const { base } = splitLang(pathname);
  const desktop = isDesktopPath(pathname);
  const app = appForPath(base);
  const words = WORDS[lang];
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [question, setQuestion] = useState<{ text: string; id: number } | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // The React Compiler keeps these stable between renders.
  const controls: OsControls = {
    openAssistant: (text) => {
      setAssistantOpen(true);
      if (text) setQuestion({ text, id: Date.now() });
    },
    openCommand: () => setCommandOpen(true),
  };

  const closeCommand = () => setCommandOpen(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable='true']");
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((value) => !value);
      } else if (event.key === "/" && !typing) {
        event.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (commandOpen && !dialog.open) dialog.showModal();
    if (!commandOpen && dialog.open) dialog.close();
  }, [commandOpen]);

  const title = desktop
    ? words.home
    : base === "/"
      ? words.home
      : app?.label[lang] ?? locationOf(base);

  return (
    <OsContext.Provider value={controls}>
      <a href="#main-content" className="os-skip">{words.skip}</a>
      <Wallpaper />
      <MenuBar />

      {desktop ? (
        <main id="main-content" className="os-desktop">
          {children}
        </main>
      ) : (
        <div className="os-stage">
          <Window
            key={app?.id ?? base}
            kind="route"
            title={title}
            location={locationOf(pathname) || undefined}
            glyph={app?.glyph ?? "about"}
            labels={words}
            close={
              base === "/" ? null : (
                <LocalLink href="/" className="os-window__control" aria-label={words.close}>
                  <Glyph name="close" />
                </LocalLink>
              )
            }
          >
            <main id="main-content" className="os-window__body" key={pathname} tabIndex={-1}>
              {children}
            </main>
          </Window>
        </div>
      )}

      {assistantOpen ? (
        <div className="os-float">
          <Window
            kind="floating"
            title={words.assistant}
            glyph="assistant"
            labels={words}
            close={
              <button type="button" className="os-window__control" aria-label={words.close} onClick={() => setAssistantOpen(false)}>
                <Glyph name="close" />
              </button>
            }
          >
            <AssistantApp question={question} />
          </Window>
        </div>
      ) : null}

      <dialog
        ref={dialogRef}
        className="os-palette"
        aria-label={words.command}
        onClose={closeCommand}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeCommand();
        }}
      >
        {commandOpen ? <CommandBar index={index} lang={lang} variant="palette" onDone={closeCommand} /> : null}
      </dialog>

      <Dock assistantOpen={assistantOpen} />
    </OsContext.Provider>
  );
}
