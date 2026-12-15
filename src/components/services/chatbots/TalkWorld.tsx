"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import { CARD_X, COUNTER, HANG_X, SOCKET_NAMES, SOCKETS, type Socket } from "@/components/stage/board-layout";
import type { BoardLayout, BoardMarks, BoardView } from "@/components/stage/board-view";
import { talkAsked, talkBusy } from "./talk-state";

/** From this width the board stands beside the conversation; under it the board is held in a band across the top. */
const WIDE = "(min-width: 1100px)";
/** How far down the screen the page is read: a question is asked as it crosses this line. */
const LINE = 0.58;
/** The socket that answers each of the page's questions, from none on the opening screen. */
const ANSWERS: (Socket | null)[] = [null, "products", "products", "policies", "prices", "person"];
/** Where a question of the visitor's own goes if the page has not asked one yet. */
const OWN: Socket = "products";

export type BoardLabels = Record<Socket | "card" | "record", string>;
type Mark = keyof BoardMarks["at"];

/**
 * The assistants page's switchboard, held on screen for the whole page, and
 * the labels on its face. Nothing on it moves until the page does. Each of
 * the page's questions, as it reaches the line the page is read at, sends the
 * cord's free plug to the socket that answers it and adds one to the counter.
 * The card lifts out while the page is on the line about updating what the
 * assistant knows. A question of the visitor's own is counted too, and the
 * socket the cord is in burns brighter while the real assistant answers.
 *
 * The site's stage draws over the page, so labels on the board's face are in
 * a layer of their own above the stage.
 */
export function TalkWorld({ rtl, labels }: { rtl: boolean; labels: BoardLabels }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<BoardView | null>(null);
  const names = useRef<Partial<Record<Mark, HTMLLIElement | null>>>({});
  const layer = useRef<HTMLOListElement>(null);
  const [live, setLive] = useState(false);
  // What the page last asked for, for a scene that arrives after it.
  const asked = useRef({ layout: "band" as BoardLayout, socket: null as Socket | null, card: false, busy: false, reached: 0, seated: null as Socket | null });

  /** The counter's figure: the page's questions so far, and the visitor's own. */
  const tally = useCallback(() => {
    const figure = names.current.counter;
    if (figure) figure.textContent = String(asked.current.reached + talkAsked.get()).padStart(3, "0");
  }, []);
  const place = useCallback((marks: BoardMarks) => {
    layer.current?.style.setProperty("--unit", `${marks.unit.toFixed(2)}px`);
    for (const name of Object.keys(marks.at) as Mark[]) {
      const el = names.current[name];
      if (el) el.style.transform = `translate3d(${marks.at[name].x.toFixed(1)}px, ${marks.at[name].y.toFixed(1)}px, 0)`;
    }
  }, []);
  const seat = useCallback(
    (socket: Socket | null) => {
      const before = asked.current.seated;
      if (before) names.current[before]?.removeAttribute("data-on");
      asked.current.seated = socket;
      if (!socket) return;
      names.current[socket]?.setAttribute("data-on", "");
      tally();
    },
    [tally],
  );

  const load = useCallback(() => import("@/components/stage/board-view").then((m) => m.boardView({ rtl })), [rtl]);
  const onView = useCallback(
    (next: View | null) => {
      const board = next as BoardView | null;
      view.current = board;
      setLive(!!board);
      if (!board) return;
      const now = asked.current;
      board.setLayout(now.layout);
      board.onSeat(seat);
      // Where the page already is when the board arrives, it simply is: nothing moves on load.
      board.plug(now.socket, true);
      board.setCard(now.card, true);
      board.setBusy(now.busy);
    },
    [seat],
  );
  // The labels are on the page once the board is: from then they follow it.
  useEffect(() => {
    if (!live) return;
    const board = view.current;
    board?.onMarks(place);
    const { seated } = asked.current;
    if (seated) names.current[seated]?.setAttribute("data-on", "");
    tally();
    return () => board?.onMarks(null);
  }, [live, place, tally]);

  // How the page is laid out round the board, and where the header ends.
  useEffect(() => {
    const page = root.current?.closest<HTMLElement>("article");
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!page) return;
    const wide = window.matchMedia(WIDE);
    const measure = () => {
      page.style.setProperty("--head", `${Math.round(header?.getBoundingClientRect().bottom ?? 72)}px`);
      asked.current.layout = wide.matches ? "side" : "band";
      view.current?.setLayout(asked.current.layout);
    };
    measure();
    const sizes = header ? new ResizeObserver(measure) : null;
    if (header) sizes?.observe(header);
    wide.addEventListener("change", measure);
    return () => {
      sizes?.disconnect();
      wide.removeEventListener("change", measure);
    };
  }, []);

  // Where the page is: which question was asked last, and whether it is on the line about updating.
  useEffect(() => {
    const page = root.current?.closest<HTMLElement>("article");
    if (!page) return;
    const questions = [...page.querySelectorAll<HTMLElement>("[data-talk-ask]")];
    const update = page.querySelector<HTMLElement>("[data-talk-update]");
    const after = update ? questions.find((el) => update.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) : undefined;
    let raf = 0;
    let turn = 0;
    const send = () => {
      const now = asked.current;
      now.socket = ANSWERS[turn] ?? (now.busy ? OWN : null);
      const board = view.current;
      board?.plug(now.socket);
      board?.setCard(now.card);
      board?.setBusy(now.busy);
      // With the cord already in the socket there is no plug to wait for.
      if (now.socket && now.socket === now.seated) tally();
    };
    const measure = () => {
      raf = 0;
      const screen = window.innerHeight;
      const line = screen * LINE;
      turn = questions.filter((el) => el.getBoundingClientRect().top < line).length;
      const now = asked.current;
      now.reached = Math.max(now.reached, turn);
      // The card is out from the line about updating until the next question is on its way up.
      now.card = !!update && update.getBoundingClientRect().top < line && (!after || after.getBoundingClientRect().top > line + screen * 0.2);
      send();
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    const sizes = new ResizeObserver(queue);
    sizes.observe(page);
    window.addEventListener("scroll", queue, { passive: true });
    const stops = [
      talkAsked.follow(send),
      talkBusy.follow((busy) => {
        asked.current.busy = busy;
        send();
      }),
    ];
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      window.removeEventListener("scroll", queue);
      stops.forEach((stop) => stop());
    };
  }, [tally]);

  const label = (name: Mark, text?: string, className?: string) => (
    <li
      key={name}
      className={className}
      ref={(node) => {
        names.current[name] = node;
      }}
    >
      {text}
    </li>
  );

  return (
    <div ref={root} className="talk-world" aria-hidden>
      <span className="talk-world__curtain" />
      <StageView className="talk-world__stage" load={load} onView={onView} poster={<BoardPoster rtl={rtl} labels={labels} />} />
      {live
        ? createPortal(
            <ol ref={layer} className={`talk-labels${rtl ? " talk-labels--rtl" : ""}`} dir={rtl ? "rtl" : "ltr"} aria-hidden>
              {SOCKET_NAMES.map((name) => label(name, labels[name]))}
              {label("card", labels.card)}
              {label("record", labels.record)}
              {label("counter", undefined, "talk-labels__figure")}
            </ol>,
            document.body,
          )
        : null}
    </div>
  );
}

/** The board drawn flat, with nothing asked yet: shown until the scene runs, and where it cannot. */
function BoardPoster({ rtl, labels }: { rtl: boolean; labels: BoardLabels }) {
  const way = rtl ? -1 : 1;
  // A hundred to one unit of the board's face, and down the page as y grows.
  const at = ([x, y]: readonly [number, number]) => [x * way * 100, -y * 100] as const;
  const [webX, webY] = at(SOCKETS.web);
  const [hangX] = at([HANG_X, 0]);
  const [cardX] = at([CARD_X, 0]);
  const [countX, countY] = at(COUNTER);
  return (
    <svg viewBox="-152 -84 304 156" className="talk-world__poster" fill="none" stroke="currentColor" strokeWidth="0.6">
      <path d={`M${cardX - 30} -62v-13h60v13`} strokeOpacity="0.7" />
      <rect x="-125" y="-62" width="250" height="124" rx="9" strokeOpacity="0.9" strokeWidth="0.9" />
      <rect x="-119" y="-56" width="238" height="112" rx="5" strokeOpacity="0.35" />
      {[-63, 0, 63].map((x) => (
        <line key={x} x1={x} y1="-48" x2={x} y2="48" strokeOpacity="0.3" />
      ))}
      {SOCKET_NAMES.map((name) => {
        const [x, y] = at(SOCKETS[name]);
        const r = name === "person" ? 12.5 : 9;
        return (
          <g key={name}>
            <circle cx={x} cy={y} r={r} strokeOpacity="0.8" />
            {name === "closed" ? (
              <line x1={x - 5} y1={y + 3.5 * way} x2={x + 5} y2={y - 3.5 * way} strokeWidth="1.6" strokeOpacity="0.8" />
            ) : (
              <circle cx={x} cy={y} r={r * 0.52} strokeOpacity={name === "web" ? 0 : 0.4} />
            )}
            {name === "person" ? <circle cx={x} cy={y} r="17.5" strokeOpacity="0.4" /> : null}
            <text x={x} y={y + (name === "person" ? 25 : 16.5)} className="talk-world__poster-name">
              {labels[name]}
            </text>
          </g>
        );
      })}
      <rect x={countX - 18} y={countY - 8} width="36" height="16" rx="3" strokeOpacity="0.8" />
      <text x={countX} y={countY + 2.6} className="talk-world__poster-name talk-world__poster-figure">
        000
      </text>
      <text x={countX} y={countY + 15} className="talk-world__poster-name">
        {labels.record}
      </text>
      <text x={cardX} y="-66" className="talk-world__poster-name">
        {labels.card}
      </text>
      {/* The cord: one plug in the website's line, the other hanging beside the board. */}
      <circle cx={webX} cy={webY} r="4.2" fill="currentColor" stroke="none" />
      <path d={`M${webX} ${webY}C${webX - 14 * way} ${webY - 40} ${hangX} ${-48} ${hangX} -3`} strokeWidth="1.3" strokeOpacity="0.75" />
      <rect x={hangX - 3.2} y="-3" width="6.4" height="17" rx="1.5" strokeOpacity="0.9" />
      <line x1={hangX} y1="14" x2={hangX} y2="22" strokeOpacity="0.9" />
    </svg>
  );
}
