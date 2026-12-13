"use client";

import { type CSSProperties, type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { StageView } from "@/components/stage/StageView";
import { type RunState, type RunView, SPEED } from "@/components/stage/run-view";
import type { View } from "@/components/stage/stage";
import type { PageLocale } from "@/lib/services/copy";
import { BATCH, KEPT, SAMPLE_TIMES, STOPS, WORDS } from "./run-copy";

/** Where an order waits before the first stop and where it goes after the last, in stops. */
const ENTRY = -0.42;
const EXIT = STOPS - 1 + 0.42;
/** How far apart orders stand when they wait at a stop, in stops. */
const QUEUE = 0.17;
/** Milliseconds: an order's pause at a stop that runs itself, the gap between two orders set off together, and between two sent on together. */
const DWELL = 200;
const GAP = 620;
const STAGGER = 240;
/** How many lines of the record are kept on the page. */
const LINES = 7;

/** An order on the line: where it is, in stops; the stop it is at or on its way to; whether it waits there for a person. */
type Order = { id: number; at: number; stop: number; waiting: boolean; since: number };
type Line = { key: number; time: string; order: number; text: string; held: boolean };
type Stats = { started: boolean; finished: number; hand: number };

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

/** A press of a button: it says when it was made, on the clock performance.now() reads. */
type Press = MouseEvent<HTMLButtonElement>;

/** The button that takes the line on. */
function Next({ label, arrow, onClick }: { label: string; arrow: string; onClick: (press: Press) => void }) {
  return (
    <button type="button" className="run-next" data-interactive onClick={onClick}>
      {label} <span aria-hidden>{arrow}</span>
    </button>
  );
}

/**
 * The automation page does one order by hand and then automates it, with the
 * visitor, through the four steps the service works in. Map: the visitor
 * moves an order through its six stops themselves and the page times them.
 * Rank: their own steps, slowest first, and they choose which run themselves.
 * Pilot: one order tries it. Grow: ten more run, and stop only where a person
 * is still needed. Every figure the page shows is counted or timed here.
 *
 * The line is the page's scene (see run-view.ts): the part of the route that
 * has been walked is a rail, a stop that runs itself is a gate, an order is a
 * chrome ticket. The page works the same where the scene cannot run.
 */
export function RunLine({ locale, rtl, steps, deliverables, howLabel, getLabel }: Props) {
  const w = WORDS[locale];
  const arrow = rtl ? "←" : "→";
  const root = useRef<HTMLElement>(null);

  const [phase, setPhase] = useState(0);
  const [reached, setReached] = useState(0);
  // Map: the stop the first order is at (-1 until it is picked up), and how long the visitor took over each.
  const [at, setAt] = useState(-1);
  const [times, setTimes] = useState<(number | null)[]>(() => Array<number | null>(STOPS).fill(null));
  const [sampled, setSampled] = useState(false);
  const since = useRef(0);
  // Rank: which steps run themselves.
  const [auto, setAuto] = useState(() => Array.from({ length: STOPS }, (_, i) => i !== KEPT));
  // Pilot and Grow: the orders on the line, the record, and what has been counted.
  const [orders, setOrders] = useState<Order[]>([]);
  const [log, setLog] = useState<Line[]>([]);
  const [stats, setStats] = useState<Stats>({ started: false, finished: 0, hand: 0 });
  // Which of the things the visitor gets is being shown, once the ten orders are through.
  const [got, setGot] = useState(0);

  // Where the stops are along the scene's box, in pixels, measured from the page.
  const [stops, setStops] = useState<number[]>([]);
  useEffect(() => {
    const el = root.current;
    const box = el?.querySelector<HTMLElement>(".run-line__stage");
    if (!el || !box) return;
    const page = el.closest<HTMLElement>("article");
    const header = document.querySelector<HTMLElement>(".site-header");
    const measure = () => {
      page?.style.setProperty("--head", `${Math.round(header?.getBoundingClientRect().bottom ?? 72)}px`);
      const frame = box.getBoundingClientRect();
      const next = [...el.querySelectorAll<HTMLElement>(".run-stop__post")].map((post) => {
        const rect = post.getBoundingClientRect();
        return Math.round(rect.left + rect.width / 2 - frame.left);
      });
      setStops((now) => (now.length === next.length && now.every((value, i) => value === next[i]) ? now : next));
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    if (header) sizes.observe(header);
    return () => sizes.disconnect();
  }, []);

  // The run: its orders as they are now, its timers, and the choices it runs on.
  const run = useRef<{ orders: Order[]; timers: Set<number>; auto: boolean[]; lines: number }>({ orders: [], timers: new Set(), auto: [], lines: 0 });
  useEffect(() => {
    const { timers } = run.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const later = (ms: number, then: () => void) => {
    const { timers } = run.current;
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      then();
    }, ms);
    timers.add(timer);
  };
  const show = () => setOrders(run.current.orders.map((order) => ({ ...order })));
  const note = (order: Order, text: string, held = false) => {
    const line = { key: run.current.lines++, time: new Date().toLocaleTimeString("en-GB"), order: order.id, text, held };
    setLog((lines) => [...lines, line].slice(-LINES));
  };
  /** Sends an order on to a stop, or off the end of the line. */
  const send = (order: Order, to: number) => {
    const state = run.current;
    const from = order.at;
    if (to >= STOPS) {
      order.stop = STOPS;
      order.at = EXIT;
      show();
      later((Math.abs(EXIT - from) / SPEED) * 1000, () => {
        state.orders = state.orders.filter((one) => one !== order);
        show();
        setStats((now) => ({ ...now, finished: now.finished + 1 }));
      });
      return;
    }
    // At a stop a person works, an order stands behind those already there.
    const ahead = state.auto[to] ? 0 : state.orders.filter((one) => one !== order && one.stop === to).length;
    order.stop = to;
    order.at = to - ahead * QUEUE;
    show();
    later((Math.abs(order.at - from) / SPEED) * 1000 + 30, () => {
      if (state.auto[to]) {
        note(order, w.did[to]);
        later(DWELL, () => send(order, to + 1));
      } else {
        order.waiting = true;
        order.since = performance.now();
        note(order, w.waiting, true);
        show();
      }
    });
  };
  /** Stops the page with the line's top under the header: a step puts its button where the one before had none. */
  const frame = () => {
    const el = root.current;
    if (!el) return;
    const head = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
    const off = el.getBoundingClientRect().top - head;
    if (Math.abs(off) < 8) return;
    window.scrollBy({ top: off, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  /** Clears the line for a step that runs orders, and puts its first order at the start. */
  const begin = (next: number) => {
    const state = run.current;
    state.timers.forEach((timer) => window.clearTimeout(timer));
    state.timers.clear();
    state.auto = auto;
    state.orders = next === 2 ? [{ id: 2, at: ENTRY, stop: -1, waiting: false, since: 0 }] : [];
    setLog([]);
    setStats({ started: false, finished: 0, hand: 0 });
    setGot(0);
    show();
    setPhase(next);
    setReached((now) => Math.max(now, next));
    frame();
  };
  const runPilot = () => {
    const order = run.current.orders[0];
    if (!order) return;
    setStats((now) => ({ ...now, started: true }));
    send(order, 0);
  };
  const runBatch = () => {
    begin(3);
    setStats((now) => ({ ...now, started: true }));
    for (let i = 0; i < BATCH; i++) {
      later(i * GAP, () => {
        const order = { id: 3 + i, at: ENTRY, stop: -1, waiting: false, since: 0 };
        run.current.orders.push(order);
        show();
        later(60, () => send(order, 0));
      });
    }
  };

  // The stop where orders wait for the visitor: the first one along the line that has any.
  const held = orders.filter((order) => order.waiting);
  const heldAt = held.length ? Math.min(...held.map((order) => order.stop)) : -1;
  const waiting = held.filter((order) => order.stop === heldAt);
  /** The visitor does the step for every order waiting at that stop, and they go on. */
  const release = (press: Press) => {
    const state = run.current;
    const there = state.orders.filter((order) => order.waiting && order.stop === heldAt).sort((a, b) => b.at - a.at);
    if (!there.length) return;
    const now = press.timeStamp;
    // The visitor's own time: from when the first of them began to wait.
    const spent = Math.max(...there.map((order) => now - order.since)) / 1000;
    setStats((before) => ({ ...before, hand: before.hand + spent }));
    there.forEach((order, i) => {
      order.waiting = false;
      // It keeps its place until it leaves, so those that arrive meanwhile stand behind it.
      note(order, w.did[heldAt]);
      later(i * STAGGER, () => send(order, heldAt + 1));
    });
    show();
  };

  // Map.
  const pick = (press: Press) => {
    since.current = press.timeStamp;
    setAt(0);
  };
  const doStep = (press: Press) => {
    const now = press.timeStamp;
    const took = Math.round((now - since.current) / 100) / 10;
    since.current = now;
    setTimes(times.map((time, i) => (i === at ? took : time)));
    if (at < STOPS - 1) setAt(at + 1);
    else toRank();
  };
  const toRank = () => {
    setAt(STOPS - 1);
    setPhase(1);
    setReached((now) => Math.max(now, 1));
    frame();
  };
  const skip = () => {
    setTimes(times.map((time, i) => time ?? SAMPLE_TIMES[i]));
    setSampled(true);
    toRank();
  };
  const restart = () => {
    const state = run.current;
    state.timers.forEach((timer) => window.clearTimeout(timer));
    state.timers.clear();
    state.orders = [];
    setOrders([]);
    setTimes(Array<number | null>(STOPS).fill(null));
    setSampled(false);
    setAt(-1);
    setGot(0);
    setPhase(0);
  };

  const mapped = times.every((time) => time !== null);
  const total = times.reduce<number>((sum, time) => sum + (time ?? 0), 0);
  const manual = auto.filter((on) => !on).length;
  const allow = (index: number) => index === 0 || (mapped && (index === 1 || reached >= index));
  const go = (index: number) => {
    if (index === 0) restart();
    else if (index === 1) toRank();
    else if (index === 2) begin(2);
    else runBatch();
  };
  const fixed = (seconds: number) => seconds.toFixed(1);
  const complete = phase === 3 && stats.finished >= BATCH;
  /** The thing the visitor gets that is marked on the page: none until the ten orders are through. */
  const lit = complete ? got : -1;

  // What the scene is asked to draw.
  const shown: RunState = {
    stops,
    rail: phase === 0 ? at : STOPS - 1,
    gates: phase === 0 ? [] : auto,
    orders: phase === 0 ? [{ id: 1, at: at < 0 ? ENTRY : at }] : phase === 1 ? [] : orders.map(({ id, at: where }) => ({ id, at: where })),
  };
  const view = useRef<RunView | null>(null);
  const asked = useRef(shown);
  useEffect(() => {
    asked.current = shown;
    view.current?.set(shown);
  });
  const factory = useCallback(() => import("@/components/stage/run-view").then((m) => m.runView()), []);
  const onView = useCallback((next: View | null) => {
    view.current = next as RunView | null;
    view.current?.set(asked.current);
  }, []);

  /** Where a place on the line is along the scene's box, for the flat drawing of it. */
  const along = (where: number) => {
    if (stops.length < 2) return 0;
    const i = Math.max(0, Math.min(stops.length - 2, Math.floor(where)));
    return stops[i] + (stops[i + 1] - stops[i]) * (where - i);
  };
  const put = (where: number): CSSProperties => ({ left: along(where) });
  const reach = along(Math.max(0, shown.rail));
  const railAt: CSSProperties = { left: Math.min(along(0), reach), width: Math.abs(reach - along(0)) };

  /** What is said under a stop's name. */
  const noteFor = (i: number) => {
    if (phase === 0) return times[i] === null ? "" : w.seconds(fixed(times[i] ?? 0));
    if (phase >= 2 && i === heldAt) return w.waiting;
    return auto[i] ? w.runsItself : w.byHand;
  };
  const stopLit = (i: number) => (lit === 1 && auto[i]) || (lit === 2 && !auto[i]) || undefined;

  /** Goes on through the things the visitor gets, and from the last of them to what follows the line. */
  const onward = () => {
    if (got < deliverables.length - 1) setGot(got + 1);
    else {
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      root.current?.nextElementSibling?.scrollIntoView({ behavior, block: "start" });
    }
  };

  const ranked = times.map((time, i) => ({ i, time: time ?? 0 })).sort((a, b) => b.time - a.time);

  return (
    <section ref={root} className="run" data-phase={phase} aria-label={howLabel}>
      <ol className="run-tabs svc-code">
        {steps.map((item, i) => (
          <li key={item.label}>
            <button
              type="button"
              data-interactive
              data-lit={(lit === 4 && i === 2) || undefined}
              aria-current={i === phase ? "step" : undefined}
              disabled={!allow(i)}
              onClick={() => go(i)}
            >
              <span>{String(i + 1).padStart(2, "0")}</span> <span className="run-tabs__name">{item.label}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="run-line">
        <StageView
          className="run-line__stage"
          load={factory}
          onView={onView}
          poster={
            <span className="run-flat">
              {shown.rail > 0 ? <b style={railAt} /> : null}
              {shown.gates.map((on, i) => (on ? <i key={i} style={put(i)} /> : null))}
              {shown.orders.map((order) => (
                <u key={order.id} style={put(order.at)} />
              ))}
            </span>
          }
        />
        <ol className="run-stops">
          {w.stops.map((name, i) => (
            <li
              key={name}
              className="run-stop"
              data-now={(phase === 0 ? i === at : i === heldAt) || undefined}
              data-gate={(phase > 0 && auto[i]) || undefined}
              data-lit={stopLit(i)}
            >
              <span className="run-stop__post" aria-hidden />
              <span className="svc-code run-stop__name">{name}</span>
              <span className="svc-code run-stop__note">{noteFor(i)}</span>
            </li>
          ))}
        </ol>
      </div>

      <p className="run-say">{steps[phase]?.detail}</p>

      <div className="run-panes">
        {phase === 0 ? (
          <div className="run-pane">
            <p className="svc-code">{at < 0 ? w.sample : `${w.stepOf(at + 1, STOPS)} · ${w.byHand} · ${w.sample}`}</p>
            <p className="run-act">{at < 0 ? w.arrived : w.tasks[at]}</p>
            {at < 0 ? <Next label={w.pick} arrow={arrow} onClick={pick} /> : <Next label={w.done} arrow={arrow} onClick={doStep} />}
          </div>
        ) : phase === 1 ? (
          <div className="run-pane">
            <p className="svc-code">{w.slowest}</p>
            <ul className="run-rank">
              {ranked.map(({ i, time }) => (
                <li key={i}>
                  <span>{w.steps[i]}</span>
                  <span className="run-rank__time" dir="ltr">
                    {w.seconds(fixed(time))}
                  </span>
                  <span className="run-rank__choice" role="group" aria-label={w.steps[i]}>
                    {[true, false].map((on) => (
                      <button
                        key={String(on)}
                        type="button"
                        data-interactive
                        aria-pressed={auto[i] === on}
                        onClick={() => setAuto(auto.map((value, index) => (index === i ? on : value)))}
                      >
                        {on ? w.automate : w.keep}
                      </button>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="run-pane">
            <p className="svc-code">
              <span data-lit={lit === 5 || undefined}>{w.record}</span>
            </p>
            <ol className="run-log" dir="ltr">
              {log.length ? (
                log.map((line) => (
                  <li key={line.key} data-held={line.held || undefined} dir={rtl ? "rtl" : "ltr"}>
                    <span dir="ltr">{line.time}</span> <span>{w.order(line.order)}</span> <span>{line.text}</span>
                  </li>
                ))
              ) : (
                <li dir={rtl ? "rtl" : "ltr"}>{w.nothingYet}</li>
              )}
            </ol>
            {waiting.length ? (
              <>
                <p className="svc-code run-pane__held">{w.waitingFor(w.stops[heldAt], waiting.length)}</p>
                <Next label={w.release(waiting.length)} arrow={arrow} onClick={release} />
              </>
            ) : phase === 2 && !stats.started ? (
              <Next label={w.run(2)} arrow={arrow} onClick={runPilot} />
            ) : phase === 2 && stats.finished > 0 ? (
              <Next label={w.runTen} arrow={arrow} onClick={runBatch} />
            ) : null}
          </div>
        )}

        <div className="run-pane">
          {phase === 0 ? (
            <>
              <p className="svc-code">{w.yourTime}</p>
              <p className="run-figure" dir="ltr">
                {fixed(total)} <small>s</small>
              </p>
              <p className="run-figure__note">{w.stepsDone(times.filter((time) => time !== null).length, STOPS)}</p>
            </>
          ) : phase === 1 ? (
            <>
              <p className="svc-code">{sampled ? w.tookSample : w.took}</p>
              <p className="run-figure" dir="ltr">
                {fixed(total)} <small>s</small>
              </p>
              {auto[KEPT] ? null : <p className="run-figure__note">{w.kept}</p>}
            </>
          ) : (
            <>
              <p className="svc-code">{phase === 2 ? w.order(2) : w.tenOrders(stats.finished, BATCH)}</p>
              <p className="run-figure">
                <span dir="ltr">{manual}</span>{" "}
                <small>
                  {w.handSteps(manual)}, {w.was(STOPS)}
                </small>
              </p>
              <dl className="run-rows">
                <div data-lit={lit === 0 || undefined}>
                  <dt className="svc-code">{w.before}</dt>
                  <dd>
                    {w.anOrder(fixed(total))}
                    {sampled ? ` · ${w.sampleTimes}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="svc-code">{w.now}</dt>
                  <dd>{stats.finished ? w.anOrder(fixed(stats.hand / stats.finished)) : w.notYet}</dd>
                </div>
                <div data-lit={lit === 3 || undefined}>
                  <dt className="svc-code">{w.held}</dt>
                  <dd>{waiting.length ? w.waitingFor(w.stops[heldAt], waiting.length) : manual ? w.nothingWaits : w.noneByHand}</dd>
                </div>
              </dl>
            </>
          )}
        </div>
      </div>

      <div className="run-foot">
        {phase === 0 ? (
          <>
            <span className="svc-code">{at < 0 ? w.clock : `${w.clock} ${w.stopsLeft(STOPS - at)}.`}</span>
            <button type="button" className="svc-code run-skip" data-interactive onClick={skip}>
              {w.skip}
            </button>
          </>
        ) : phase === 1 ? (
          <>
            <span className="svc-code">{w.auto(STOPS - manual, STOPS)}</span>
            <Next label={w.pilot} arrow={arrow} onClick={() => begin(2)} />
          </>
        ) : complete ? (
          <>
            <span className="svc-code">
              {getLabel} · {w.count(got + 1, deliverables.length)}
            </span>
            <span className="run-foot__get">{deliverables[got]}</span>
            <Next label={w.next} arrow={arrow} onClick={onward} />
          </>
        ) : (
          <span className="svc-code">{phase === 2 ? w.pilotHint : w.growHint}</span>
        )}
      </div>

      {/* Everything the line shows a step at a time, all at once, for a reader that does not see it. */}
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
