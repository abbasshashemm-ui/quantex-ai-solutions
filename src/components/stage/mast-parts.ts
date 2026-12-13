/**
 * The SEO page's mast and the field round it, as numbers: a transmitting
 * mast, and phones lying on the ground about it that stand up and face it
 * once its signal reaches them. Shared by the scene and by what the page
 * counts and draws without it.
 */

/** The mast's height, to the top of its rod. */
export const MAST = 3.75;
/** How far out the field of phones goes. */
export const FIELD = 4.6;
/** Phones in the field. */
export const COUNT = 48;
/** How far from where the signal ends a phone starts to stand, so that it is fully up once the signal is this far past it. */
export const RISE = 0.45;

export type Phone = {
  /** Where it lies. */
  x: number;
  z: number;
  /** How far that is from the mast. */
  far: number;
  /** Which way it lies before the signal reaches it, in radians. */
  lying: number;
};

/**
 * The phones, nearest first: spread the way a sunflower's seeds are, which
 * fills a disc evenly from the middle out.
 */
export const PHONES: Phone[] = Array.from({ length: COUNT }, (_, i) => {
  const far = 1.15 + (FIELD - 1.15) * Math.sqrt((i + 0.5) / COUNT);
  const angle = i * 2.39996323;
  // A fixed scatter, the same on the server and in the browser.
  const lying = ((i * 7919) % 360) * (Math.PI / 180);
  return { x: Math.sin(angle) * far, z: Math.cos(angle) * far, far, lying };
});

/** How far the signal carries, for a strength of 0 to 1: at 1 it is past the last phone. */
export function reachOf(signal: number): number {
  return 1 + (FIELD + 0.3 - 1) * Math.min(1, Math.max(0, signal));
}

/** How far a phone has stood up, 0 to 1, when the signal carries `reach`. */
export function standing(phone: Phone, reach: number): number {
  return Math.min(1, Math.max(0, (reach - phone.far) / RISE));
}

/** How many phones the signal has reached. */
export function reached(signal: number): number {
  const reach = reachOf(signal);
  return PHONES.reduce((sum, phone) => sum + (standing(phone, reach) >= 0.5 ? 1 : 0), 0);
}
