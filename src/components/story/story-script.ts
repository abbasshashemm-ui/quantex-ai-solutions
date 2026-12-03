import { buildRingSpecs } from "@/components/hero/ring-math";

/**
 * The home page story as numbers: where the camera is, how far the rings have
 * risen and split, and which layer is in focus, for any scroll progress from
 * 0 to 1. Pure maths, shared by the WebGL scene and the page, so the copy and
 * the picture can never drift apart.
 */

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Height of the pyramid, in outer-ring radii. */
const HEIGHT = 1.45;
/** Extra air between layers once they separate. */
const GAP = 0.3;
export const LAYER_COUNT = 6;

export const RING_SPECS = buildRingSpecs();

/** 17 rings into 6 layers: three each, the top layer two. Base first. */
export const layerOf = (ring: number) => Math.min(LAYER_COUNT - 1, Math.floor(ring / 3));

export const ringY = (ring: number, open: number, split: number) =>
  open * HEIGHT * (1 - RING_SPECS[ring].scale) + layerOf(ring) * GAP * split;

const LAYER_RINGS = Array.from({ length: LAYER_COUNT }, (_, k) =>
  RING_SPECS.map((_, i) => i).filter((i) => layerOf(i) === k),
);

export const layerY = (k: number, open: number, split: number) =>
  LAYER_RINGS[k].reduce((sum, i) => sum + ringY(i, open, split), 0) / LAYER_RINGS[k].length;

/** Average size of a layer's rings, used to frame and label it. */
export const layerRadius = (k: number) =>
  LAYER_RINGS[k].reduce((sum, i) => sum + RING_SPECS[i].scale, 0) / LAYER_RINGS[k].length;

/** Scroll windows of each chapter: [start, end]. */
export const SERVICES_START = 0.35;
const SERVICE_SPAN = 0.52 / LAYER_COUNT;
export const CHAPTERS = {
  intro: [0, 0.1],
  turn: [0.13, 0.27],
  stack: [0.29, SERVICES_START],
  layers: Array.from({ length: LAYER_COUNT }, (_, k) => [
    SERVICES_START + k * SERVICE_SPAN,
    SERVICES_START + (k + 1) * SERVICE_SPAN,
  ]),
  start: [0.9, 1],
} as const;

/** Which mark on the progress rail is lit. */
export function railStep(p: number) {
  if (p < 0.11) return 0;
  if (p < 0.28) return 1;
  if (p < SERVICES_START + 0.01) return 2;
  if (p < 0.875) return 3;
  return 4;
}

/** How visible a chapter is at progress p: fades over 3% of the scroll at each end. */
export function chapterOpacity(p: number, [a, b]: readonly [number, number] | readonly number[]) {
  const fadeIn = a === 0 ? 1 : ease((p - a) / 0.03);
  const fadeOut = b >= 1 ? 1 : 1 - ease((p - (b - 0.03)) / 0.03);
  return Math.min(fadeIn, fadeOut);
}

export type StoryPose = {
  /** Camera elevation above the horizon, degrees (89.5 = looking straight down). */
  elevation: number;
  azimuth: number;
  /** Camera distance for overview shots. */
  distance: number;
  targetY: number;
  /** 0 = flat logo, 1 = rings risen into a pyramid. */
  open: number;
  /** 0 = one pyramid, 1 = six separate layers. */
  split: number;
  /** 0 = overview, 1 = the camera is on one layer. */
  mix: number;
  /** Layer in focus, fractional while travelling between layers. */
  focus: number;
};

type Key = readonly [p: number, el: number, az: number, d: number, ty: number, open: number, split: number, mix: number, focus: number];

const KEYS: Key[] = [
  [0, 89.5, 0, 4.9, 0, 0, 0, 0, 0],
  [0.1, 89.5, 0, 4.9, 0, 0, 0, 0, 0],
  [0.27, 13, -38, 6, 0.62, 1, 0, 0, 0],
  [0.33, 10, -30, 8.2, 1.45, 1, 1, 0, 0],
];
for (let k = 0; k < LAYER_COUNT; k++) {
  const [a, b] = CHAPTERS.layers[k];
  const az = -24 + k * 11;
  KEYS.push([a + 0.018, 9, az, 0, 0, 1, 1, 1, k], [b - 0.018, 9, az + 5, 0, 0, 1, 1, 1, k]);
}
// The close: the layers rejoin into one pyramid, which turns to melted
// chrome (see meltAt) as the camera comes round to it.
KEYS.push(
  [0.89, 14, 30, 8.4, 1.45, 1, 1, 0, 5],
  [0.925, 16, 16, 7.4, 0.7, 1, 0, 0, 5],
  [0.985, 18, 4, 6.6, 0.62, 1, 0, 0, 5],
  [1, 18, 4, 6.6, 0.62, 1, 0, 0, 5],
);

/** How far the pyramid has turned to melted chrome, 0 to 1. */
export const MELT: readonly [number, number] = [0.915, 0.985];
export const meltAt = (p: number) => ease((p - MELT[0]) / (MELT[1] - MELT[0]));

export function poseAt(p: number): StoryPose {
  let v: readonly number[] = KEYS[KEYS.length - 1];
  for (let k = 1; k < KEYS.length; k++) {
    const A = KEYS[k - 1];
    const B = KEYS[k];
    if (p <= B[0]) {
      const t = ease((p - A[0]) / (B[0] - A[0]));
      v = A.map((x, j) => lerp(x, B[j], t));
      break;
    }
  }
  return {
    elevation: v[1],
    azimuth: v[2],
    distance: v[3],
    targetY: v[4],
    open: v[5],
    split: v[6],
    mix: v[7],
    focus: v[8],
  };
}
