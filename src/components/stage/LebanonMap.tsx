"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { StageView } from "./StageView";
import type { View } from "./stage";
import type { LebanonView } from "./lebanon-view";

/**
 * Lebanon in chrome relief with the cities we work in. Each city is a real
 * marker over its light: hovering it names it and brightens it (the page
 * lists the same cities as text, for keyboards and screen readers).
 * The buttons sit over the shared canvas (a layer on the body), placed in the
 * same frame the map is drawn. Without WebGL the cities stay listed below.
 */
export function LebanonMap({ cities, label, rtl = false }: { cities: string[]; label: string; rtl?: boolean }) {
  const figure = useRef<HTMLElement>(null);
  const view = useRef<LebanonView | null>(null);
  const pins = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(-1);
  const [live, setLive] = useState(false);
  const [seen, setSeen] = useState(false);

  const load = useCallback(() => import("./lebanon-view").then((m) => m.lebanonView()), []);
  const onView = useCallback((v: View | null) => {
    view.current = v as LebanonView | null;
    setLive(!!v);
    view.current?.onProject((points) => {
      points.forEach((p, i) => {
        const pin = pins.current[i];
        if (pin) pin.style.transform = `translate(${p.x}px, ${p.y}px)`;
      });
    });
  }, []);

  useEffect(() => {
    view.current?.setActive(active);
  }, [active]);

  // The pins only while the map is on screen (the stage stops drawing it otherwise).
  useEffect(() => {
    const el = figure.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <figure ref={figure} className="lebanon-map" aria-label={label}>
      <StageView className="lebanon-map__stage" load={load} onView={onView} land="cedar" />
      {live && seen
        ? createPortal(
            <div className="lebanon-map__pins" dir={rtl ? "rtl" : "ltr"} aria-hidden>
              {cities.map((city, i) => (
                <button
                  key={city}
                  ref={(el) => {
                    pins.current[i] = el;
                  }}
                  type="button"
                  tabIndex={-1}
                  className="lebanon-map__pin"
                  data-on={i === active || undefined}
                  data-home={i === 0 || undefined}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive(-1)}
                >
                  <span className="lebanon-map__name">{city}</span>
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </figure>
  );
}
