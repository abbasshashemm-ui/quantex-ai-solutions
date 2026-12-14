/**
 * The custom software page's assembly as its drawing gives it: an application
 * machined in six parts, one behind the other on one axis, the screen first.
 * The scene builds the parts to these sizes, and the page draws the same
 * thing flat where the scene cannot run.
 */

/** A part's face, across and up. Every part has the same. */
export const WIDE = 1.76;
export const HIGH = 0.94;

/** How much of the axis each part takes up: the screen, the keys, the connections, the device frames, the switch, the spare places. */
export const PARTS: { length: number }[] = [{ length: 0.085 }, { length: 0.09 }, { length: 0.09 }, { length: 0.04 }, { length: 0.09 }, { length: 0.11 }];

/** The assembly closed up, front to back. */
export const LENGTH = PARTS.reduce((sum, part) => sum + part.length, 0);
/** How far apart the parts stand when the assembly is fully taken apart. */
export const GAP = 0.9;
/** How many parts are already built on the opening screen: the rest are still lines. */
export const BUILT = 3;

/** How far the keys rise out of their part when the assembly is apart, and how far the plugs and the spare module draw out of its side. */
export const RISE = 0.4;
export const DRAW = 0.2;

/**
 * What stands on the screen, as raised shapes: [x, y, width, height] about the screen's middle,
 * x towards the side the page reads to. A shape as high as it is wide and under 0.08 is a dot.
 */
export const SCREEN: [x: number, y: number, w: number, h: number][] = [
  // The menu down the side, the title and who is signed in.
  [-0.7, 0, 0.16, 0.68],
  [-0.28, 0.31, 0.56, 0.065],
  [0.74, 0.31, 0.066, 0.066],
  // Three figures.
  [-0.36, 0.13, 0.4, 0.2],
  [0.11, 0.13, 0.4, 0.2],
  [0.58, 0.13, 0.4, 0.2],
  // A list, and a chart beside it.
  [-0.2, -0.08, 0.72, 0.06],
  [-0.2, -0.18, 0.72, 0.06],
  [-0.2, -0.28, 0.72, 0.06],
  [0.33, -0.245, 0.08, 0.13],
  [0.45, -0.2, 0.08, 0.22],
  [0.57, -0.23, 0.08, 0.16],
  [0.69, -0.17, 0.08, 0.28],
];
