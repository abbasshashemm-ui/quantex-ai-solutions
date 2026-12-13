"use client";

import { type CSSProperties, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cue } from "@/components/sound/sound";
import type { PageLocale } from "@/lib/services/copy";
import { type Device, LOW, type Measure, type Risk, type Role, STOCK, WORDS } from "./build-copy";
import { FrameBox } from "./FrameBox";

/**
 * How long the page holds at each stop of the build, in hundredths of the
 * screen's height: the first step's questions, the prototype, the three
 * cycles of the build, then the launch and each thing the visitor gets.
 */
const HOLD = [80, 80, 65, 65, 65, 50, 50, 50, 50, 50, 60];
const RUN = HOLD.reduce((sum, length) => sum + length, 0);
/** The stop each of the four steps begins at. */
const STEP_AT = [0, 1, 2, 5];
const CYCLES = 3;

const ROLES: Role[] = ["staff", "customer", "admin"];
const RISKS: Risk[] = ["runout", "mistake"];
const MEASURES: Measure[] = ["sales", "value"];
const DEVICES: Device[] = ["desktop", "tablet", "phone"];

/** The widest device the screen itself can show the application as. */
const FITS = ["(min-width: 1000px)", "(min-width: 700px)"];
const watchFit = (changed: () => void) => {
  const lists = FITS.map((query) => window.matchMedia(query));
  lists.forEach((list) => list.addEventListener("change", changed));
  return () => lists.forEach((list) => list.removeEventListener("change", changed));
};
const widestFit = (): Device => DEVICES[FITS.findIndex((query) => window.matchMedia(query).matches)] ?? "phone";

/**
 * A screen too small to hold the whole application in one box (a phone, or a
 * short window) gets the build as four boxes down the page, one a step.
 */
const FLOW = "(max-width: 899px), (max-height: 640px)";
const watchFlow = (changed: () => void) => {
  const list = window.matchMedia(FLOW);
  list.addEventListener("change", changed);
  return () => list.removeEventListener("change", changed);
};
const inFlow = () => window.matchMedia(FLOW).matches;

type Props = {
  locale: PageLocale;
  rtl: boolean;
  /** The service's four steps, and what the visitor gets: the shared copy. */
  steps: { label: string; detail: string }[];
  deliverables: string[];
  /** The headings those two lists go under. */
  howLabel: string;
  getLabel: string;
};

/**
 * The custom software page builds an application with the visitor. One box
 * is held on the screen while the page goes by, and it goes through the four
 * steps the service works in: the questions asked first, the screens
 * sketched, the build a working part at a time, the launch. The visitor's
 * answers decide what is built, and every part that is built works. Its chrome
 * frame is fitted as it goes: corners first, then a rail for each cycle of
 * the build and the last at the launch. Launched, each thing the service
 * delivers is one of the application's own controls.
 *
 * On a small screen the same build is four boxes down the page, one a step,
 * each as tall as what is in it; the build's cycles and the things delivered
 * are gone through with the box's own button.
 */
export function BuildApp({ locale, rtl, steps, deliverables, howLabel, getLabel }: Props) {
  const w = WORDS[locale];
  const arrow = rtl ? "←" : "→";
  const track = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const flow = useSyncExternalStore(watchFlow, inFlow, () => false);
  // The stop the page has been scrolled to, where one box is held on the screen.
  const [scrolled, setScrolled] = useState(0);
  // Where each step has its own box: the stops the build's box and the launch's are at.
  const [cycle, setCycle] = useState(STEP_AT[2]);
  const [given, setGiven] = useState(STEP_AT[3]);

  // What the first step finds out.
  const [roles, setRoles] = useState<Role[]>(["staff", "admin"]);
  const [risks, setRisks] = useState<Risk[]>(["runout"]);
  const [measure, setMeasure] = useState<Measure>("sales");
  // The prototype's sketches, each tested or not.
  const [tested, setTested] = useState([false, false, false]);
  // The application itself.
  const [counts, setCounts] = useState(() => STOCK.map((item) => item.count));
  const [sales, setSales] = useState<number[]>([]);
  const [role, setRole] = useState<Role>("staff");
  const [device, setDevice] = useState<Device>("desktop");
  const [guide, setGuide] = useState(false);
  const [feature, setFeature] = useState(false);
  const [exported, setExported] = useState(false);
  const widest = useSyncExternalStore(watchFit, widestFit, (): Device => "desktop");

  const active = roles.includes(role) ? role : roles[0];
  const shown = DEVICES[Math.max(DEVICES.indexOf(device), DEVICES.indexOf(widest))];

  useEffect(() => {
    const el = track.current;
    const hold = pin.current;
    if (!el || !hold) return;
    const page = el.closest<HTMLElement>("article");
    const header = document.querySelector<HTMLElement>(".site-header");
    let raf = 0;
    /** Which stop the page has been scrolled to. */
    const measureStop = () => {
      raf = 0;
      const gone = (-el.getBoundingClientRect().top / Math.max(1, hold.offsetHeight)) * 100;
      let at = 0;
      let from = 0;
      HOLD.forEach((length, i) => {
        if (gone >= from) at = i;
        from += length;
      });
      setScrolled(at);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measureStop);
    };
    const layout = () => {
      page?.style.setProperty("--head", `${Math.round(header?.getBoundingClientRect().bottom ?? 72)}px`);
      if (!flow) queue();
    };
    layout();
    const sizes = new ResizeObserver(layout);
    sizes.observe(el);
    if (header) sizes.observe(header);
    if (!flow) window.addEventListener("scroll", queue, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      window.removeEventListener("scroll", queue);
    };
  }, [flow]);

  /** Brings a part of the page to the top of the screen. */
  const show = (part: Element | null | undefined) => {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    part?.scrollIntoView({ behavior, block: "start" });
  };
  /** Takes the page to a stop of the build, where one box is held on the screen. */
  const goTo = (to: number) => {
    const el = track.current;
    const hold = pin.current;
    if (!el || !hold) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    const from = HOLD.slice(0, to).reduce((sum, length) => sum + length, 0);
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY + (from / 100) * hold.offsetHeight + 2,
      behavior,
    });
  };
  /** Goes to one of the four steps. */
  const toStep = (index: number) => (flow ? show(pin.current?.children[index]) : goTo(STEP_AT[index]));
  /** Goes on from a stop: to the next one, and from the last to what follows the build. */
  const onFrom = (at: number) => {
    if (at === HOLD.length - 1) show(track.current?.nextElementSibling);
    else if (!flow) goTo(at + 1);
    else if (at >= STEP_AT[3]) setGiven(at + 1);
    else if (at >= STEP_AT[2] && at < STEP_AT[3] - 1) setCycle(at + 1);
    else toStep(STEP_AT.findLastIndex((from) => at >= from) + 1);
  };

  const sell = (item: number) => {
    if (counts[item] === 0) return;
    setCounts(counts.map((count, i) => (i === item ? count - 1 : count)));
    setSales([...sales, item]);
    setExported(false);
    cue("tick");
  };
  const undo = () => {
    const item = sales.at(-1);
    if (item === undefined) return;
    setCounts(counts.map((count, i) => (i === item ? count + 1 : count)));
    setSales(sales.slice(0, -1));
    setExported(false);
  };
  const add = (item: number) => setCounts(counts.map((count, i) => (i === item ? count + 5 : count)));

  /** Saves the day's sales as a file a spreadsheet opens. */
  const exportDay = () => {
    const cell = (text: string) => `"${text.replace(/"/g, '""')}"`;
    const lines = [[w.stock, "$"], ...sales.map((item) => [w.items[item], String(STOCK[item].price)])].map((line) => line.map(cell).join(","));
    const url = URL.createObjectURL(new Blob([`﻿${lines.join("\n")}`], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "sales.csv";
    link.click();
    URL.revokeObjectURL(url);
    setExported(true);
  };

  const total = sales.reduce((sum, item) => sum + STOCK[item].price, 0);
  const value = counts.reduce((sum, count, i) => sum + count * STOCK[i].price, 0);
  const short = w.items.filter((_, i) => counts[i] <= LOW);
  const figureName = active === "customer" ? w.orders : measure === "sales" ? w.today : w.measure.options.value;

  /** One of the first step's questions: its answers are pressed on and off. */
  const question = <T extends string>(ask: string, options: T[], names: Record<T, string>, chosen: T[], choose: (option: T) => void) => (
    <fieldset className="bld-ask">
      <legend className="svc-code">{ask}</legend>
      <div className="bld-ask__options">
        {options.map((option) => (
          <button key={option} type="button" data-interactive aria-pressed={chosen.includes(option)} onClick={() => choose(option)}>
            {names[option]}
          </button>
        ))}
      </div>
    </fieldset>
  );
  const toggle = <T,>(all: T[], option: T) => (all.includes(option) ? all.filter((one) => one !== option) : [...all, option]);

  /** The application's box at one stop of the build. */
  const box = (stop: number, index: number) => {
    const step = STEP_AT.findLastIndex((at) => stop >= at);
    /** How many of the application's three parts work: the stock list, the day's figure, who sees what. */
    const built = Math.min(CYCLES, Math.max(0, stop - 1));
    const launched = stop >= STEP_AT[3];
    /** Which of the things the visitor gets is being shown, once it is launched. */
    const got = launched ? stop - STEP_AT[3] : -1;
    const rails = stop < 2 ? 0 : Math.min(4, stop - 1);

    /** A screen that is still a drawing. In the prototype it is opened to mark it tested; in the build it says which cycle makes it. */
    const sketch = (index: number, label: string) => {
      const note = step === 1 ? (tested[index] ? w.tested : w.sketch) : w.cycle(index + 1, CYCLES);
      const inner = (
        <>
          <span className="bld-sketch__name">{label}</span>
          <span className="svc-code">{note}</span>
        </>
      );
      return step === 1 ? (
        <button
          type="button"
          className="bld-sketch"
          data-interactive
          aria-pressed={tested[index]}
          onClick={() => setTested(tested.map((done, i) => (i === index ? !done : done)))}
        >
          {inner}
        </button>
      ) : (
        <div className="bld-sketch">{inner}</div>
      );
    };

    const list =
      built >= 1 ? (
        <div className="bld-pane">
          <p className="svc-code">
            {w.stock} · {w.sample}
          </p>
          <ul className="bld-rows">
            {STOCK.map((item, i) => {
              const count = counts[i];
              const flag = count === 0 ? w.out : risks.includes("runout") && count <= LOW ? w.low : null;
              return (
                <li key={i}>
                  <span className="bld-rows__name">{w.items[i]}</span>
                  <span className="bld-rows__count">
                    {active === "customer" ? (count === 0 ? w.out : w.available) : w.inStock(count)}
                    {active !== "customer" && flag ? <em className="svc-code">{flag}</em> : null}
                  </span>
                  <span className="bld-rows__price" dir="ltr">
                    ${item.price}
                  </span>
                  {active === "admin" ? (
                    <button type="button" data-interactive onClick={() => add(i)}>
                      {w.add}
                    </button>
                  ) : (
                    <button type="button" data-interactive disabled={count === 0} onClick={() => sell(i)}>
                      {active === "customer" ? w.order : w.sell}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {feature ? (
            <p className="bld-reorder">
              <span className="svc-code">{w.reorder}</span> {short.length ? short.join(" · ") : w.nothing}
            </p>
          ) : null}
        </div>
      ) : (
        sketch(0, w.screens.list)
      );

    const figure =
      built >= 2 ? (
        <div className="bld-pane bld-pane--figure">
          <p className="svc-code">{figureName}</p>
          <p className="bld-figure" dir="ltr">
            {active === "customer" ? sales.length : `$${measure === "sales" ? total : value}`}
          </p>
          {active === "customer" ? null : <p className="bld-figure__note">{w.sales(sales.length)}</p>}
          {/* The guide, when it is open, has the room the latest sales are listed in. */}
          {guide && launched ? null : (
            <ul className="bld-recent">
              {sales
                .slice(-3)
                .reverse()
                .map((item, i) => (
                  <li key={`${sales.length - i}`}>
                    <span>{w.items[item]}</span>
                    <span dir="ltr">${STOCK[item].price}</span>
                  </li>
                ))}
            </ul>
          )}
          {risks.includes("mistake") && active !== "customer" && sales.length ? (
            <button type="button" className="bld-undo" data-interactive onClick={undo}>
              {w.undo}
            </button>
          ) : null}
        </div>
      ) : (
        sketch(1, w.measure.options[measure])
      );

    const tools =
      built >= 3 ? (
        <div className="bld-tools svc-code">
          <div role="group" aria-label={w.who.ask} data-lit={got === 1 || undefined}>
            {roles.map((option) => (
              <button key={option} type="button" data-interactive aria-pressed={option === active} onClick={() => setRole(option)}>
                {w.who.options[option]}
              </button>
            ))}
          </div>
          {launched ? (
            <>
              <div role="group" aria-label={deliverables[3]} data-lit={got === 3 || undefined}>
                {DEVICES.map((option) => (
                  <button
                    key={option}
                    type="button"
                    data-interactive
                    aria-pressed={option === shown}
                    disabled={DEVICES.indexOf(option) < DEVICES.indexOf(widest)}
                    onClick={() => setDevice(option)}
                  >
                    {w.devices[option]}
                  </button>
                ))}
              </div>
              <button type="button" data-interactive data-lit={got === 2 || undefined} onClick={exportDay}>
                {exported ? w.exported : w.export}
              </button>
              <button type="button" data-interactive data-lit={got === 4 || undefined} aria-pressed={guide} onClick={() => setGuide(!guide)}>
                {w.guide}
              </button>
              <button type="button" data-interactive data-lit={got === 5 || undefined} aria-pressed={feature} onClick={() => setFeature(!feature)}>
                {w.feature}
              </button>
            </>
          ) : null}
        </div>
      ) : null;

    const next = (label: string) => (
      <button type="button" className="bld-next" data-interactive onClick={() => onFrom(stop)}>
        {label} <span aria-hidden>{arrow}</span>
      </button>
    );

    return (
      <div key={index} className="bld-app" data-stop={stop} data-step={step} data-device={launched ? shown : widest}>
        <FrameBox rails={rails} rtl={rtl} />
        <span className="bld-app__wire" aria-hidden />
        <div className="bld-app__in">
          <ol className="bld-tabs svc-code">
            {steps.map((item, i) => (
              <li key={item.label}>
                <button type="button" data-interactive aria-current={i === step ? "step" : undefined} onClick={() => toStep(i)}>
                  <span>{String(i + 1).padStart(2, "0")}</span> <span className="bld-tabs__name">{item.label}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="bld-say">{steps[step]?.detail}</p>

          {step === 0 ? (
            <div className="bld-body bld-body--asks">
              {question(w.who.ask, ROLES, w.who.options, roles, (option) => {
                // Somebody has to use it.
                const left = toggle(roles, option);
                if (left.length) setRoles(ROLES.filter((one) => left.includes(one)));
              })}
              {question(w.wrong.ask, RISKS, w.wrong.options, risks, (option) => setRisks(toggle(risks, option)))}
              {question(w.measure.ask, MEASURES, w.measure.options, [measure], setMeasure)}
            </div>
          ) : (
            <div className="bld-body">
              {tools}
              <div className="bld-sample">
                {list}
                <div className="bld-sample__side">
                  {figure}
                  {built < 3 ? sketch(2, roles.map((option) => w.who.options[option]).join(" · ")) : null}
                  {guide && launched ? (
                    <ol className="bld-guide">
                      {w.guideLines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ol>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          <div className="bld-foot">
            {step === 0 ? (
              <>
                <span className="svc-code">{w.shape}</span>
                {next(w.next[0])}
              </>
            ) : step === 1 ? (
              <>
                <span className="svc-code">{w.testHint}</span>
                {next(w.next[1])}
              </>
            ) : step === 2 ? (
              <>
                <span className="svc-code">
                  {w.cycle(built, CYCLES)} · <span className="bld-foot__hint">{w.hints[built - 1]}</span>
                </span>
                {next(built < CYCLES ? w.next[2] : w.next[3])}
              </>
            ) : (
              <>
                <span className="svc-code">
                  {getLabel} · {w.count(got + 1, deliverables.length)}
                </span>
                <span className="bld-foot__get">{deliverables[got]}</span>
                {next(w.next[4])}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <section ref={track} className="bld-track" data-flow={flow || undefined} style={{ "--run": RUN } as CSSProperties} aria-label={howLabel}>
      <div ref={pin} className="bld-pin">
        {(flow ? [0, 1, cycle, given] : [scrolled]).map(box)}
      </div>

      {/* Everything the box says a stop at a time, all at once, for a reader that does not see it. */}
      <div className="svc-sr">
        <h2>{howLabel}</h2>
        <ol>
          {steps.map((item) => (
            <li key={item.label}>
              {item.label}: {item.detail}
            </li>
          ))}
        </ol>
        <h2>{getLabel}</h2>
        <ul>
          {deliverables.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
