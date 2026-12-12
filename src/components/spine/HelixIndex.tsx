"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";
import type { HelixScene } from "./helix-scene";
import { isIncoming, whenLanded } from "@/components/stage/travel";
import { cue } from "@/components/sound/sound";

const MathClamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

const HelixCanvas = dynamic(() => import("./HelixCanvas"), { ssr: false });

export type HelixSection = { id: string; label: string };

/**
 * The page's spine and its index. A chrome spine fills the screen behind the
 * whole page, one object per section spiralling round it. On wide screens the
 * page keeps three places from top to bottom: the copy on one side, the spine
 * in the middle and the list of sections on the other. On narrow ones the
 * page opens on the spine alone, the title over its foot, and every section
 * is announced by a screen of spine with its object at the front before the
 * section slides over it. At the top the spine turns on its own, bringing the
 * sections past the front one after another; pointing at it slows it to a
 * crawl, pointing at a name stops that section at the front, and a click
 * goes to the section. From there the page drives it, the camera riding down
 * the vertebrae and each section's object turning to the front as that
 * section is read. Without hardware WebGL the still mark stands in and the
 * list does the work.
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
  // No 3D on this device: the still mark stands in, and no screen is kept clear for the spine.
  const [flat, setFlat] = useState(false);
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
  const keep = useRef<{ node: HTMLElement; top: number } | null>(null);
  /** No spine to show, so the station windows go: note the section the reader is looking at, to hold it in place. */
  const goFlat = useCallback(() => {
    keep.current = null;
    let passed = false;
    for (const node of root.current?.closest("article")?.querySelectorAll<HTMLElement>(".ai-page__section") ?? []) {
      const box = node.getBoundingClientRect();
      if (box.bottom <= 0) {
        passed = true;
        continue;
      }
      // Still in the opening, before any section: nothing the reader sees moves.
      if (passed || box.top < window.innerHeight) keep.current = { node, top: box.top };
      break;
    }
    setFlat(true);
  }, []);
  useLayoutEffect(() => {
    const kept = keep.current;
    if (!flat || !kept) return;
    keep.current = null;
    window.scrollBy({ top: kept.node.getBoundingClientRect().top - kept.top, behavior: "instant" });
  }, [flat]);
  const onFail = useCallback(() => {
    scene.current = null;
    setReady(false);
    setWebgl(false);
    goFlat();
  }, [goFlat]);

  useEffect(() => {
    const start = () => {
      setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setBloom(canAffordDepthOfField());
      if (canRunScene()) setWebgl(true);
      else goFlat();
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = globalThis.setTimeout(start, 400);
    return () => globalThis.clearTimeout(id);
  }, [goFlat]);

  // Without the spine the index still follows the page: it marks the section being read.
  useEffect(() => {
    const el = root.current;
    if (!el || !flat) return;
    const nodes = sections.map((s) => document.getElementById(s.id));
    let raf = 0;
    const read = () => {
      raf = 0;
      const line = window.innerHeight * 0.45;
      let i = 0;
      nodes.forEach((node, n) => {
        if (node && node.getBoundingClientRect().top <= line) i = n;
      });
      setFocus(i);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [flat, sections]);

  useEffect(() => {
    const el = root.current;
    if (!el || !webgl) return;
    const stage = el.querySelector<HTMLElement>(".helix__stage");
    const brackets = el.querySelector<HTMLElement>("[data-lock]");
    const leader = el.querySelector<HTMLElement>("[data-leader]");
    if (!stage) return;
    const article = el.closest("article");
    const pointer = { x: 0, y: 0 };
    // Wide screens: copy, spine and index side by side. Narrow ones: the spine alone between the sections.
    const wideQuery = window.matchMedia("(min-width: 1024px)");
    // A phone on its side is too short to stand the spine over the title: it stands beside it.
    const besideQuery = window.matchMedia("(max-width: 1023.98px) and (max-height: 520px) and (min-aspect-ratio: 3/2)");
    const nodes = sections.map((s) => document.getElementById(s.id));
    const lead = el.querySelector<HTMLElement>(".helix__lead");
    const copy = el.querySelector<HTMLElement>(".helix__copy");
    const index = el.querySelector<HTMLElement>(".helix__index");
    // What covers the spine on a narrow screen, down the page: the end of the opening, then each section.
    const covers = [lead, index, ...nodes.slice(1)].filter((node): node is HTMLElement => node !== null);
    /** Where the reader is, in sections, on a wide screen: within section i it runs from i - 0.5 to i + 0.5. */
    const readingWide = (h: number) => {
      const line = h * 0.45;
      const end = article?.getBoundingClientRect().bottom ?? Infinity;
      let reading = 0;
      for (let i = 0; i < nodes.length; i += 1) {
        const top = nodes[i]?.getBoundingClientRect().top ?? Infinity;
        if (top > line) break;
        const next = i + 1 < nodes.length ? nodes[i + 1]?.getBoundingClientRect().top ?? end : end;
        reading = i - 0.5 + MathClamp((line - top) / Math.max(1, next - top), 0, 1);
      }
      return MathClamp(reading, 0, nodes.length - 1);
    };
    /**
     * On a narrow screen: where the reader is, and how much of the screen shows
     * the spine. A section's object comes to the front as the screen of spine
     * before that section opens, so it is there when the reader arrives.
     */
    const readingNarrow = (h: number) => {
      let reading = 0;
      let edge = 0;
      let open = 0;
      let before = index?.getBoundingClientRect().bottom ?? 0;
      for (let i = 1; i < nodes.length; i += 1) {
        if (before > h * 0.95) break;
        reading = i - 1 + MathClamp((h * 0.95 - before) / (h * 0.4), 0, 1);
        before = nodes[i]?.getBoundingClientRect().bottom ?? before;
      }
      for (const cover of covers) {
        const box = cover.getBoundingClientRect();
        if (box.bottom <= edge) continue;
        if (box.top >= h) break;
        open = Math.max(open, box.top - edge);
        edge = box.bottom;
      }
      return { reading, open: Math.max(open, h - edge) };
    };
    // The part of the screen the page leaves clear for the spine, as [left, right]
    // in pixels: between the copy and the index on a wide screen, all of it on a
    // narrow one. The page only scrolls up and down, so it changes with the
    // window's size alone.
    let clear: [number, number] = [0, Infinity];
    const measure = () => {
      const w = window.innerWidth;
      clear = besideQuery.matches ? (rtl ? [0, w * 0.44] : [w * 0.56, w]) : [0, w];
      if (!wideQuery.matches) return;
      const a = copy?.getBoundingClientRect();
      const b = index?.getBoundingClientRect();
      if (a && b) clear = rtl ? [b.right + 16, a.left - 16] : [a.right + 16, b.left - 16];
    };
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(el);
    wideQuery.addEventListener("change", measure);
    let raf = 0;
    let last = 0;
    let time = 0;
    let visible = false;
    let drew = false;
    let wasGone = false;
    /** Ask for a frame, unless one is coming or the stage is off screen. */
    const wake = () => {
      if (!visible || raf) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += dt;
      const s = scene.current;
      const h = window.innerHeight;
      const wide = wideQuery.matches;
      // The footer slides up over the spine; once it fills the screen there is nothing left to draw.
      const gone = (article?.getBoundingClientRect().bottom ?? Infinity) <= 0;
      if (gone !== wasGone) {
        wasGone = gone;
        stage.style.visibility = gone ? "hidden" : "";
      }
      const narrow = wide ? null : readingNarrow(h);
      // Behind a section that fills a narrow screen, or under the footer, there is nothing to draw:
      // the loop rests until the page moves.
      const idle = gone || (narrow !== null && narrow.open <= 40 && drew);
      if (s && !idle) {
        // At the top of a wide screen the spine turns on its own; from there the page drives it.
        // On a narrow one the title lies over its foot, so the first section stays at the front, up clear of it.
        const reading = narrow ? narrow.reading : readingWide(h);
        // With reduced motion the spine never turns on its own, so the page drives it from the top.
        s.setTrack(narrow || calm || window.scrollY > h * 0.04 ? (calm ? Math.round(reading) : reading) : null);
        s.setClear(clear[0], clear[1]);
        s.setAxis(wide || besideQuery.matches ? (clear[0] + clear[1]) / 2 : null);
        const box = s.render(time, pointer);
        // Follow whichever object the spine brings to the front.
        if (box.focus !== focusRef.current) {
          focusRef.current = box.focus;
          cue("tick");
          setFocus(box.focus);
        }
        const pad = 12;
        // The brackets stand off the object, but not onto the text beside it.
        const from = Math.max(box.x - pad, clear[0]);
        const to = Math.max(from, Math.min(box.x + box.w + pad, clear[1]));
        if (brackets) {
          brackets.style.transform = `translate(${from}px, ${box.y - pad}px)`;
          brackets.style.width = `${to - from}px`;
          brackets.style.height = `${box.h + pad * 2}px`;
        }
        if (leader && wide) {
          // Wide screens: a hairline from the section's name in the index, level with it, to the
          // brackets; where the name is above or below them, it turns a corner to reach them.
          const row = el.querySelector<HTMLElement>(`[data-row="${focusRef.current}"]`);
          if (row) {
            const rr = row.getBoundingClientRect();
            const near = rtl ? from : to;
            const far = rtl ? rr.right + 6 : rr.left - 6;
            const level = rr.top + rr.height / 2;
            const top = box.y - pad;
            const foot = box.y + box.h + pad;
            const leg = level < top ? "up" : level > foot ? "down" : "level";
            if (leader.dataset.leg !== leg) leader.dataset.leg = leg;
            leader.style.width = `${Math.abs(far - near)}px`;
            leader.style.height = `${leg === "up" ? top - level : leg === "down" ? level - foot : 0}px`;
            leader.style.transform = `translate(${Math.min(near, far)}px, ${leg === "down" ? foot : level}px)`;
          }
        }
        if (!drew) {
          drew = true;
          setReady(true);
        }
      }
      if (visible && !idle) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    io.observe(stage);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake, { passive: true });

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
    // A held section lets go as soon as the page moves.
    const release = () => {
      window.removeEventListener("scroll", release);
      hold(-1);
    };
    const onClick = (event: MouseEvent) => {
      const i = at(event);
      const touch = (event as PointerEvent).pointerType !== "mouse";
      if (i < 0) {
        if (touch) release();
        return;
      }
      // A tap on a phone first stops the section at the front; a second tap goes.
      if (touch && i !== focusRef.current) {
        hold(i);
        window.addEventListener("scroll", release, { passive: true });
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
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      window.removeEventListener("scroll", release);
      wideQuery.removeEventListener("change", measure);
      stage.style.visibility = "";
      stage.removeEventListener("pointermove", onHover);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("click", onClick);
    };
  }, [webgl, calm, sections, hold, slow, rtl]);

  return (
    <div ref={root} className={`helix${webgl ? " has-3d" : ""}${ready ? " is-ready" : ""}${flat ? " is-flat" : ""}`}>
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
                aria-current={(ready || flat) && i === focus ? "true" : undefined}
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
