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

/** A rectangle of the stage, in CSS pixels. */
export type Room = { left: number; top: number; right: number; bottom: number };

/** Height of the site header over the stage, in CSS pixels. */
export const HEADER = 76;
/** Height of the flat mark on screen, as a share of the stage's height, at frame 1. */
const MARK_HEIGHT = 0.567;
/** The widest and tallest the sculpture gets in the story, on the same scale. */
const REACH = { x: 0.7, y: 0.8 };
/** Tall stages need the camera further back to fit the width. */
export const fitWidth = (aspect: number) => Math.max(1, 0.92 / aspect);

/**
 * Where the sculpture goes on a stage, given the room the copy leaves it. The
 * scene frames its camera with this and the page places the still image with
 * it, so the two agree.
 *
 * `frame` multiplies the camera's distance. (cx, cy) is where the point the
 * camera looks at lands on the stage. `mark` is the flat mark's height.
 */
export function placeIn(width: number, height: number, room: Room, stacked: boolean, rtl: boolean) {
  const unit = height / fitWidth(width / height);
  const w = Math.max(1, room.right - room.left);
  const h = Math.max(1, room.bottom - room.top);
  // Beside the copy the sculpture is drawn no larger than a stage under the
  // header allows. Above the copy it is not shrunk past a point to fit a small
  // phone: there its foot runs down behind the copy's scrim instead.
  const [least, most] = stacked ? [1, 1.35] : [1 + HEADER / height, 2.4];
  const frame = clamp(Math.max((REACH.x * unit) / w, (REACH.y * unit) / h), least, most);
  const half = { x: (REACH.x * unit) / frame / 2, y: (REACH.y * unit) / frame / 2 };
  const mid = (room.left + room.right) / 2;
  // Beside the copy it rests a third of the way in from the far edge, where
  // its labels have room, and moves further over only if the copy needs it to.
  const rest = stacked ? width / 2 : width * (rtl ? 0.34 : 0.66);
  const cx = clamp(rest, Math.min(room.left + half.x, mid), Math.max(room.right - half.x, mid));
  // Too tall for its room, it keeps its head under the header.
  const cy = Math.max((room.top + room.bottom) / 2, room.top + half.y);
  return { cx, cy, frame, mark: (MARK_HEIGHT * unit) / frame };
}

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

/**
 * How far the camera stands from a layer it is showing. Closer for the small
 * layers at the top, so each one fills a similar share of the frame.
 */
export const layerDistance = (k: number) => 0.9 + 4.3 * layerRadius(k);

/** Scroll windows of each chapter: [start, end]. */
export const SERVICES_START = 0.355;
const SERVICE_SPAN = 0.515 / LAYER_COUNT;
export const CHAPTERS = {
  intro: [0, 0.1],
  turn: [0.115, 0.275],
  stack: [0.275, SERVICES_START],
  layers: Array.from({ length: LAYER_COUNT }, (_, k) => [
    SERVICES_START + k * SERVICE_SPAN,
    SERVICES_START + (k + 1) * SERVICE_SPAN,
  ]),
  start: [0.885, 1],
} as const;

/** The layer a services chapter shows: the story walks the pyramid from its tip down. */
export const chapterLayer = (chapter: number) => LAYER_COUNT - 1 - chapter;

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
  /** Camera distance, before the scene fits it to the screen. */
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

const TOP = LAYER_COUNT - 1;
const KEYS: Key[] = [
  [0, 89.5, 0, 4.9, 0, 0, 0, 0, TOP],
  [0.1, 89.5, 0, 4.9, 0, 0, 0, 0, TOP],
  [0.27, 13, -38, 6, 0.62, 1, 0, 0, TOP],
  [0.33, 10, -30, 8.2, 1.45, 1, 1, 0, TOP],
];
for (let chapter = 0; chapter < LAYER_COUNT; chapter++) {
  const [a, b] = CHAPTERS.layers[chapter];
  const k = chapterLayer(chapter);
  const az = -24 + chapter * 11;
  // Higher over the small layers, so a small triangle still reads as one.
  const el = 9 + 2.5 * k;
  const d = layerDistance(k);
  const ty = layerY(k, 1, 1);
  KEYS.push([a + 0.018, el, az, d, ty, 1, 1, 1, k], [b - 0.018, el, az + 5, d, ty, 1, 1, 1, k]);
}
// The close: the layers rejoin into one pyramid as the camera comes round to it.
KEYS.push(
  [0.89, 14, 30, 8.4, 1.45, 1, 1, 0, 0],
  [0.925, 16, 16, 7.4, 0.7, 1, 0, 0, 0],
  [0.985, 18, 4, 6.6, 0.62, 1, 0, 0, 0],
  [1, 18, 4, 6.6, 0.62, 1, 0, 0, 0],
);

export function poseAt(p: number): StoryPose {
  let A = KEYS[KEYS.length - 1];
  let B = A;
  let t = 0;
  for (let k = 1; k < KEYS.length; k++) {
    if (p <= KEYS[k][0]) {
      A = KEYS[k - 1];
      B = KEYS[k];
      t = ease((p - A[0]) / (B[0] - A[0]));
      break;
    }
  }
  return {
    elevation: lerp(A[1], B[1], t),
    azimuth: lerp(A[2], B[2], t),
    distance: lerp(A[3], B[3], t),
    targetY: lerp(A[4], B[4], t),
    open: lerp(A[5], B[5], t),
    split: lerp(A[6], B[6], t),
    mix: lerp(A[7], B[7], t),
    focus: lerp(A[8], B[8], t),
  };
}
