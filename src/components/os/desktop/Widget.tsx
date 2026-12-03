import type { ReactNode } from "react";
import { LocalLink } from "@/components/ui/LocalLink";
import type { AppGlyph } from "../apps";
import { Glyph } from "../Glyph";

/** A pane on the desktop: a small app label on top, then its content. */
export function Widget({
  id,
  app,
  glyph,
  heading,
  open,
  children,
  className = "",
}: {
  id: string;
  app: string;
  glyph: AppGlyph;
  heading: ReactNode;
  open?: { href: string; label: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`os-widget ${className}`} aria-labelledby={`${id}-heading`}>
      <header className="os-widget__bar">
        <span className="os-widget__app">
          <Glyph name={glyph} className="os-widget__glyph" />
          {app}
        </span>
        {open ? (
          <LocalLink href={open.href} className="os-widget__open">
            {open.label} <span aria-hidden>↗</span>
          </LocalLink>
        ) : null}
      </header>
      <h2 id={`${id}-heading`} className="os-widget__title">
        {heading}
      </h2>
      {children}
    </section>
  );
}
