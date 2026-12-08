"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";
import type { HelixScene } from "./helix-scene";
import { isIncoming, whenLanded } from "@/components/stage/travel";
import { cue } from "@/components/sound/sound";

const MathClamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

const HelixCanvas = dynamic(() => import("./HelixCanvas"), { ssr: false });

export type HelixSection = { id: string; label: string };

/**
 * The page's opening and its index: the copy on one side, a chrome spine in
 * the middle with one object per section spiralling round it, and the list
 * of sections on the other side. The spine never stops turning, bringing
 * the sections past the front one after another; pointing at it slows it to a
 * crawl, pointing at a name stops that section at the front, and a click
 * goes to the section. On wide screens the spine then stays with the reader:
 * scrolling out of the opening moves it aside, and from there the page drives
 * it, the camera riding down the vertebrae and each section's object turning
 * to the front while that section is read. Without hardware WebGL the still
 * mark stands in and the list does the work.
 */
export function HelixIndex({
  sections,
  label,
  go,
  rtl = false,
  children,
}: {
  sections: HelixSection[];
  /** The index's name, for assistive tech. */
  label: string;
  /** "Go to" in the page's language. */
  go: string;
  rtl?: boolean;
  /** The opening copy. */
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<HelixScene | null>(null);
  const [webgl, setWebgl] = useState(false);
  const [ready, setReady] = useState(false);
  const [calm, setCalm] = useState(false);
  const [bloom, setBloom] = useState(true);
  const [focus, setFocus] = useState(0);
  const focusRef = useRef(0);
  const labelKey = sections.map((s) => s.label).join("\u0000");
  // Stable across renders, so the scene is not rebuilt.
  const labels = useMemo(() => labelKey.split("\u0000"), [labelKey]);

  /** Hold section `i` at the front (-1: let the spine turn again). */
  const hold = useCallback((i: number) => {
    scene.current?.setHeld(i);
  }, []);
  /** Slow the spine while the visitor points at it or its index. */
  const slow = useCallback((on: boolean) => {
    scene.current?.setPace(on ? 0.12 : 1);
  }, []);

  const unland = useRef<() => void>(() => {});
  const onScene = useCallback((s: HelixScene | null) => {
    scene.current = s;
    unland.current();
    // The mark flying in from the last page lands on the first panel: leave it empty till then.
    if (s && isIncoming("mark")) {
      s.setAway(0);
      unland.current = whenLanded("mark", () => s.setAway(-1));
    }
  }, []);
  useEffect(() => () => unland.current(), []);
  const onFail = useCallback(() => {
    scene.current = null;
    setReady(false);
    setWebgl(false);
  }, []);

  useEffect(() => {
    const start = () => {
      setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setBloom(canAffordDepthOfField());
      if (canRunScene()) setWebgl(true);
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
    if (!el || !webgl) return;
    const stage = el.querySelector<HTMLElement>(".helix__stage");
    const brackets = el.querySelector<HTMLElement>("[data-lock]");
    const tag = el.querySelector<HTMLElement>("[data-tag]");
    const leader = el.querySelector<HTMLElement>("[data-leader]");
    if (!stage) return;
    const article = el.closest("article");
    const pointer = { x: 0, y: 0 };
    // Wide screens, motion allowed: the spine stays on screen and follows the page.
    const wideQuery = window.matchMedia("(min-width: 1024px)");
    let follow = false;
    let lastDock = -1;
    const setFollow = () => {
      follow = wideQuery.matches && !calm;
      if (follow) el.dataset.follow = "";
      else {
        delete el.dataset.follow;
        el.style.removeProperty("--dock");
        stage.style.opacity = "";
        stage.style.visibility = "";
        lastDock = -1;
        scene.current?.setDock(0);
        scene.current?.setTrack(null);
      }
    };
    setFollow();
    wideQuery.addEventListener("change", setFollow);
    /** Where the reader is, in sections: within section i it runs from i - 0.5 to i + 0.5. */
    const readingNow = () => {
      const line = window.innerHeight * 0.45;
      const end = article?.getBoundingClientRect().bottom ?? Infinity;
      let reading = 0;
      for (let i = 0; i < sections.length; i += 1) {
        const top = document.getElementById(sections[i].id)?.getBoundingClientRect().top ?? Infinity;
        if (top > line) break;
        const next = i + 1 < sections.length ? document.getElementById(sections[i + 1].id)?.getBoundingClientRect().top ?? end : end;
        reading = i - 0.5 + MathClamp((line - top) / Math.max(1, next - top), 0, 1);
      }
      return MathClamp(reading, 0, sections.length - 1);
    };
    // The part of the stage the page leaves clear, as [left, right] in its own
    // pixels: between the copy and the index in the opening, and beside the
    // page's column once the spine has moved aside. The page only scrolls up
    // and down, so these change with the window's size alone.
    const copy = el.querySelector<HTMLElement>(".helix__copy");
    const index = el.querySelector<HTMLElement>(".helix__index");
    const column = article?.querySelector<HTMLElement>(".ai-page__content");
    let opening: [number, number] = [0, Infinity];
    let aside: [number, number] = [0, Infinity];
    const measure = () => {
      const st = stage.getBoundingClientRect();
      opening = aside = [0, st.width];
      if (!wideQuery.matches) return;
      const a = copy?.getBoundingClientRect();
      const b = index?.getBoundingClientRect();
      const c = column?.getBoundingClientRect();
      if (a && b) opening = rtl ? [b.right - st.left, a.left - st.left] : [a.right - st.left, b.left - st.left];
      if (c) aside = rtl ? [0, c.left - st.left] : [c.right - st.left, st.width];
    };
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(el);
    if (column) resized.observe(column);
    let raf = 0;
    let last = 0;
    let time = 0;
    let visible = false;
    let drew = false;

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += dt;
      const s = scene.current;
      let dock = 0;
      let gone = 0;
      if (s && follow) {
        const h = window.innerHeight;
        // Out of the opening, the spine moves aside; as the page ends, it fades before the footer.
        dock = MathClamp(-el.getBoundingClientRect().top / (h * 0.5), 0, 1);
        const bottom = article?.getBoundingClientRect().bottom ?? Infinity;
        gone = MathClamp((h * 1.3 - bottom) / (h * 0.3), 0, 1);
        if (Math.abs(dock - lastDock) > 0.001) {
          lastDock = dock;
          el.style.setProperty("--dock", dock.toFixed(3));
        }
        stage.style.opacity = gone > 0 ? String(1 - gone) : "";
        stage.style.visibility = gone >= 1 ? "hidden" : "";
        s.setDock(dock);
        s.setTrack(dock > 0.02 ? readingNow() : null);
      }
      if (s && gone < 1) {
        const clearFrom = opening[0] + (aside[0] - opening[0]) * dock;
        const clearTo = opening[1] + (aside[1] - opening[1]) * dock;
        s.setClear(clearFrom, clearTo);
        const box = s.render(time, pointer);
        // The spine is always turning: follow whichever object it brings to the front.
        if (box.focus !== focusRef.current) {
          focusRef.current = box.focus;
          cue("tick");
          setFocus(box.focus);
        }
        const pad = 12;
        if (brackets) {
          // The brackets stand off the object, but not onto the text beside it.
          const from = Math.max(box.x - pad, clearFrom);
          const to = Math.max(from, Math.min(box.x + box.w + pad, clearTo));
          brackets.style.transform = `translate(${from}px, ${box.y - pad}px)`;
          brackets.style.width = `${to - from}px`;
          brackets.style.height = `${box.h + pad * 2}px`;
        }
        // Wide screens: a leader to the index in the opening; once the spine is aside, the name beside the object.
        const wide = window.innerWidth >= 1024 && dock < 0.5;
        if (tag && !wide) {
          // Phones: under the object; wide screens (the spine aside): over it, clear of the chat button.
          const x = MathClamp(box.x + box.w / 2 - tag.offsetWidth / 2, 8, stage.clientWidth - tag.offsetWidth - 8);
          const y = dock > 0 ? Math.max(88, box.y - pad - 10 - tag.offsetHeight) : box.y + box.h + pad + 8;
          tag.style.transform = `translate(${x}px, ${y}px)`;
        }
        if (leader && wide) {
          // Wide screens: a hairline from the object to its name in the index.
          const row = el.querySelector<HTMLElement>(`[data-row="${focusRef.current}"]`);
          if (row) {
            const base = el.getBoundingClientRect();
            const st = stage.getBoundingClientRect();
            const rr = row.getBoundingClientRect();
            const x1 = st.left - base.left + (rtl ? box.x - pad : box.x + box.w + pad);
            const y1 = st.top - base.top + box.y + box.h / 2;
            const x2 = rtl ? rr.right - base.left + 6 : rr.left - base.left - 6;
            const y2 = rr.top - base.top + rr.height / 2;
            const length = Math.hypot(x2 - x1, y2 - y1);
            leader.style.width = `${length}px`;
            leader.style.transform = `translate(${x1}px, ${y1}px) rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`;
          }
        }
        if (!drew) {
          drew = true;
          setReady(true);
        }
      }
      if (visible) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(stage);

    const at = (event: PointerEvent | MouseEvent) => {
      const rect = stage.getBoundingClientRect();
      return scene.current?.hit(event.clientX - rect.left, event.clientY - rect.top) ?? -1;
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "mouse") {
        pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
      }
    };
    // Pointing at the spine slows it to a crawl; the object under the pointer lights up.
    const onHover = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const i = at(event);
      stage.style.cursor = i >= 0 ? "pointer" : "";
      scene.current?.setHover(i);
      slow(true);
    };
    const onLeave = () => {
      scene.current?.setHover(-1);
      slow(false);
      stage.style.cursor = "";
    };
    const onClick = (event: MouseEvent) => {
      const i = at(event);
      if (i < 0) return;
      // A tap on a phone first stops the section at the front; a second tap goes.
      const touch = (event as PointerEvent).pointerType !== "mouse";
      if (touch && i !== focusRef.current) {
        hold(i);
        return;
      }
      document.getElementById(sections[i].id)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("pointermove", onHover);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("click", onClick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      resized.disconnect();
      window.removeEventListener("pointermove", onMove);
      wideQuery.removeEventListener("change", setFollow);
      delete el.dataset.follow;
      el.style.removeProperty("--dock");
      stage.style.opacity = "";
      stage.style.visibility = "";
      stage.removeEventListener("pointermove", onHover);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("click", onClick);
    };
  }, [webgl, calm, sections, hold, slow, rtl]);

  const current = sections[focus];

  return (
    <div ref={root} className={`helix${webgl ? " has-3d" : ""}${ready ? " is-ready" : ""}`}>
      <div className="helix__copy">{children}</div>

      <div className="helix__stage" data-force-dark aria-hidden>
        <Image
          src="/hero/chrome-mark.webp"
          alt=""
          width={1000}
          height={1000}
          sizes="(max-width: 1024px) 70vw, 30vw"
          className="helix__poster"
          // Until the spine is up, a mark flying in from the last page lands on this still one.
          data-land={ready ? undefined : "mark"}
          loading="eager"
          fetchPriority="high"
        />
        {webgl ? <HelixCanvas sections={sections.length} labels={labels} rtl={rtl} calm={calm} bloom={bloom} onScene={onScene} onFail={onFail} /> : null}
        <div className="helix__lock" data-lock data-land={ready ? "mark" : undefined} />
        <p className="helix__tag" data-tag>
          <span className="helix__tag-n">{String(focus + 1).padStart(2, "0")}</span>
          <span className="helix__tag-label">{current.label}</span>
        </p>
      </div>

      <span className="helix__leader" data-leader aria-hidden />

      <nav
        className="helix__index"
        aria-label={label}
        onPointerEnter={() => slow(true)}
        onPointerLeave={() => slow(false)}
      >
        <ol>
          {sections.map((s, i) => (
            <li key={s.id} style={{ "--i": i } as CSSProperties}>
              <a
                href={`#${s.id}`}
                data-row={i}
                data-interactive
                aria-current={ready && i === focus ? "true" : undefined}
                onPointerEnter={() => hold(i)}
                onPointerLeave={() => hold(-1)}
                onFocus={() => hold(i)}
                onBlur={() => hold(-1)}
              >
                <span className="helix__n">{String(i + 1).padStart(2, "0")}</span>
                <span className="helix__label">{s.label}</span>
                <span className="helix__go" aria-hidden>
                  {go} {rtl ? "←" : "→"}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
