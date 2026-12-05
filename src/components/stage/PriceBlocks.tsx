"use client";

import { useCallback, useEffect, useRef } from "react";
import { StageView } from "./StageView";
import type { View } from "./stage";
import type { PriceView } from "./price-view";

/** How tall each plan's stack is: the first plan one slab, the last a full stack. */
function stacksFor(plans: number): number[] {
  if (plans <= 1) return [2];
  if (plans === 2) return [1, 3];
  return Array.from({ length: plans }, (_, i) => Math.round(1 + (i * 3) / (plans - 1)));
}

/**
 * The chrome blocks over a pricing group's columns. Sits just before the
 * group's list of plans and follows the visitor's hover and focus there.
 */
export function PriceBlocks({ plans, featured }: { plans: number; featured: number }) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<PriceView | null>(null);

  const load = useCallback(
    () => import("./price-view").then((m) => m.priceView(stacksFor(plans), featured)),
    [plans, featured],
  );

  const measure = useCallback(() => {
    const el = box.current;
    const list = el?.nextElementSibling;
    if (!el || !list) return;
    const a = el.getBoundingClientRect();
    const cols = Array.from(list.children) as HTMLElement[];
    const centres = cols.map((c) => {
      const r = c.getBoundingClientRect();
      return ((r.left + r.width / 2 - a.left) / a.width) * 2 - 1;
    });
    // Stacked columns (phones): spread the blocks across instead.
    const sideBySide = new Set(centres.map((c) => c.toFixed(2))).size === centres.length;
    if (sideBySide) view.current?.setColumns(centres);
  }, []);

  const onView = useCallback(
    (v: View | null) => {
      view.current = v as PriceView | null;
      measure();
    },
    [measure],
  );

  useEffect(() => {
    const list = box.current?.nextElementSibling;
    if (!list) return;
    const cols = Array.from(list.children) as HTMLElement[];
    const set = (i: number) => {
      view.current?.setActive(i);
      cols.forEach((c, n) => c.classList.toggle("is-active", n === i));
    };
    const offs = cols.flatMap((col, i) => {
      const on = () => set(i);
      const off = (event: Event) => {
        const next = (event as FocusEvent).relatedTarget as Node | null;
        if (!next || !col.contains(next)) set(-1);
      };
      col.addEventListener("pointerenter", on);
      col.addEventListener("focusin", on);
      col.addEventListener("pointerleave", off);
      col.addEventListener("focusout", off);
      return [
        () => col.removeEventListener("pointerenter", on),
        () => col.removeEventListener("focusin", on),
        () => col.removeEventListener("pointerleave", off),
        () => col.removeEventListener("focusout", off),
      ];
    });
    const resize = new ResizeObserver(measure);
    resize.observe(list);
    return () => {
      offs.forEach((off) => off());
      resize.disconnect();
    };
  }, [measure]);

  return (
    <div ref={box} className="price-blocks" aria-hidden>
      <StageView className="price-blocks__stage" load={load} onView={onView} land="stairs" />
    </div>
  );
}
