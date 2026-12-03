"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";
import type { TabletSpec } from "@/components/guides/tower-scene";
import type { FaqScene } from "./faq-scene";

const FaqCanvas = dynamic(() => import("./FaqCanvas"), { ssr: false });

/** Seconds per cartridge while no question is open. */
const CYCLE = 4.5;

/**
 * The FAQ's cartridge, beside the questions (`listId` is the list's id).
 * Opening a question loads its cartridge; with none open it cycles through
 * them. Clicking the cartridge opens the question it holds. Hardware WebGL
 * only: without it the column keeps its intro text and nothing else.
 */
export function FaqCartridge({
  questions,
  listId,
  rtl = false,
  group = "Questions",
  of = "of",
}: {
  questions: string[];
  listId: string;
  rtl?: boolean;
  /** Engraved under the title, then "1 of 8" with `of` in the page's language. */
  group?: string;
  of?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<FaqScene | null>(null);
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [calm, setCalm] = useState(false);
  const [bloom, setBloom] = useState(true);
  const [shown, setShown] = useState(0);

  const specs = useMemo<TabletSpec[]>(
    () =>
      questions.map((title, i) => ({
        number: String(i + 1).padStart(2, "0"),
        title,
        readingTime: `${i + 1} ${of} ${questions.length}`,
        group,
        groupIndex: 0,
        finish: 0,
      })),
    [questions, group, of],
  );

  const onScene = useCallback((s: FaqScene | null) => {
    scene.current = s;
    if (s) setReady(true);
  }, []);
  const onFail = useCallback(() => {
    scene.current = null;
    setReady(false);
    setOn(false);
  }, []);

  useEffect(() => {
    const start = () => {
      setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setBloom(canAffordDepthOfField());
      if (canRunScene()) setOn(true);
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = globalThis.setTimeout(start, 400);
    return () => globalThis.clearTimeout(id);
  }, []);

  useEffect(() => {
    const el = root.current;
    const list = document.getElementById(listId);
    if (!el || !list || !on) return;
    const items = [...list.querySelectorAll<HTMLDetailsElement>("details")];
    const pointer = { x: 0, y: 0 };
    let raf = 0;
    let visible = false;
    let lastNow = 0;
    let time = 0;
    let idleSince = 0;
    let current = 0;
    let open = -1;

    const show = (i: number) => {
      if (i === current) return;
      current = i;
      scene.current?.load(i);
      setShown(i);
    };

    const onToggle = (event: Event) => {
      const d = event.target as HTMLDetailsElement;
      const i = items.indexOf(d);
      if (i < 0) return;
      if (d.open) {
        open = i;
        show(i);
      } else if (open === i) {
        open = items.findIndex((x) => x.open);
        idleSince = time;
      }
    };
    // Hovering a question previews its cartridge (pointer devices).
    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const d = (event.target as HTMLElement).closest("details");
      const i = d ? items.indexOf(d as HTMLDetailsElement) : -1;
      if (i >= 0 && open < 0) {
        show(i);
        idleSince = time;
      }
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    const stage = el.querySelector<HTMLElement>(".faq-cart__stage")!;
    const onClick = (event: MouseEvent) => {
      const s = scene.current;
      if (!s) return;
      const rect = stage.getBoundingClientRect();
      if (!s.hit(event.clientX - rect.left, event.clientY - rect.top)) return;
      const d = items[current];
      d.open = true;
      d.querySelector("summary")?.focus({ preventScroll: true });
      d.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    const onHover = (event: PointerEvent) => {
      const s = scene.current;
      if (!s) return;
      const rect = stage.getBoundingClientRect();
      stage.style.cursor = s.hit(event.clientX - rect.left, event.clientY - rect.top) ? "pointer" : "";
    };

    const frame = (now: number) => {
      raf = 0;
      if (!visible) return;
      const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
      lastNow = now;
      time += dt;
      if (open < 0 && !calm && time - idleSince > CYCLE) {
        idleSince = time;
        show((current + 1) % items.length);
      }
      scene.current?.render(time, pointer);
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        lastNow = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(el);

    list.addEventListener("toggle", onToggle, true);
    list.addEventListener("pointerover", onOver);
    window.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("click", onClick);
    stage.addEventListener("pointermove", onHover);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      list.removeEventListener("toggle", onToggle, true);
      list.removeEventListener("pointerover", onOver);
      window.removeEventListener("pointermove", onMove);
      stage.removeEventListener("click", onClick);
      stage.removeEventListener("pointermove", onHover);
    };
  }, [on, listId, calm]);

  if (!on) return null;

  return (
    <div ref={root} className={`faq-cart${ready ? " is-ready" : ""}`} aria-hidden>
      <div className="faq-cart__stage" data-force-dark>
        <FaqCanvas specs={specs} rtl={rtl} calm={calm} bloom={bloom} onScene={onScene} onFail={onFail} />
      </div>
      <p className="faq-cart__readout" dir="ltr">
        Q {String(shown + 1).padStart(2, "0")} / {String(questions.length).padStart(2, "0")}
      </p>
    </div>
  );
}
