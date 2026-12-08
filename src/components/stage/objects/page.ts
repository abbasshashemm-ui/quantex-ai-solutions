import { BoxGeometry, BufferAttribute, BufferGeometry, MathUtils, Shape, ShapeUtils, SphereGeometry, Vector2 } from "three";
import type { ObjectKind } from "../objects-map";
import { questionGlyph } from "./question-glyph";
import { arc, type Corner, disc, edge, fillet, hole, lathe, merge, type Point, polygon, slab } from "./shared";

/**
 * The pages' objects, each in one piece: the AI Solutions spine's nine (one
 * per section), also used by the guides, the contact page and the flights.
 */

const TURN = Math.PI * 2;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * A closed outline through `corners`, like `polygon`, for outlines with long straight sides.
 * Where a round runs into a straight side, the side gets one more point a short step along
 * it, so that the round's shading eases out within that step and the rest of the side stays
 * flat. The point stands a millionth proud of the side: a corner still, for whatever fills the outline in.
 */
function outline(corners: Corner[]): Shape {
  const points = fillet(corners);
  const count = points.length;
  const at = (i: number) => new Vector2(...points[(i + count) % count]);
  const anticlockwise = points.reduce((sum, [x, y], i) => sum + x * at(i + 1).y - at(i + 1).x * y, 0) > 0;
  const eased: Vector2[] = [];
  for (let i = 0; i < count; i += 1) {
    const [before, a, b, after] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const side = b.clone().sub(a);
    const length = side.length();
    const proud = new Vector2(side.y, -side.x).multiplyScalar(((anticlockwise ? 1 : -1) * 1e-6) / length);
    /** How far along the side to stand off from an end, if a curve runs into it there. */
    const ease = (from: Vector2, to: Vector2) => {
      const step = to.clone().sub(from);
      const bend = Math.abs(step.angleTo(side));
      return bend > 1e-3 && bend < 0.6 && length > step.length() * 3 ? Math.min(step.length(), length / 4) / length : 0;
    };
    const [first, last] = [ease(before, a), ease(b, after)];
    eased.push(a);
    if (first) eased.push(a.clone().addScaledVector(side, first).add(proud));
    if (last) eased.push(b.clone().addScaledVector(side, -last).add(proud));
  }
  return new Shape(eased);
}

/** The corners of an equilateral triangle about the origin: `r` from centre to corner, turned by `turn` from point-up. */
function triangle(r: number, turn: number): Corner[] {
  return [0, 1, 2].map((k): Corner => {
    const a = Math.PI / 2 + turn + (k * TURN) / 3;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

/**
 * Narrow a solid that stands on the y axis towards a point at height `apex`, leaving it as it
 * is at height `from`. Its normals follow, so what was flat stays flat and what was round, round.
 */
function taper(geometry: BufferGeometry, from: number, apex: number): BufferGeometry {
  const p = geometry.attributes.position.array;
  const n = geometry.attributes.normal.array;
  const slope = -1 / (apex - from);
  for (let i = 0; i < p.length; i += 3) {
    const scale = (apex - p[i + 1]) / (apex - from);
    const x = n[i] / scale;
    const y = n[i + 1] - (slope * (p[i] * n[i] + p[i + 2] * n[i + 2])) / scale;
    const z = n[i + 2] / scale;
    const length = Math.hypot(x, y, z) || 1;
    n[i] = x / length;
    n[i + 1] = y / length;
    n[i + 2] = z / length;
    p[i] *= scale;
    p[i + 2] *= scale;
  }
  return geometry;
}

/**
 * Fill a slab's two lids in again so that none of their triangles crosses the line y = `fold`:
 * what lies under the line (one run of the outline) is filled in on its own. Until then a lid is
 * triangles between any of its corners, which is all one while it is flat but not once part of it is bent.
 */
function splitLids(slabbed: BufferGeometry, fold: number): BufferGeometry {
  const p = slabbed.attributes.position.array;
  const n = slabbed.attributes.normal.array;
  const lids = slabbed.groups.find((range) => range.materialIndex === 0);
  const sides = slabbed.groups.find((range) => range.materialIndex === 1);
  if (!lids || !sides) return slabbed;
  let front = 0;
  for (let i = lids.start; i < lids.start + lids.count; i += 1) front = Math.max(front, p[i * 3 + 2]);

  // The front lid's rim: each edge of the sides that lies on it, chained into a loop.
  const after = new Map<string, Vector2>();
  let start: Vector2 | undefined;
  for (let t = sides.start; t < sides.start + sides.count; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = (t + k) * 3;
      const b = (t + ((k + 1) % 3)) * 3;
      if (Math.abs(p[a + 2] - front) > 1e-7 || Math.abs(p[b + 2] - front) > 1e-7) continue;
      start = new Vector2(p[a], p[a + 1]);
      after.set(`${p[a]},${p[a + 1]}`, new Vector2(p[b], p[b + 1]));
    }
  }
  const rim: Vector2[] = [];
  for (let at = start; at && rim.length < after.size; at = after.get(`${at.x},${at.y}`)) rim.push(at);
  if (ShapeUtils.area(rim) < 0) rim.reverse();

  // Turn the loop so that the run under the line comes last, then cut it off along the line.
  const count = rim.length;
  const under = (i: number) => rim[(i + count) % count].y < fold - 1e-6;
  const first = rim.findIndex((_, i) => under(i) && !under(i - 1));
  if (first < 0) return slabbed;
  const turned = rim.map((_, i) => rim[(first + i) % count]);
  const run = turned.findIndex((point) => point.y >= fold - 1e-6);
  const pieces = [turned.slice(run), [turned[count - 1], ...turned.slice(0, run + 1)]];

  let o = lids.start * 3;
  const end = (lids.start + lids.count) * 3;
  const corner = (point: Vector2, z: number) => {
    if (o >= end) return;
    p[o] = point.x;
    p[o + 1] = point.y;
    p[o + 2] = z;
    n[o] = n[o + 1] = 0;
    n[o + 2] = Math.sign(z);
    o += 3;
  };
  for (const piece of pieces) {
    for (const [a, b, c] of ShapeUtils.triangulateShape(piece, [])) {
      const anticlockwise = ShapeUtils.area([piece[a], piece[b], piece[c]]) > 0;
      const [second, third] = anticlockwise ? [piece[b], piece[c]] : [piece[c], piece[b]];
      [piece[a], second, third].forEach((point) => corner(point, front));
      [piece[a], third, second].forEach((point) => corner(point, -front));
    }
  }
  // Any triangles left over lie in one point, and are dropped when the object is merged.
  while (o < end) corner(rim[0], front);
  return slabbed;
}

/**
 * Make a solid thinner from front to back by `scale(x, y)`, which is one where it is left as
 * it is. Normals follow; where `scale` has a fold, each corner takes the slope on its own triangle's side of it.
 */
function thin(geometry: BufferGeometry, scale: (x: number, y: number) => number): BufferGeometry {
  const p = geometry.attributes.position.array;
  const n = geometry.attributes.normal.array;
  const STEP = 1e-4;
  for (let t = 0; t < p.length; t += 9) {
    const cx = (p[t] + p[t + 3] + p[t + 6]) / 3;
    const cy = (p[t + 1] + p[t + 4] + p[t + 7]) / 3;
    for (let i = t; i < t + 9; i += 3) {
      const k = scale(p[i], p[i + 1]);
      // The slope a little way in from the corner, so that it is this triangle's.
      const x = p[i] + (cx - p[i]) * 0.02;
      const y = p[i + 1] + (cy - p[i + 1]) * 0.02;
      const lean = (p[i + 2] * n[i + 2]) / k;
      const nx = n[i] - ((scale(x + STEP, y) - scale(x - STEP, y)) / (2 * STEP)) * lean;
      const ny = n[i + 1] - ((scale(x, y + STEP) - scale(x, y - STEP)) / (2 * STEP)) * lean;
      const nz = n[i + 2] / k;
      const length = Math.hypot(nx, ny, nz) || 1;
      n[i] = nx / length;
      n[i + 1] = ny / length;
      n[i + 2] = nz / length;
      p[i + 2] *= k;
    }
  }
  return geometry;
}

/**
 * A surface drawn as a grid of `across` by `along` cells over `at(u, v)`, u and v from 0 to 1,
 * shaded as one smooth sheet with an edge all round. Its front is where u turns to v anticlockwise.
 */
function sheet(across: number, along: number, at: (u: number, v: number) => [number, number, number]): BufferGeometry {
  const position = new Float32Array((across + 1) * (along + 1) * 3);
  for (let j = 0, o = 0; j <= along; j += 1) {
    for (let i = 0; i <= across; i += 1, o += 3) position.set(at(i / across, j / along), o);
  }
  const index: number[] = [];
  for (let j = 0; j < along; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/**
 * One tier of the cedar: a shallow fluted canopy about the y axis, its rim at y = 0. `tips`
 * ridges run from the crown out to points at `radius`; between them the rim is scalloped in
 * and the canopy sweeps down in a flute. `rise` is the crown's height, `turn` where the first tip points.
 */
function canopy(tips: number, radius: number, rise: number, turn: number): BufferGeometry[] {
  const RIM = 0.02;
  const SCALLOP = 0.17;
  const parts: BufferGeometry[] = [];
  for (let k = 0; k < tips; k += 1) {
    /** A point of the flute: `out` from the axis (0) to the rim (1), `round` from one tip (0) to the next (1). */
    const flute = (out: number, round: number, y: number): [number, number, number] => {
      const a = turn + ((k + round) / tips) * TURN;
      const r = out * radius * (1 - SCALLOP * Math.sin(Math.PI * round));
      return [r * Math.sin(a), y, r * Math.cos(a)];
    };
    parts.push(
      sheet(10, 5, (round, out) => flute(1 - out, round, rise * out ** 1.7)),
      sheet(10, 1, (round, up) => flute(1, round, -RIM * (1 - up))),
      sheet(10, 2, (round, out) => flute(out, round, -RIM + rise * 0.55 * (1 - out) ** 1.7)),
    );
  }
  return parts;
}

/**
 * The mark's frames, outermost first, each where it sits in the mark: the logo's whirl.
 * Five triangular frames, each set inside the last with its corners on that one's sides,
 * turned a little further and standing a step proud of it.
 */
export function markFrames(): BufferGeometry[] {
  const FRAMES = 5;
  const STEP = radians(20);
  const BAR = 0.2;
  // A triangle turned by STEP inside another touches its sides at this size; a little under, its corners lie on the bars.
  const INSIDE = (0.95 * 0.5) / Math.cos(Math.PI / 3 - STEP);
  const plates: BufferGeometry[] = [];
  let r = 0.5;
  let z = 0;
  for (let k = 0; k < FRAMES; k += 1) {
    // Bars thin a little slower than the frames shrink, so the inmost still has some weight.
    const bar = BAR * 0.5 * (r / 0.5) ** 0.85;
    const cut = bar * 0.28;
    const frame = polygon(triangle(r, -k * STEP));
    frame.holes.push(hole(polygon(triangle(r - 2 * bar, -k * STEP))));
    const plate = slab(frame, bar * 0.9 - 2 * cut, edge("chamfer", cut));
    plate.translate(0, 0, z + bar * 0.45);
    plates.push(plate);
    z += bar * 0.9 - 0.004;
    r *= INSIDE;
  }
  return plates;
}

export const PAGE_OBJECTS: Partial<Record<ObjectKind, () => BufferGeometry>> = {
  mark: () => merge(markFrames()),
  // A speech bubble in one outline: the tail hangs from the lower left, runs into the body and thins to its point.
  bubble: () => {
    const EDGE = 0.022;
    const BOTTOM = -0.18;
    const TIP = -0.335;
    const body = outline([
      [0.27, BOTTOM, 0.12],
      [0.27, 0.18, 0.12],
      [-0.27, 0.18, 0.12],
      [-0.27, BOTTOM, 0.12],
      [-0.115, BOTTOM, 0.022],
      [-0.152, TIP],
      [0.005, BOTTOM, 0.03],
    ]);
    // The face is flat down to its lower edge; under it, between the tail's roots, the tail thins to two fifths at its point.
    const fold = BOTTOM + EDGE;
    return thin(splitLids(slab(body, 0.12 - 2 * EDGE, edge("round", EDGE)), fold), (x, y) =>
      y < fold ? 1 - 0.6 * ((fold - y) / (fold - TIP)) * (1 - MathUtils.smoothstep(Math.abs(x + 0.0625), 0.081, 0.111)) : 1,
    );
  },
  // One pyramid on a triangular base, cut into four courses by shadow gaps.
  pyramid: () => {
    const BASE = 0.32;
    const APEX = 0.47;
    /** A slice of the pyramid from y0 to y1, set in by `inset`, its corners and (with an edge) its rims rounded. */
    const slice = (y0: number, y1: number, inset: number, rim: number) => {
      const r = BASE * (1 - y0 / APEX) - inset;
      const plan = outline(triangle(r, Math.PI).map(([x, y]): Corner => [x, y, r * 0.12]));
      const g = rim ? slab(plan, y1 - y0 - 2 * rim, edge("round", rim, { bevelSegments: 3 })) : slab(plan, y1 - y0, { bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      g.translate(0, (y0 + y1) / 2, 0);
      return taper(g, y0, APEX);
    };
    const courses: [number, number][] = [
      [0, 0.095],
      [0.113, 0.208],
      [0.226, 0.321],
      [0.339, 0.45],
    ];
    const parts: BufferGeometry[] = [];
    courses.forEach(([y0, y1], k) => {
      parts.push(slice(y0, y1, 0, Math.min(0.012, BASE * (1 - y0 / APEX) * 0.08)));
      // The neck that carries the next course, set back in the gap.
      if (k + 1 < courses.length) parts.push(slice(y1 - 0.004, courses[k + 1][0] + 0.004, 0.04, 0));
    });
    return merge(parts);
  },
  // A dial: a scale ring swept through 240 degrees on a thin back plate, a needle and its hub.
  gauge: () => {
    const FROM = radians(-30);
    const TO = radians(210);
    const parts: BufferGeometry[] = [];
    parts.push(slab(polygon([...arc(0, 0, 0.3, FROM, TO), ...arc(0, 0, 0.235, TO, FROM)]), 0.03, edge("round", 0.01)));
    const plate = slab(polygon(arc(0, 0, 0.243, FROM, TO)), 0.012, { bevelEnabled: false });
    plate.translate(0, 0, -0.014);
    parts.push(plate);
    // Ticks stand on the ring: a long one every 60 degrees, short ones between.
    for (let k = 0; k <= 12; k += 1) {
      const long = k % 3 === 0;
      const tick = new BoxGeometry(long ? 0.044 : 0.024, long ? 0.014 : 0.009, 0.018);
      tick.translate(long ? 0.2675 : 0.2765, 0, 0.025);
      tick.rotateZ(FROM + ((TO - FROM) * k) / 12);
      parts.push(tick);
    }
    const needle = slab(
      polygon([
        [0, -0.075],
        [0.027, 0],
        [0, 0.266],
        [-0.027, 0],
      ]),
      0.006,
      edge("chamfer", 0.006),
    );
    needle.rotateZ(-0.55);
    needle.translate(0, 0, 0.047);
    parts.push(needle);
    // The hub: a boss the needle lies on, and a cap over its middle.
    const hub = lathe(
      [
        [0, 0],
        [0.058, 0],
        [0.058, 0.049],
        [0.052, 0.055],
        [0.032, 0.055],
        [0.032, 0.077],
        [0.026, 0.083],
        [0, 0.083],
      ],
      40,
    );
    hub.rotateX(Math.PI / 2);
    hub.translate(0, 0, -0.015);
    parts.push(hub);
    return merge(parts);
  },
  // A cedar: four fluted canopies, each smaller and turned half a flute from the one below, on a tapering trunk.
  cedar: () => {
    const tiers: [radius: number, y: number, rise: number][] = [
      [0.34, 0, 0.075],
      [0.262, 0.112, 0.07],
      [0.186, 0.212, 0.07],
      [0.112, 0.3, 0.125],
    ];
    const parts: BufferGeometry[] = [];
    tiers.forEach(([radius, y, rise], k) => {
      for (const part of canopy(8, radius, rise, (k % 2) * (TURN / 16))) {
        part.translate(0, y, 0);
        parts.push(part);
      }
    });
    parts.push(
      lathe(
        [
          [0, -0.17],
          [0.074, -0.17],
          [0.074, -0.158],
          [0.066, -0.15],
          [0.046, -0.1],
          [0.038, 0],
          [0.02, 0.34],
          [0, 0.34],
        ],
        24,
      ),
    );
    return merge(parts);
  },
  // A desk globe: a polished ball with a raised graticule, leaning on its axis in a half-meridian arm on a turned foot.
  globe: () => {
    const R = 0.25;
    const ARM = 0.278;
    const parts: BufferGeometry[] = [new SphereGeometry(R, 48, 32)];
    /** A rib along the parallel at `latitude`: a flat-topped band standing a hair proud of the ball. */
    const rib = (latitude: number, segments: number) => {
      const section: [number, number][] = [
        [-0.0095, -0.002],
        [-0.0055, 0.006],
        [0.0055, 0.006],
        [0.0095, -0.002],
      ];
      return lathe(
        section.map(([along, proud]): Point => {
          const a = latitude + along / R;
          return [(R + proud) * Math.cos(a), (R + proud) * Math.sin(a)];
        }),
        segments,
      );
    };
    for (const latitude of [-60, -30, 0, 30, 60]) parts.push(rib(radians(latitude), Math.abs(latitude) < 60 ? 64 : 40));
    for (let k = 0; k < 4; k += 1) {
      const meridian = rib(0, 64);
      meridian.rotateX(Math.PI / 2);
      meridian.rotateY((k * Math.PI) / 4);
      parts.push(meridian);
    }
    // A pin at each pole: a collar on the ball, a shaft through the arm, a knob outside it.
    for (const pole of [0, Math.PI]) {
      const pin = lathe(
        [
          [0, R - 0.01],
          [0.036, R - 0.01],
          [0.036, R + 0.006],
          [0.03, R + 0.012],
          [0.011, R + 0.012],
          [0.011, ARM + 0.032],
          [0.021, ARM + 0.032],
          [0.021, ARM + 0.047],
          [0.014, ARM + 0.054],
          [0, ARM + 0.054],
        ],
        28,
      );
      pin.rotateZ(pole);
      parts.push(pin);
    }
    const ball = merge(parts);
    ball.rotateZ(radians(-23.4));

    /** One side of the arm, with a round at each end. */
    const side = (r: number, from: number, to: number) =>
      arc(0, 0, r, radians(from), radians(to)).map(([x, y], i, all): Corner => (i === 0 || i === all.length - 1 ? [x, y, 0.014] : [x, y]));
    const arm = slab(polygon([...side(ARM + 0.034, 56, 284), ...side(ARM, 284, 56)]), 0.02, edge("round", 0.008));
    const foot = lathe(
      [
        [0, -0.296],
        [0.02, -0.296],
        [0.02, -0.326],
        [0.034, -0.334],
        [0.034, -0.342],
        [0.05, -0.346],
        [0.118, -0.358],
        [0.118, -0.364],
        [0.146, -0.37],
        [0.152, -0.376],
        [0.152, -0.388],
        [0.146, -0.394],
        [0, -0.394],
      ],
      48,
    );
    return merge([ball, arm, foot]);
  },
  // Four steps cut from one block, each tread a lip that overhangs its riser.
  stairs: () => {
    const RUN = 0.135;
    const RISE = 0.1;
    const NOSE = 0.014;
    const LIP = 0.024;
    const profile: Corner[] = [
      [-0.27, 0],
      [0.27, 0],
      [0.27, 4 * RISE],
    ];
    for (let k = 3; k >= 0; k -= 1) {
      const x = -0.27 + k * RUN;
      const y = (k + 1) * RISE;
      profile.push([x - NOSE, y, 0.01], [x - NOSE, y - LIP], [x, y - LIP]);
      if (k) profile.push([x, y - RISE]);
    }
    return slab(outline(profile), 0.206, edge("round", 0.007));
  },
  // A serif question mark: thick and thin strokes and a ball terminal, cut from plate.
  question: () => {
    return slab([questionGlyph(), disc(0.078, 0, 0.078)], 0.11, edge("round", 0.018, { curveSegments: 20 }));
  },
  // An arrow with swept barbs and a notched tail, cut to a ridge along each side.
  arrow: () =>
    slab(
      polygon([
        [-0.3, -0.055],
        [0.1, -0.055],
        [0.045, -0.165],
        [0.3, 0],
        [0.045, 0.165],
        [0.1, 0.055],
        [-0.3, 0.055],
        [-0.255, 0],
      ]),
      0.04,
      edge("chamfer", 0.03),
    ),
};
