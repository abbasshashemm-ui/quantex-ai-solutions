"use client";

import { useSyncExternalStore } from "react";
import { onSound, setSound, soundOn } from "./sound";

const LABEL: Record<string, { name: string; on: string; off: string }> = {
  en: { name: "Sound", on: "on", off: "off" },
  fr: { name: "Son", on: "activé", off: "coupé" },
  ar: { name: "الصوت", on: "مفعّل", off: "مغلق" },
};

/** The sound switch, bottom corner: off until the visitor turns it on, remembered after. */
export function SoundToggle() {
  const on = useSyncExternalStore(onSound, soundOn, () => false);
  const lang = useSyncExternalStore(
    () => () => {},
    () => document.documentElement.lang.slice(0, 2) || "en",
    () => "en",
  );
  const t = LABEL[lang] ?? LABEL.en;
  return (
    <button
      type="button"
      className="sound-toggle"
      aria-pressed={on}
      onClick={() => setSound(!on)}
      data-interactive
    >
      <span className="sound-toggle__bars" aria-hidden>
        <i />
        <i />
        <i />
      </span>
      <span>
        {t.name} <span className="sound-toggle__state">{on ? t.on : t.off}</span>
      </span>
    </button>
  );
}
