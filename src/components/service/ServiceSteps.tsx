"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import type { ServiceView } from "@/components/stage/service-view";
import { SERVICE_OBJECT } from "@/components/stage/objects-map";

type Step = { label: string; detail: string };

/**
 * "How it works": the service's object held beside the steps, coming apart
 * as the visitor reads down them. Each part is a step, and the step in the
 * middle of the screen is the part that stands out.
 */
export function ServiceSteps({
  slug,
  title,
  steps,
  rtl = false,
}: {
  slug: string;
  title: string;
  steps: Step[];
  rtl?: boolean;
}) {
  const kind = SERVICE_OBJECT[slug] ?? "mark";
  const root = useRef<HTMLElement>(null);
  const object = useRef<ServiceView | null>(null);
  const [current, setCurrent] = useState(-1);

  const load = useCallback(
    () => import("@/components/stage/service-view").then((m) => m.serviceView(kind, { rtl })),
    [kind, rtl],
  );
  const onView = useCallback((view: View | null) => {
    object.current = view as ServiceView | null;
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const rows = Array.from(el.querySelectorAll<HTMLElement>("[data-step]"));
    let raf = 0;
    const measure = () => {
      raf = 0;
      const middle = window.innerHeight * 0.5;
      const box = el.getBoundingClientRect();
      // Apart as soon as the section reaches the middle of the screen.
      const apart = Math.min(1, Math.max(0, (middle - box.top) / (window.innerHeight * 0.35)));
      let step = -1;
      rows.forEach((row, i) => {
        const r = row.getBoundingClientRect();
        if (r.top < middle + 40) step = i;
      });
      if (box.bottom < middle * 0.6) step = -1;
      object.current?.setApart(apart);
      object.current?.setStep(step);
      setCurrent(step);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section ref={root} className="service-steps" aria-labelledby="service-steps-title">
      <h2 id="service-steps-title" className="alu-display page-h2 service-steps__title">
        {title}
      </h2>
      <div className="service-steps__body">
        <div className="service-steps__hold">
          <StageView
            className="service-steps__stage"
            load={load}
            onView={onView}
            poster={<Image src="/hero/chrome-mark.webp" alt="" width={320} height={320} sizes="40vw" />}
          />
        </div>
        <ol className="service-steps__list">
          {steps.map((step, i) => (
            <li key={step.label} data-step={i} aria-current={i === current ? "step" : undefined}>
              <span className="service-steps__n">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="service-steps__label">{step.label}</h3>
              <p className="service-steps__detail">{step.detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
