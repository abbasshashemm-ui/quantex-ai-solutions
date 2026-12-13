/**
 * The System Design page's bridge, as numbers: its joints, the members between
 * them, and how it sags under what it carries. The scene builds the bridge from
 * these and the page draws its flat stand-in from them.
 *
 * The bridge is a truss of two lanes. The first lane is there from the start,
 * with some of its braces missing and some of its members weak; the second is
 * built beside it later, bay by bay from the first bank.
 */

/** Bays along the span, each one unit long, and so the span's length. */
export const BAYS = 8;
export const SPAN = BAYS;
/** The truss's height, and half the width of a lane: its two sides stand this far either side of its middle. */
export const RISE = 1.15;
export const HALF = 0.62;

export type Role = "chord" | "post" | "brace" | "tie";

export type Joint = {
  x: number;
  y: number;
  z: number;
  /** 1 for the joints only the second lane has. */
  lane: 0 | 1;
  /** How far along from the first bank it stands, in bays. */
  bay: number;
};

export type Member = {
  /** The joints it runs between. */
  a: number;
  b: number;
  role: Role;
  lane: 0 | 1;
  bay: number;
  /** Missing to begin with: the order it is fitted in. */
  gap?: number;
  /** Weak to begin with: the order it is replaced in. */
  weak?: number;
};

/** The truss's sides, front to back: the first lane lies between the first two, the second between the last two. */
const SIDES = [HALF, -HALF, -3 * HALF];

const joint = (side: number, i: number, top: boolean) => (side * (BAYS + 1) + i) * 2 + (top ? 1 : 0);

export const JOINTS: Joint[] = SIDES.flatMap((z, side) =>
  Array.from({ length: BAYS + 1 }, (_, i) => [false, true].map((top) => ({ x: i - SPAN / 2, y: top ? RISE : 0, z, lane: side === 2 ? 1 : 0, bay: i }) as Joint)).flat(),
);

/** The braces the first lane lacks, and its weak members, each as side:bay (and for a chord, bottom or top). */
const GAPS = ["0:1", "1:2", "0:5", "1:6"];
const WEAK: Record<Role, string[]> = {
  chord: ["0:4:bottom", "1:3:top"],
  post: ["0:6"],
  brace: ["0:2", "1:4"],
  tie: [],
};

function build(): Member[] {
  const members: Member[] = [];
  let weak = 0;
  const add = (a: number, b: number, role: Role, lane: 0 | 1, bay: number, key?: string) => {
    const member: Member = { a, b, role, lane, bay };
    if (key && role === "brace" && GAPS.includes(key)) member.gap = GAPS.indexOf(key);
    if (key && WEAK[role].includes(key)) member.weak = weak++;
    members.push(member);
  };
  SIDES.forEach((_, side) => {
    const lane = side === 2 ? 1 : 0;
    for (let i = 0; i < BAYS; i++) {
      add(joint(side, i, false), joint(side, i + 1, false), "chord", lane, i, `${side}:${i}:bottom`);
      add(joint(side, i, true), joint(side, i + 1, true), "chord", lane, i, `${side}:${i}:top`);
      // Each brace slopes down towards the middle of the span.
      const inward = i < BAYS / 2;
      add(joint(side, inward ? i : i + 1, true), joint(side, inward ? i + 1 : i, false), "brace", lane, i, `${side}:${i}`);
    }
    for (let i = 0; i <= BAYS; i++) add(joint(side, i, false), joint(side, i, true), "post", lane, i, `${side}:${i}`);
  });
  // What ties a lane's two sides together: a beam under the deck and a strut overhead at every joint, and a diagonal overhead in every bay.
  for (const lane of [0, 1] as const) {
    for (let i = 0; i <= BAYS; i++) {
      add(joint(lane, i, false), joint(lane + 1, i, false), "tie", lane, i);
      add(joint(lane, i, true), joint(lane + 1, i, true), "tie", lane, i);
    }
    for (let i = 0; i < BAYS; i++) add(joint(lane, i + (i % 2), true), joint(lane + 1, i + 1 - (i % 2), true), "tie", lane, i);
  }
  return members;
}

export const MEMBERS = build();
export const GAP_COUNT = GAPS.length;
export const WEAK_COUNT = MEMBERS.filter((m) => m.weak !== undefined).length;

/** The joint the page's mark hangs from: the middle of the front side's bottom chord, where the span sags most. */
export const LOWEST = joint(0, BAYS / 2, false);

/** How much a point along the span gives under weight: nothing at the banks, most in the middle. */
export function give(x: number): number {
  const along = (x + SPAN / 2) / SPAN;
  return along <= 0 || along >= 1 ? 0 : Math.sin(along * Math.PI);
}

/** The bridge's own weight, in the units its loads are weighed in, and how far it sags per unit before anything is done to it. */
export const SELF = 0.5;
export const FLEX = 0.42;

const ramp = (v: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * What has been done to the bridge by a station of the page. Stations 0 to 2
 * are the opening, the summary and what you get; 3 is the review, 4 the test,
 * 5 to 7 the plan's three phases (stabilise, improve, scale), 8 the agreement.
 */
export function condition(station: number) {
  /** The missing braces fitted, the weak members replaced, the second lane built: each 0 to 1. */
  const braced = ramp(station, 5, 5.9);
  const mended = ramp(station, 6, 6.9);
  const grown = ramp(station, 7, 7.9);
  return {
    braced,
    mended,
    grown,
    /** How far it sags per unit of weight. */
    flex: FLEX * (1 - 0.52 * braced - 0.36 * mended - 0.04 * grown),
    /** The review: its faults are pointed out. */
    reviewed: ramp(station, 2.6, 3) * (1 - ramp(station, 3.75, 4.1)),
    /** The test: a weight is lowered onto it, and lifted off again. */
    tested: ramp(station, 3.5, 3.95) * (1 - ramp(station, 4.55, 5)),
    /** The loads crossing at once, on the first lane and on the second. */
    loads: [grown > 0.97 ? 5 : 3, grown > 0.97 ? 5 : 0] as [number, number],
  };
}
