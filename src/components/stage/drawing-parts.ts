/**
 * The custom software page's assembly as its drawing gives it: six parts on
 * one axis. The scene builds the parts to these lengths, and the page draws
 * the same side view flat where the scene cannot run.
 */
export type DrawnPart = {
  /** How much of the axis the part takes up. */
  length: number;
  /** Its side view, as [from, to, radius] steps along its own length. */
  outline: [from: number, to: number, radius: number][];
};

export const PARTS: DrawnPart[] = [
  // A mounting plate with its hub; the spindle the rest slide onto starts here.
  { length: 0.5, outline: [[0, 0.19, 0.8], [0.19, 0.5, 0.5]] },
  // The body.
  { length: 1.7, outline: [[0, 1.1, 0.7], [1.1, 1.7, 0.78]] },
  // A collar with three slots.
  { length: 0.34, outline: [[0, 0.34, 0.74]] },
  // A splined coupling on a thin flange.
  { length: 0.6, outline: [[0, 0.08, 0.66], [0.08, 0.6, 0.6]] },
  // A ball bearing.
  { length: 0.36, outline: [[0, 0.36, 0.76]] },
  // The end cap.
  { length: 0.82, outline: [[0, 0.26, 0.66], [0.26, 0.66, 0.44], [0.66, 0.82, 0.26]] },
];

/** The assembly closed up, end to end. */
export const LENGTH = PARTS.reduce((sum, part) => sum + part.length, 0);
/** The widest radius of any part. */
export const RADIUS = 0.8;
/** How far apart the parts stand when the assembly is fully taken apart. */
export const GAP = 0.7;
/** The spindle's radius, and where it ends, measured from the back of the first part. */
export const SPINDLE = { radius: 0.15, end: 3.76 };
/** How many parts are already built on the opening screen: the rest are still lines. */
export const BUILT = 3;
