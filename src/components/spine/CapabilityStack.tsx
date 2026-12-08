"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import type { PyramidScene } from "@/components/story/pyramid-scene";
import { LAYER_COUNT } from "@/components/story/story-script";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";

const PyramidCanvas = dynamic(() => import("@/components/story/PyramidCanvas"), { ssr: false });

/**
 * The pyramid held apart into its layers: the end of the home story's "stack"
 * chapter, where all six stand in the frame. A pose per layer would mean
 * close-ups that read as fragments in a frame this size, so the camera stays
 * out and the chosen layer is lit and lifted instead.
 */
const STACK_VIEW = 0.33;
/** Degrees the camera goes round the stack from one capability to the next. */
const TURN = 12;

export type Capability = { title: string; body: string; href: string };

/**
 * What AI can do, as the chrome pyramid's layers, base first. Pointing at
 * one lights its layer and turns the camera round the stack; choosing it (click
 * or keyboard) also opens its line of detail, and the rest stay closed. Without
 * hardware WebGL the still mark stands in.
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
  // The item under the pointer, shown in the 3D without opening its text:
  // opening on hover would move the rows the pointer is still heading for.
  const [preview, setPreview] = useState<number | null>(null);
  const target = useRef(0);

  useEffect(() => {
    target.current = preview ?? open;
  }, [open, preview]);

  const onScene = useCallback((s: PyramidScene | null) => {
    scene.current = s;
  }, []);
  const onFail = useCallback(() => {
    scene.current = null;
    setReady(false);
    setWebgl(false);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // The scene is built shortly before it scrolls into view, not at page load.
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        setDepthOfField(canAffordDepthOfField());
        if (canRunScene()) setWebgl(true);
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el || !webgl) return;
    const stage = el.querySelector<HTMLElement>(".cap-stack__stage");
    const readout = el.querySelector<HTMLElement>("[data-readout]");
    if (!stage) return;
    let raf = 0;
    let last = 0;
    let time = 0;
    let visible = false;
    let at = Number.NaN;
    let drew = false;
    let shown = "";
    // The pointer, eased, so the stack leans rather than jumps.
    const aim = { x: 0, y: 0, gx: 0, gy: 0 };
    const steps = Math.max(1, items.length - 1);

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += dt;
      // Glide to the chosen item; reduced motion jumps.
      at = calm || Number.isNaN(at) ? target.current : at + (target.current - at) * (1 - Math.exp(-2.4 * dt));
      const s = scene.current;
      if (s) {
        aim.x += (aim.gx - aim.x) * (1 - Math.exp(-3 * dt));
        aim.y += (aim.gy - aim.y) * (1 - Math.exp(-3 * dt));
        s.setPointer(calm ? 0 : aim.x, calm ? 0 : aim.y);
        // The first item is the base layer, numbered as the home story numbers them.
        const out = s.render(STACK_VIEW, time, {
          layer: (at / steps) * (LAYER_COUNT - 1),
          turn: at * TURN,
        });
        if (readout && out.readout !== shown) {
          shown = out.readout;
          readout.textContent = shown;
        }
        if (!drew) {
          drew = true;
          setReady(true);
        }
      } else if (drew) {
        // The scene is gone (a lost graphics context): its readout goes with it.
        drew = false;
        shown = "";
        if (readout) readout.textContent = "";
      }
      if (visible) raf = requestAnimationFrame(frame);
    };
    // Draw only while the pyramid itself is on screen, not its list.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(stage);
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      aim.gx = (event.clientX / window.innerWidth) * 2 - 1;
      aim.gy = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [webgl, calm, items.length]);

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

      <ol className="cap-stack__list" onPointerLeave={() => setPreview(null)}>
        {items.map((item, i) => (
          <li key={item.title} className={i === open ? "is-open" : undefined}>
            <button
              type="button"
              data-interactive
              aria-expanded={i === open}
              aria-controls={`cap-${i}`}
              onClick={() => {
                setOpen(i);
                // The choice outranks whatever the pointer was resting on.
                setPreview(null);
              }}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setPreview(i);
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
