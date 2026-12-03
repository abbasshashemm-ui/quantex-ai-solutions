"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import type { PyramidScene } from "@/components/story/pyramid-scene";
import { clamp } from "@/components/story/story-script";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";

const PyramidCanvas = dynamic(() => import("@/components/story/PyramidCanvas"), { ssr: false });

/**
 * The pyramid held apart into its layers (the home story's "stack" chapter).
 * Each capability turns the camera a little further round it; a pose per
 * layer would mean close-ups that read as fragments in a frame this size.
 */
const STACK_VIEW: readonly [number, number] = [0.305, 0.335];

export type Capability = { title: string; body: string; href: string };

/**
 * What AI can do, as the chrome pyramid's layers: choosing one (click, or hover
 * with a mouse) turns the camera round the stack and opens its line of detail; the
 * rest stay closed. Without hardware WebGL the still mark stands in.
 */
export function CapabilityStack({
  items,
  rtl = false,
  more,
}: {
  items: Capability[];
  rtl?: boolean;
  /** "Learn more" in the page's language. */
  more: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<PyramidScene | null>(null);
  const [webgl, setWebgl] = useState(false);
  const [ready, setReady] = useState(false);
  const [calm, setCalm] = useState(false);
  const [depthOfField, setDepthOfField] = useState(true);
  const [open, setOpen] = useState(0);
  const target = useRef(0);

  useEffect(() => {
    const [a, b] = STACK_VIEW;
    target.current = a + (b - a) * (open / Math.max(1, items.length - 1));
  }, [open, items.length]);

  const onScene = useCallback((s: PyramidScene | null) => {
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
      setDepthOfField(canAffordDepthOfField());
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
    const readout = el.querySelector<HTMLElement>("[data-readout]");
    let raf = 0;
    let last = 0;
    let time = 0;
    let visible = false;
    let p = Number.NaN;
    let drew = false;

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += dt;
      // Glide to the chosen layer; reduced motion jumps.
      p = calm || Number.isNaN(p) ? target.current : p + (target.current - p) * (1 - Math.exp(-2.4 * dt));
      const s = scene.current;
      if (s) {
        const out = s.render(clamp(p, 0, 1), time);
        if (readout) readout.textContent = out.readout;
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
    io.observe(el);
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      scene.current?.setPointer((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [webgl, calm]);

  return (
    <div ref={root} className={`cap-stack${ready ? " is-3d" : ""}`}>
      <figure className="cap-stack__stage" data-force-dark aria-hidden>
        <Image
          src="/hero/chrome-mark.webp"
          alt=""
          width={1000}
          height={1000}
          sizes="(max-width: 1024px) 70vw, 28rem"
          className="cap-stack__poster"
        />
        {webgl ? (
          <PyramidCanvas
            rtl={rtl}
            calm={calm}
            depthOfField={depthOfField}
            framing="centred"
            onScene={onScene}
            onFail={onFail}
          />
        ) : null}
        <p className="cap-stack__readout" data-readout />
      </figure>

      <ol className="cap-stack__list">
        {items.map((item, i) => (
          <li key={item.title} className={i === open ? "is-open" : undefined}>
            <button
              type="button"
              data-interactive
              aria-expanded={i === open}
              aria-controls={`cap-${i}`}
              onClick={() => setOpen(i)}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setOpen(i);
              }}
            >
              <span className="cap-stack__n">{String(i + 1).padStart(2, "0")}</span>
              <span className="cap-stack__title">{item.title}</span>
            </button>
            <div id={`cap-${i}`} className="cap-stack__body" hidden={i !== open}>
              <p>{item.body}</p>
              <Link href={item.href} data-interactive className="text-link">
                {more} <span aria-hidden>{rtl ? "←" : "→"}</span>
                <span className="sr-only">: {item.title}</span>
              </Link>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
