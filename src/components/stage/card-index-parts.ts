/**
 * The SEO page's card index, as numbers: a wheel of cards on one axle, with
 * one gap at the top where a card stands open to be read. Shared by the scene
 * and by what the page draws without it.
 */

/** Cards round the wheel. */
export const COUNT = 60;
/** The opening at the top, in degrees: the card behind it is the one being read. */
export const OPENING = 60;
/** From one card to the next round the wheel, in degrees. */
export const STEP = (360 - OPENING) / COUNT;
/** How many cards are ahead of the page's own card when the page opens. */
export const AHEAD = 46;

/** The axle's drum, and a card from the drum to its top edge. */
export const DRUM = 0.4;
export const CARD = { width: 2, height: 1.25, tab: 0.13 };
/** The page's own card stands this much taller than the rest. */
export const TALLER = 0.09;

const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * Where a card stands, in degrees from upright towards the reader, when it is
 * `behind` cards behind the open one (0: it is the open one). A card that has
 * been read falls across the opening onto the front of the wheel and goes
 * down, under and up the back again.
 */
export function angleOf(behind: number): number {
  const u = ((behind % COUNT) + COUNT) % COUNT;
  if (u > COUNT - 1) return -OPENING / 2 + ease(COUNT - u) * (OPENING + STEP);
  return -OPENING / 2 - u * STEP;
}
