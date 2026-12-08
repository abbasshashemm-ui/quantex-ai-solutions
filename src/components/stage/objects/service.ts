import { type BufferGeometry, Shape, Vector2 } from "three";
import type { ObjectKind } from "../objects-map";
import { arc, type Corner, disc, edge, fillet, hole, lathe, merge, type Part, type Point, polygon, roundedRect, slab } from "./shared";

/**
 * The services' objects. Each comes in four parts, one per delivery step: the
 * service page takes the object apart as its "How it works" is read. A part is
 * a finished thing on its own, and where two meet one is seated in the other.
 */

const shapeOf = (points: Point[]) => new Shape(points.map(([x, y]) => new Vector2(x, y)));

/** A profile of [radius, height] corners turned about the axis that points at the viewer: heights run forwards along z. */
const turned = (profile: Corner[], segments: number) => lathe(fillet(profile, false), segments).rotateX(Math.PI / 2);

/** A slab laid down: its front lid faces up, and the bottom of its outline comes to the front. */
const laid = (geometry: BufferGeometry) => geometry.rotateX(-Math.PI / 2);

/** How far a tile is sunk into the face it stands on. */
const SUNK = 0.004;

/**
 * A tile with cut edges standing `high` proud of a face at z = `face`. The 45 degree
 * cuts catch the studio at every angle, so the tile reads even seen square on.
 */
function tile(w: number, h: number, x: number, y: number, face: number, high: number, cut = 0.008, r = 0): BufferGeometry {
  return slab(roundedRect(w, h, r, x, y), high + SUNK - cut * 2, edge("chamfer", cut)).translate(0, 0, face + (high - SUNK) / 2);
}

/**
 * A speech bubble's tail: a comma. Its round head, `wide` across, sits about `root` inside
 * the bubble, and it curls past `bend` to a round tip of radius `fine` at `tip`.
 */
function comma(root: Point, bend: Point, tip: Point, wide: number, fine: number): Shape {
  const steps = 12;
  const left: Point[] = [];
  const right: Point[] = [];
  const leaving = Math.atan2(bend[1] - root[1], bend[0] - root[0]);
  let heading = leaving;
  for (let k = 0; k <= steps; k += 1) {
    const t = k / steps;
    const x = (1 - t) ** 2 * root[0] + 2 * t * (1 - t) * bend[0] + t ** 2 * tip[0];
    const y = (1 - t) ** 2 * root[1] + 2 * t * (1 - t) * bend[1] + t ** 2 * tip[1];
    heading = Math.atan2((1 - t) * (bend[1] - root[1]) + t * (tip[1] - bend[1]), (1 - t) * (bend[0] - root[0]) + t * (tip[0] - bend[0]));
    // Level where it leaves the head and where it reaches the tip, so both rounds run on smoothly.
    const half = fine + (wide / 2 - fine) * (1 - t ** 1.5) ** 1.3;
    left.push([x - Math.sin(heading) * half, y + Math.cos(heading) * half]);
    right.push([x + Math.sin(heading) * half, y - Math.cos(heading) * half]);
  }
  const end = arc(tip[0], tip[1], fine, heading + Math.PI / 2, heading - Math.PI / 2).slice(1, -1);
  const head = arc(root[0], root[1], wide / 2, leaving - Math.PI / 2, leaving - Math.PI * 1.5).slice(1, -1);
  return shapeOf([...left, ...end, ...right.reverse(), ...head]);
}

/** A circle of `count` points: enough for a round that is small, or mostly hidden. */
function circle(r: number, count: number, x = 0, y = 0): Shape {
  return shapeOf(Array.from({ length: count }, (_, k): Point => [x + r * Math.cos((k / count) * Math.PI * 2), y + r * Math.sin((k / count) * Math.PI * 2)]));
}

// ------------------------------------------------------------------ gears

/** One module for the whole train: a gear's pitch radius is MODULE * teeth / 2, so any two of them mesh. */
const MODULE = 0.036;
const PRESSURE = (20 * Math.PI) / 180;
/** A tooth stands this far above the pitch circle and its gap goes this far below, in modules. */
const ADDENDUM = 0.85;
const DEDENDUM = 1.2;
/** What a tooth is thinner than its gap by, along the pitch circle: the play between two flanks. */
const BACKLASH = 0.004;
/** How much is cut off the corner where a flank meets the root. */
const ROOT_CUT = 0.006;

const involute = (angle: number) => Math.tan(angle) - angle;

/** A gear's outline: involute flanks, flat tips, the corners of the roots cut off. `phase` is where a tooth is centred. */
function gearOutline(teeth: number, phase: number): Point[] {
  const pitch = (MODULE * teeth) / 2;
  const base = pitch * Math.cos(PRESSURE);
  const tip = pitch + MODULE * ADDENDUM;
  const root = pitch - MODULE * DEDENDUM;
  /** Half the tooth's angle at radius `r`, at or beyond the base circle. */
  const halfAt = (r: number) => Math.PI / (2 * teeth) - BACKLASH / (2 * pitch) + involute(PRESSURE) - involute(Math.acos(Math.min(1, base / r)));
  // Below the base circle the flank drops straight to the root.
  const start = Math.max(base, root + ROOT_CUT);
  const flank = Array.from({ length: 4 }, (_, k): [number, number] => {
    const r = start + ((tip - start) * k) / 3;
    return [r, halfAt(r)];
  });
  const foot: [number, number][] = [
    [root, halfAt(start) + ROOT_CUT / root],
    [root + ROOT_CUT, halfAt(start)],
  ];
  const side = [...foot, ...flank];
  const step = (Math.PI * 2) / teeth;
  const points: Point[] = [];
  for (let t = 0; t < teeth; t += 1) {
    const centre = phase + t * step;
    for (const [r, a] of side) points.push([r * Math.cos(centre - a), r * Math.sin(centre - a)]);
    for (const [r, a] of [...side].reverse()) points.push([r * Math.cos(centre + a), r * Math.sin(centre + a)]);
  }
  return points;
}

/**
 * A gear on three levels: a toothed rim, a thinner web with lightening holes and a hub
 * that stands proud of both, bored for its axle.
 */
function gear(teeth: number, phase: number, bore: number, windows: number): BufferGeometry {
  const root = (MODULE * teeth) / 2 - MODULE * DEDENDUM;
  const inner = root - 0.036;
  const hub = bore + 0.034;
  const rim = shapeOf(gearOutline(teeth, phase));
  rim.holes.push(hole(circle(inner, teeth * 3)));
  const web = circle(inner + 0.006, 24);
  web.holes.push(hole(circle(hub - 0.006, 24)));
  const middle = (inner + hub) / 2;
  const window = (inner - hub) / 2 - 0.016;
  for (let k = 0; k < windows; k += 1) {
    const a = phase + ((k + 0.5) / windows) * Math.PI * 2;
    web.holes.push(hole(circle(window, 16, middle * Math.cos(a), middle * Math.sin(a))));
  }
  const boss = circle(hub, 32);
  boss.holes.push(hole(circle(bore, 24)));
  return merge([slab(rim, 0.058, edge("chamfer", 0.006)), slab(web, 0.02, edge("chamfer", 0.005)), slab(boss, 0.069, edge("chamfer", 0.008))]);
}

/** The outline stretched round circles [x, y, radius] given anticlockwise: their arcs, joined by common tangents. */
function wrap(circles: [number, number, number][]): Point[] {
  const count = circles.length;
  // Which way the tangent from each circle to the next faces.
  const facing = circles.map(([x, y, r], i) => {
    const [nx, ny, nr] = circles[(i + 1) % count];
    return Math.atan2(ny - y, nx - x) - Math.acos((r - nr) / Math.hypot(nx - x, ny - y));
  });
  return circles.flatMap(([x, y, r], i) => {
    let from = facing[(i + count - 1) % count];
    while (from > facing[i]) from -= Math.PI * 2;
    return arc(x, y, r, from, facing[i]);
  });
}

/** The train: the driving gear, then the two it turns, each with the bearing it sits at from the driver. */
const DRIVER = { teeth: 16, x: -0.17, y: 0.04, bore: 0.046, windows: 6 };
const DRIVEN = [
  { teeth: 10, bearing: (20 * Math.PI) / 180, bore: 0.032, windows: 0 },
  { teeth: 8, bearing: (-48 * Math.PI) / 180, bore: 0.027, windows: 0 },
];
/** Where the gears' faces are centred, in front of the carrier plate. */
const GEAR_Z = 0.02;

/** The gears where they sit, each with the phase that puts its teeth in the driver's gaps. */
function gearTrain() {
  return [
    { ...DRIVER, phase: 0 },
    ...DRIVEN.map((g) => {
      const reach = (MODULE * (DRIVER.teeth + g.teeth)) / 2;
      return {
        ...g,
        x: DRIVER.x + reach * Math.cos(g.bearing),
        y: DRIVER.y + reach * Math.sin(g.bearing),
        // A gap faces the driver where the driver has a tooth facing it.
        phase: g.bearing + Math.PI + Math.PI / g.teeth + (g.bearing * DRIVER.teeth) / g.teeth,
      };
    }),
  ];
}

/**
 * How fast each part of the gears turns about its own axle, the driver at 1: the carrier
 * not at all, a driven gear the other way by the ratio of the tooth counts.
 */
export const GEAR_RATIOS = [0, 1, ...DRIVEN.map((g) => -DRIVER.teeth / g.teeth)];

export const SERVICE_PARTS: Partial<Record<ObjectKind, () => Part[]>> = {
  // Websites: a monitor on its stand, the page lifting out of it.
  screen: () => {
    const mid = 0.12;
    // The display: a bezel round a tray, with a mount on its back for the neck.
    const rim = roundedRect(1, 0.64, 0.07, 0, mid);
    rim.holes.push(hole(roundedRect(0.9, 0.54, 0.035, 0, mid)));
    const bezel = slab(rim, 0.036, edge("round", 0.012)).translate(0, 0, 0.01);
    const tray = slab(roundedRect(0.97, 0.61, 0.058, 0, mid), 0.02, edge("round", 0.012)).translate(0, 0, -0.035);
    const back = slab(roundedRect(0.6, 0.34, 0.06, 0, mid), 0.012, edge("round", 0.01)).translate(0, 0, -0.069);
    const mount = slab(roundedRect(0.15, 0.14, 0.03, 0, mid - 0.09), 0.05, edge("round", 0.01)).translate(0, 0, -0.11);

    // The page: a sheet seated in the tray, carrying a title bar, a headline, a button, a picture and three cards.
    const sheet = slab(roundedRect(0.885, 0.525, 0.03, 0, mid), 0.014, edge("round", 0.006)).translate(0, 0, -0.003);
    const face = 0.01;
    const content = [
      tile(0.8, 0.05, 0, mid + 0.197, face, 0.016),
      tile(0.45, 0.05, -0.175, mid + 0.117, face, 0.016),
      tile(0.33, 0.05, -0.235, mid + 0.047, face, 0.016),
      tile(0.18, 0.055, -0.31, mid - 0.0405, face, 0.016, 0.008, 0.0275),
      tile(0.31, 0.21, 0.245, mid + 0.037, face, 0.016),
      ...[-0.2767, 0, 0.2767].map((x) => tile(0.2467, 0.124, x, mid - 0.16, face, 0.016)),
      ...[-0.368, -0.341, -0.314].map((x) =>
        turned(
          [
            [0.009, 0],
            [0.009, 0.004, 0.003],
            [0, 0.004],
          ],
          16,
        ).translate(x, mid + 0.197, face + 0.015),
      ),
    ];

    // The stand: a turned neck that plugs into the mount, on a stepped oval foot.
    const neck = lathe(
      fillet(
        [
          [0, 0],
          [0.05, 0],
          [0.05, 0.012, 0.003],
          [0.027, 0.012, 0.022],
          [0.027, 0.156],
          [0.035, 0.163],
          [0.035, 0.177],
          [0.027, 0.184],
          [0.027, 0.478],
          [0.022, 0.485],
          [0, 0.485],
        ],
        false,
      ),
      32,
    ).translate(0, -0.4, -0.11);
    const base = lathe(
      fillet(
        [
          [0, 0],
          [0.225, 0, 0.003],
          [0.225, 0.016, 0.006],
          [0.16, 0.022],
          [0.16, 0.034, 0.004],
          [0.11, 0.042],
          [0, 0.042],
        ],
        false,
      ),
      56,
    )
      .scale(1, 1, 0.65)
      .translate(0, -0.44, -0.1);

    return [
      { geometry: base, dir: [0, -1, 0.4] },
      { geometry: neck, dir: [0, -0.4, -1] },
      { geometry: merge([bezel, tray, back, mount]), dir: [0, 0.5, -1] },
      { geometry: merge([sheet, ...content]), dir: [0, 0.2, 1] },
    ];
  },

  // Chatbots: a question with its tail, the dots of an answer being typed, and the answer behind it.
  chat: () => {
    const [bx, by] = [-0.1, 0.12];
    const front = 0.06;
    const lift = [0, 0.03, 0];
    const spots = [-0.18, 0, 0.18].map((x, k): Point => [bx + x, by + lift[k]]);
    // The question: a pillow-edged bubble with a seat for each dot.
    const pillow = slab(roundedRect(0.78, 0.48, 0.16, bx, by), 0.05, edge("round", 0.035));
    const seats = spots.map(([x, y]) =>
      turned(
        [
          [0.047, -SUNK],
          [0.047, 0.007, 0.004],
          [0.067, 0.007, 0.004],
          [0.067, -SUNK],
        ],
        28,
      ).translate(x, y, front),
    );
    // Its tail is thinner than the bubble, with its head inside the bubble's underside.
    const tail = slab(comma([-0.2, -0.19], [-0.215, -0.33], [-0.36, -0.42], 0.19, 0.028), 0.05, edge("round", 0.018)).translate(bx, by, 0);
    const dots = spots.map(([x, y]) =>
      lathe(
        Array.from({ length: 11 }, (_, k): Point => [0.05 * Math.sin((k / 10) * Math.PI), -0.05 * Math.cos((k / 10) * Math.PI)]),
        24,
      )
        .rotateX(Math.PI / 2)
        .scale(1, 1, 0.75)
        .translate(x, y, front + 0.012),
    );
    // The answer: a smaller bubble tucked behind the corner, its tail on the other side, with two lines written on it.
    const [rx, ry, rz] = [0.24, -0.22, -0.115];
    const answer = merge([
      slab(roundedRect(0.48, 0.28, 0.1, rx, ry), 0.04, edge("round", 0.025)).translate(0, 0, rz),
      slab(comma([0.13, -0.105], [0.14, -0.2], [0.232, -0.25], 0.12, 0.02), 0.03, edge("round", 0.012)).translate(rx, ry, rz),
      tile(0.27, 0.038, rx - 0.035, ry + 0.045, rz + 0.045, 0.012, 0.006),
      tile(0.17, 0.038, rx - 0.085, ry - 0.025, rz + 0.045, 0.012, 0.006),
    ]);
    return [
      { geometry: merge([pillow, ...seats]), dir: [-0.6, 0.8, 0] },
      { geometry: tail, dir: [-1, -0.5, 0.3] },
      { geometry: merge(dots), dir: [0, 0.2, 1] },
      { geometry: answer, dir: [1, -0.6, -0.3] },
    ];
  },

  // Automation: a gear train. The big gear drives the two small ones, all three on the axles of a carrier plate.
  gears: () => {
    const train = gearTrain();
    const wheels = train.map((g) => gear(g.teeth, g.phase, g.bore, g.windows).translate(g.x, g.y, GEAR_Z));

    // The carrier: a plate wrapped round the three axles, a seat and a post for each gear, the axle ends showing on its back.
    const plateFront = -0.03;
    const hubBack = GEAR_Z - 0.0425;
    const hubFront = GEAR_Z + 0.0425;
    const lobes = [train[0], train[2], train[1]].map((g): [number, number, number] => [g.x, g.y, g.bore + 0.062]);
    const plate = slab(shapeOf(wrap(lobes)), 0.016, edge("round", 0.012)).translate(0, 0, plateFront - 0.02);
    const fittings = train.flatMap((g) => {
      const post = g.bore - 0.004;
      const seat = g.bore + 0.042;
      const rise = hubBack - plateFront;
      const top = hubFront + 0.012 - plateFront;
      return [
        turned(
          [
            [seat, -SUNK],
            [seat, rise - 0.003],
            [seat - 0.003, rise],
            [post, rise],
            [post, top - 0.006],
            [post - 0.006, top],
            [0, top],
          ],
          32,
        ).translate(g.x, g.y, plateFront),
        turned(
          [
            [g.bore, -SUNK],
            [g.bore, 0.004],
            [g.bore - 0.008, 0.009, 0.01],
            [0, 0.009],
          ],
          24,
        )
          .rotateY(Math.PI)
          .translate(g.x, g.y, plateFront - 0.04),
      ];
    });

    return [
      { geometry: merge([plate, ...fittings]), dir: [0, 0, -1] },
      { geometry: wheels[0], dir: [-1, 0.1, 0.4] },
      { geometry: wheels[1], dir: [0.7, 0.7, 0.4] },
      { geometry: wheels[2], dir: [0.6, -0.8, 0.4] },
    ];
  },

  // Software: </> cut from plate, the slash standing proud of the brackets, and the cursor under the line.
  code: () => {
    const cut = edge("chamfer", 0.018);
    const stroke = 0.105;
    const bracket = (side: 1 | -1) => {
      const reach = stroke / Math.SQRT2;
      const outline: Point[] = [
        [-0.52, 0],
        [-0.22, 0.3],
        [-0.22 + reach, 0.3 - reach],
        [-0.52 + stroke * Math.SQRT2, 0],
        [-0.22 + reach, -0.3 + reach],
        [-0.22, -0.3],
      ];
      return slab(shapeOf(outline.map(([x, y]): Point => [x * side, y])), 0.07, cut);
    };
    const lean = Math.tan(0.22);
    const half = 0.05 / Math.cos(0.22);
    const slash = slab(
      shapeOf([
        [-0.34 * lean - half, -0.34],
        [-0.34 * lean + half, -0.34],
        [0.34 * lean + half, 0.34],
        [0.34 * lean - half, 0.34],
      ]),
      0.11,
      cut,
    );
    const cursor = slab(roundedRect(0.25, 0.08, 0, 0.395, -0.395), 0.07, cut);
    return [
      { geometry: bracket(1), dir: [-1, 0, 0.2] },
      { geometry: slash, dir: [0, 1, 0.5] },
      { geometry: bracket(-1), dir: [1, 0, 0.2] },
      { geometry: cursor, dir: [0.6, -0.8, 0.4] },
    ];
  },

  // Search: a magnifier over rising results. The glass is its own part, and see-through.
  lens: () => {
    const [cx, cy] = [-0.08, 0.08];
    const along = -Math.PI / 4;
    /** A piece turned about the handle's axis, set `out` from the middle of the ring. */
    const onHandle = (profile: Corner[], segments: number, out: number) =>
      lathe(fillet(profile, false), segments)
        .rotateZ(along - Math.PI / 2)
        .translate(cx + out * Math.cos(along), cy + out * Math.sin(along), 0);

    // The bezel: a turned ring with a groove round it, a step inside that seats the glass, and a socket for the handle.
    const ring = turned(
      [
        [0.25, -0.03],
        [0.262, -0.045],
        [0.335, -0.045],
        [0.35, -0.03],
        [0.35, -0.012],
        [0.343, -0.006],
        [0.343, 0.006],
        [0.35, 0.012],
        [0.35, 0.03],
        [0.335, 0.045],
        [0.277, 0.045],
        [0.262, 0.03],
        [0.25, 0.022],
        [0.25, -0.03],
      ],
      72,
    ).translate(cx, cy, 0);
    const socket = onHandle(
      [
        [0.044, 0],
        [0.044, 0.062],
        [0.04, 0.066],
        [0.031, 0.066],
        [0.031, 0.046],
        [0, 0.046],
      ],
      28,
      0.335,
    );

    // The handle: a spigot for the socket, a collar, a grip with three grooves, a domed end.
    const girth = (h: number) => 0.038 + ((h - 0.05) / 0.28) * 0.012;
    const groove = (h: number): Corner[] => [
      [girth(h - 0.008), h - 0.008],
      [girth(h) - 0.006, h - 0.002],
      [girth(h) - 0.006, h + 0.002],
      [girth(h + 0.008), h + 0.008],
    ];
    const handle = onHandle(
      [
        [0, 0],
        [0.027, 0],
        [0.027, 0.03],
        [0.045, 0.03],
        [0.045, 0.044],
        [0.038, 0.05],
        ...groove(0.12),
        ...groove(0.17),
        ...groove(0.22),
        [0.05, 0.33],
        [0.05, 0.366, 0.03],
        [0, 0.366],
      ],
      28,
      0.383,
    );

    // The results: three rising bars on a line that is held in the ring.
    const [line, floor, back, deep] = [-0.114, -0.15, -0.044, 0.04];
    const outline: Point[] = [
      [-0.236, floor],
      [0.236, floor],
      [0.236, line],
      [0.158, line],
      [0.158, 0.165],
      [0.072, 0.165],
      [0.072, line],
      [0.043, line],
      [0.043, 0.075],
      [-0.043, 0.075],
      [-0.043, line],
      [-0.072, line],
      [-0.072, -0.005],
      [-0.158, -0.005],
      [-0.158, line],
      [-0.236, line],
    ];
    const chart = slab(polygon(outline.map(([x, y]): Corner => [cx + x, cy + y])), deep - 0.018, edge("chamfer", 0.009)).translate(0, 0, back + deep / 2);

    // The glass: a lens bulging on both sides, its edge in the ring's seat.
    const [bulge, wide, band] = [1.5, 0.258, 0.012];
    const sweep = Math.asin(wide / bulge);
    const centre = bulge * Math.cos(sweep) - band / 2;
    const glass = lathe([...arc(0, -centre, bulge, Math.PI / 2, Math.PI / 2 - sweep), ...arc(0, centre, bulge, sweep - Math.PI / 2, -Math.PI / 2)], 64)
      .rotateX(Math.PI / 2)
      .translate(cx, cy, 0.032);

    return [
      { geometry: chart, dir: [0, 0, -1] },
      { geometry: merge([ring, socket]), dir: [-0.6, 0.6, 0.4] },
      { geometry: handle, dir: [1, -1, 0] },
      { geometry: glass, dir: [0, 0.2, 1], material: "glass" },
    ];
  },

  // Architectures: four different layers on standoffs: a foundation tray, a grid, a board of modules and a cap.
  layers: () => {
    const side = [0.8, 0.78, 0.76, 0.74];
    const corner = [0.1, 0.09, 0.08, 0.07];
    const thick = [0.078, 0.046, 0.05, 0.066];
    const gap = 0.07;
    const bottom = thick.map((_, k) => thick.slice(0, k).reduce((sum, t) => sum + t + gap, 0));
    const posts: Point[] = [-0.3, 0.3].flatMap((x) => [-0.3, 0.3].map((y): Point => [x, y]));
    /** A plate's outline, with a hole at each corner for the tenons of the standoffs under it. */
    const outline = (k: number, openings: Shape[] = []) => {
      const shape = roundedRect(side[k], side[k], corner[k]);
      if (k > 0) for (const [x, y] of posts) shape.holes.push(hole(disc(0.019, x, y)));
      for (const opening of openings) shape.holes.push(hole(opening));
      return shape;
    };
    /** Lays a slab on plate `k`, its middle `y` above the plate's underside. */
    const on = (k: number, geometry: BufferGeometry, y = thick[k] / 2) => laid(geometry).translate(0, bottom[k] + y, 0);
    /** The standoffs of plate `k`: a foot, a shaft, and a tenon that goes through the plate above and shows on top of it. */
    const standoffs = (k: number) =>
      posts.map(([x, y]) => {
        const through = gap + thick[k + 1] + 0.004;
        return lathe(
          fillet(
            [
              [0.04, -SUNK],
              [0.04, 0.008],
              [0.032, 0.015],
              [0.026, 0.015],
              [0.026, gap],
              [0.016, gap],
              [0.016, through - 0.004],
              [0.012, through],
              [0, through],
            ],
            false,
          ),
          12,
        ).translate(x, bottom[k] + thick[k], y);
      });

    const rail = roundedRect(0.765, 0.765, 0.0825);
    rail.holes.push(hole(roundedRect(0.7, 0.7, 0.05)));
    const foundation = [on(0, slab(outline(0), 0.05, edge("round", 0.014))), on(0, slab(rail, 0.008, edge("round", 0.005)), thick[0] + 0.005), ...standoffs(0)];

    const openings = [-0.18, 0, 0.18].flatMap((x) => [-0.18, 0, 0.18].map((y) => roundedRect(0.14, 0.14, 0, x, y)));
    const grid = [on(1, slab(outline(1, openings), 0.03, edge("chamfer", 0.008))), ...standoffs(1)];

    const modules = [tile(0.24, 0.24, -0.12, -0.09, 0, 0.03), tile(0.16, 0.34, 0.14, -0.04, 0, 0.022), tile(0.24, 0.1, -0.12, 0.13, 0, 0.03)];
    const board = [on(2, slab(outline(2), 0.03, edge("round", 0.01))), ...modules.map((block) => on(2, block, thick[2])), ...standoffs(2)];

    const cap = [on(3, slab(outline(3), 0.034, edge("round", 0.016))), on(3, slab(roundedRect(0.42, 0.42, 0.05), 0.004, edge("round", 0.006)), thick[3] + 0.004)];

    return [foundation, grid, board, cap].map((layer, k) => ({ geometry: merge(layer), dir: [0, k - 1.5, 0] as [number, number, number] }));
  },
};
