"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { canAffordDepthOfField, canRunScene } from "@/components/story/gpu";
import type { TabletSpec, TowerScene } from "./tower-scene";

const TowerCanvas = dynamic(() => import("./TowerCanvas"), { ssr: false });

export type TowerGuide = {
  href: string;
  title: string;
  readingTime: string;
  /** Short name of the guide's group, engraved on the tablet. */
  group: string;
  groupIndex: number;
};

type Props = {
  guides: TowerGuide[];
  rtl: boolean;
  labels: { read: string; skip: string; skipTo: string; index: string };
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Holds on each tablet, then moves to the next: the scroll settles on a guide. */
const settle = (x: number) => {
  const k = Math.floor(x);
  const t = clamp((x - k - 0.2) / 0.6, 0, 1);
  return k + t * t * (3 - 2 * t);
};

/**
 * The guides as a tower of engraved chrome tablets, one per guide. Scrolling
 * descends the tower; a tracking overlay locks on to the guide in focus (or
 * the one under the pointer) and names it. Only with hardware WebGL: without
 * it this renders nothing and the ordinary list below is the page.
 */
export function GuideTower({ guides, rtl, labels }: Props) {
  const router = useRouter();
  const root = useRef<HTMLElement>(null);
  const scene = useRef<TowerScene | null>(null);
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [calm, setCalm] = useState(false);
  const [depthOfField, setDepthOfField] = useState(true);

  const specs = useMemo<TabletSpec[]>(
    () =>
      guides.map((g, i) => ({
        number: String(i + 1).padStart(2, "0"),
        group: g.group,
        groupIndex: g.groupIndex,
      })),
    [guides],
  );

  const onScene = useCallback((s: TowerScene | null) => {
    scene.current = s;
  }, []);
  const onFail = useCallback(() => {
    scene.current = null;
    setReady(false);
    setOn(false);
  }, []);

  useEffect(() => {
    const start = () => {
      setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setDepthOfField(canAffordDepthOfField());
      if (canRunScene()) setOn(true);
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const id = globalThis.setTimeout(start, 300);
    return () => globalThis.clearTimeout(id);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el || !on) return;
    const stage = el.querySelector<HTMLElement>(".tower__stage")!;
    const lockBox = el.querySelector<HTMLElement>("[data-lock]")!;
    const coords = [...el.querySelectorAll<HTMLElement>("[data-coord]")];
    const orbit = el.querySelector<SVGCircleElement>("[data-orbit]")!;
    const leader = el.querySelector<SVGLineElement>("[data-leader]")!;
    const readout = el.querySelector<HTMLElement>("[data-readout]")!;
    const cards = [...el.querySelectorAll<HTMLElement>("[data-card]")];
    const marks = [...el.querySelectorAll<HTMLElement>("[data-mark]")];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const last = guides.length - 1;

    let visible = false;
    let raf = 0;
    let lastNow = 0;
    let time = 0;
    let focus = -1;
    let hovered = -1;
    let lock = -1;
    let drew = false;
    // The overlay box as drawn: it chases the real box, which is what makes it track.
    const box = { x0: 0, y0: 0, x1: 0, y1: 0 };

    const progress = () => {
      const r = el.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1);
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
      lastNow = now;
      time += dt;
      const goal = settle(progress() * last);
      focus = focus < 0 || reduce ? goal : focus + (goal - focus) * (1 - Math.exp(-6 * dt));
      const next = hovered >= 0 ? hovered : Math.round(focus);

      if (next !== lock) {
        lock = next;
        cards.forEach((card, i) => card.classList.toggle("is-on", i === lock));
        marks.forEach((mark, i) => mark.classList.toggle("is-on", i === lock));
        // Acquire: the brackets open wide, then close on the new target.
        const w = box.x1 - box.x0;
        const h = box.y1 - box.y0;
        if (drew) Object.assign(box, { x0: box.x0 - w * 0.4, y0: box.y0 - h * 0.4, x1: box.x1 + w * 0.4, y1: box.y1 + h * 0.4 });
      }

      const s = scene.current;
      if (s) {
        const out = s.render(focus, time, lock);
        const xs = out.corners.map((c) => c[0]);
        const ys = out.corners.map((c) => c[1]);
        const pad = 14;
        const goalBox = {
          x0: Math.min(...xs) - pad,
          y0: Math.min(...ys) - pad,
          x1: Math.max(...xs) + pad,
          y1: Math.max(...ys) + pad,
        };
        const k = !drew || reduce ? 1 : 1 - Math.exp(-11 * dt);
        box.x0 += (goalBox.x0 - box.x0) * k;
        box.y0 += (goalBox.y0 - box.y0) * k;
        box.x1 += (goalBox.x1 - box.x1) * k;
        box.y1 += (goalBox.y1 - box.y1) * k;
        lockBox.style.transform = `translate(${box.x0.toFixed(1)}px, ${box.y0.toFixed(1)}px)`;
        lockBox.style.width = `${(box.x1 - box.x0).toFixed(1)}px`;
        lockBox.style.height = `${(box.y1 - box.y0).toFixed(1)}px`;

        out.corners.forEach(([x, y], i) => {
          const c = coords[i];
          if (!c) return;
          c.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          c.dataset.text = `x: ${Math.round(x)}  y: ${Math.round(y)}`;
          c.firstElementChild!.textContent = c.dataset.text;
          // Near the right edge the label goes on the other side of its marker.
          c.classList.toggle("is-flip", x > stage.clientWidth - 140);
        });

        const [cx, cy] = out.center;
        const radius = Math.max(box.x1 - box.x0, box.y1 - box.y0) * 0.72;
        orbit.setAttribute("cx", cx.toFixed(1));
        orbit.setAttribute("cy", cy.toFixed(1));
        orbit.setAttribute("r", radius.toFixed(1));
        orbit.style.strokeDashoffset = reduce ? "0" : (-time * 14).toFixed(1);

        // A leader from the guide's card to the nearest corner of the box.
        const card = cards[lock];
        if (card) {
          const cr = card.getBoundingClientRect();
          const sr = stage.getBoundingClientRect();
          const phone = sr.width <= 700;
          const ax = phone ? cr.left - sr.left + 24 : rtl ? cr.left - sr.left : cr.right - sr.left;
          const ay = phone ? cr.top - sr.top : cr.top - sr.top + 18;
          const bx = phone ? (box.x0 + box.x1) / 2 : Math.abs(ax - box.x0) < Math.abs(ax - box.x1) ? box.x0 : box.x1;
          const by = phone ? box.y1 : box.y0;
          leader.setAttribute("x1", ax.toFixed(1));
          leader.setAttribute("y1", ay.toFixed(1));
          leader.setAttribute("x2", bx.toFixed(1));
          leader.setAttribute("y2", by.toFixed(1));
        }
        readout.textContent = out.readout;
        if (!drew) {
          drew = true;
          setReady(true);
        }
      }
      if (visible) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (!raf && visible) {
        lastNow = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    io.observe(el);

    // Desktop pointers can lock on to any tablet and open it; touch follows the scroll.
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !scene.current) return;
      if ((event.target as HTMLElement).closest("a, button")) {
        return;
      }
      const r = stage.getBoundingClientRect();
      hovered = scene.current.pick(event.clientX - r.left, event.clientY - r.top);
      stage.style.cursor = hovered >= 0 ? "pointer" : "";
    };
    const onLeave = () => {
      hovered = -1;
      stage.style.cursor = "";
    };
    const onClick = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest("a, button")) return;
      if (hovered >= 0) router.push(guides[hovered].href);
    };
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("click", onClick);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("click", onClick);
    };
  }, [on, guides, rtl, router]);

  /** Scroll so the tower settles on guide i. */
  const goTo = (i: number) => {
    const el = root.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (span * i) / Math.max(1, guides.length - 1), behavior: "smooth" });
  };

  if (!on) return null;

  return (
    <section
      ref={root}
      className={`tower${ready ? " is-ready" : ""}`}
      style={{ "--count": guides.length } as React.CSSProperties}
      aria-label={labels.index}
    >
      <div className="tower__stage" data-force-dark>
        <TowerCanvas specs={specs} rtl={rtl} calm={calm} depthOfField={depthOfField} onScene={onScene} onFail={onFail} />

        <svg className="tower__hud" aria-hidden>
          <circle data-orbit className="tower__orbit" />
          <line data-leader className="tower__leader" />
        </svg>
        <div className="tower__lock" data-lock aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </div>
        {[0, 1, 2].map((i) => (
          <span key={i} className="tower__coord" data-coord aria-hidden>
            <span />
          </span>
        ))}
        <p className="tower__readout" data-readout aria-hidden />

        <ol className="tower__cards">
          {guides.map((guide, i) => (
            <li key={guide.href} className="tower__card" data-card>
              <p className="tower__kicker">
                {String(i + 1).padStart(2, "0")} <span>{"✦"}</span> {guide.group}
              </p>
              <Link href={guide.href} className="tower__title" data-interactive>
                {guide.title}
              </Link>
              <p className="tower__meta">
                {guide.readingTime} <span aria-hidden>·</span>{" "}
                <Link href={guide.href} data-interactive>
                  {labels.read} {rtl ? "↖" : "↗"}
                </Link>
              </p>
            </li>
          ))}
        </ol>

        <ol className="tower__index" aria-label={labels.index}>
          {guides.map((guide, i) => (
            <li key={guide.href}>
              <button type="button" data-mark onClick={() => goTo(i)} aria-label={guide.title}>
                {String(i + 1).padStart(2, "0")}
              </button>
            </li>
          ))}
        </ol>

        <a className="tower__skip" href={labels.skipTo} data-interactive>
          {labels.skip} ↓
        </a>
      </div>
    </section>
  );
}
