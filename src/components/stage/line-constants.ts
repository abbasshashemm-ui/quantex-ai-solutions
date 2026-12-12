/** The automation line's counts, apart from the scene so pages can use them without loading three.js. */
export const GATES = 6;
/** The pipes: the hand-made routes between tools, which become the line's rails. */
export const PIPES = 7;
/** Seconds between two orders leaving the line. */
export const PULSE = 2.4;

/**
 * Where the page is, for the camera: each part of the page holds the scene at
 * one of these, and the scroll between two parts moves the camera between them.
 * The six stations are 3 to 8, one gate each.
 */
export const BEAT = {
  tangle: 0,
  line: 1,
  words: 2,
  stations: 3,
  phases: 9,
  order: 10,
  output: 11,
} as const;
