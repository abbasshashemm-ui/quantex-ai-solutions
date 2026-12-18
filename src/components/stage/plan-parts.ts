/**
 * The order of the drawing's check, as numbers: shared by the scene and by
 * the page beside it, so a readout fills in when its part of the drawing does.
 * No three.js here: the page reads this without loading the scene.
 */

/** How many parts the drawing is checked in. */
export const PLAN_PARTS = 5;

/** How far part g's check has got, 0 to 1, at progress p: the parts are checked one after another. */
export const planPartAt = (p: number, g: number) => Math.max(0, Math.min(1, p * PLAN_PARTS * 1.15 - g));
