"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";
import type { HelixScene } from "./helix-scene";

const MathClamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

const HelixCanvas = dynamic(() => import("./HelixCanvas"), { ssr: false });

export type HelixSection = { id: string; label: string };

/**
 * The page's opening and its index: the copy on one side, a chrome spine in
 * the middle with one object per section spiralling round it, and the list
 * of sections on the other side. The spine never stops turning, bringing
 * the sections past the front one after another; pointing at it slows it to a
 * crawl, pointing at a name stops that section at the front, and a click
 * goes to the section. Without hardware WebGL the still mark stands in and
 * the list does the work.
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

  /** Hold section `i` at the front (-1: let the spine turn again). */
  const hold = useCallback((i: number) => {
    scene.current?.setHeld(i);
  }, []);
  /** Slow the spine while the visitor points at it or its index. */
  const slow = useCallback((on: boolean) => {
    scene.current?.setPace(on ? 0.12 : 1);
  }, []);

  const onScene = useCallback((s: HelixScene | null) => {
    scene.current = s;
  }, []);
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
    const pointer = { x: 0, y: 0 };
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
      if (s) {
        const box = s.render(time, pointer);
        // The spine is always turning: follow whichever object it brings to the front.
        if (box.focus !== focusRef.current) {
          focusRef.current = box.focus;
          setFocus(box.focus);
        }
        const pad = 12;
        if (brackets) {
          brackets.style.transform = `translate(${box.x - pad}px, ${box.y - pad}px)`;
          brackets.style.width = `${box.w + pad * 2}px`;
          brackets.style.height = `${box.h + pad * 2}px`;
        }
        const wide = window.innerWidth >= 1024;
        if (tag && !wide) {
          // Phones: the name under the object, kept inside the stage.
          const x = MathClamp(box.x + box.w / 2 - tag.offsetWidth / 2, 8, stage.clientWidth - tag.offsetWidth - 8);
          tag.style.transform = `translate(${x}px, ${box.y + box.h + pad + 8}px)`;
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
      window.removeEventListener("pointermove", onMove);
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
          priority
        />
        {webgl ? <HelixCanvas sections={sections.length} rtl={rtl} calm={calm} bloom={bloom} onScene={onScene} onFail={onFail} /> : null}
        <div className="helix__lock" data-lock />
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
