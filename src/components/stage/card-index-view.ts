import {
  type BufferGeometry,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Shape,
  Vector2,
  Vector3,
} from "three";
import { blackChromeMaterial, SHINE } from "@/components/hero/chrome-material";
import { cue } from "@/components/sound/sound";
import { AHEAD, angleOf, CARD, COUNT, DRUM, STEP, TALLER } from "./card-index-parts";
import { edge, hole, lathe, merge, polygon, roundedRect, slab, type Point } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * The SEO page's card index: sixty cards on a wheel between two knobs, in a
 * stand. One card is the page's own, in polished chrome and a little taller
 * than the rest. Turning the wheel lets the card at the top fall forward and
 * brings the next one up to be read, so the page's card, which starts low on
 * the front of the wheel, goes down, under, up the back and at last stands
 * open at the top.
 *
 * The page says how many cards are still ahead of its own and which of its
 * stations is being read; each station has its own place for the camera, which
 * goes once round the wheel over the length of the page. The view reports where
 * the page's card is on screen, so the page can mark it.
 */
export type CardIndexState = {
  /** The station being read, and how far to the next: 0, 1, 2 and the fractions between. */
  station: number;
  /** Cards still ahead of the page's own. */
  ahead: number;
  /** The view is a band across the screen (a short, wide box) rather than a tall column. */
  band: boolean;
  /** How far down the page the visitor is, in screens: the studio's reflections travel with it. */
  drift: number;
};

export type CardIndexMarks = {
  /** The top of the page's own card, in CSS pixels across the screen. */
  x: number;
  y: number;
  /** 1 where the card is on the side of the wheel the camera sees, 0 where the wheel hides it. */
  shown: number;
  /** Cards still ahead of it. */
  ahead: number;
};

export type CardIndexView = View & {
  set: (state: CardIndexState) => void;
  /** Called each frame with where the page's card is. */
  onMarks: (fn: ((marks: CardIndexMarks) => void) | null) => void;
};

const FOV = 22;
const TURN = Math.PI * 2;
const RAD = Math.PI / 180;
/** Tabs stand at one of these places across a card's top edge. */
const TABS = [-0.72, -0.36, 0, 0.36, 0.72];
/** A card's thickness. */
const THICK = 0.012;
/** How far a card is lit as bowing, in radians: forward at its top edge, and back at its two sides. */
const BOW = { forward: 0.2, sideways: 0.1 };
/** How far the page's card is drawn up out of the wheel at the end, and how it stands then, in degrees. */
const DRAWN = { out: 1.05, angle: -9 };

/** Where the camera stands for a station: round the wheel from its front, above its axle, what it looks at and what must fit. */
type Key = { yaw: number; pitch: number; aim: [x: number, y: number, z: number]; reach: [across: number, up: number] };

/**
 * The stations, in page order: the opening, the summary, what you get, the
 * four steps, the prices and the close. The camera goes once round the wheel
 * through them, staying on the side where the page's card is.
 */
const KEYS: Key[] = [
  { yaw: 32, pitch: 17, aim: [0, -0.1, 0], reach: [2.45, 2.4] },
  { yaw: 74, pitch: 7, aim: [0, -0.1, 0], reach: [2.25, 2.25] },
  { yaw: 106, pitch: 5, aim: [0, -0.15, 0], reach: [2.2, 2.2] },
  { yaw: 146, pitch: 26, aim: [0, 0.1, 0], reach: [2.25, 2.15] },
  { yaw: 200, pitch: 34, aim: [0, 0.35, 0], reach: [2.1, 2] },
  { yaw: 268, pitch: 28, aim: [0, 0.45, 0], reach: [2.05, 1.95] },
  { yaw: 330, pitch: 24, aim: [0, 0.55, 0], reach: [1.95, 1.85] },
  { yaw: 350, pitch: 36, aim: [0, 1.05, 0.1], reach: [1.5, 1.25] },
  { yaw: 374, pitch: 12, aim: [0, 0.62, 0], reach: [2.3, 2.75] },
];

const smooth = (t: number) => t * t * (3 - 2 * t);
/** A turned profile of [radius, along] points, laid along x. */
const turned = (profile: Point[], segments = 96) => lathe(profile, segments).rotateZ(-Math.PI / 2);

/**
 * A card: from the drum to its top edge, with a tab standing on that edge.
 * `lines` are slots cut through it, each [from, to, height up the card,
 * thickness]: the page's own card has them, the way a page has lines of text.
 *
 * A card is flat, but it is lit as thin sheet that bows a little, forward at
 * its top and back at its sides, so the studio's reflections run across it
 * rather than filling it with one grey.
 */
function card(tabAt: number, height: number, tabWidth = 0.36, lines: [from: number, to: number, at: number, thick: number][] = []): BufferGeometry {
  const half = CARD.width / 2;
  const top = height + CARD.tab;
  const [from, to] = [tabAt - tabWidth / 2, tabAt + tabWidth / 2];
  const outline = polygon([
    [-half, -0.03],
    [half, -0.03],
    [half, height, 0.07],
    [to + 0.05, height, 0.03],
    [to, top, 0.04],
    [from, top, 0.04],
    [from - 0.05, height, 0.03],
    [-half, height, 0.07],
  ]);
  for (const [start, end, at, thick] of lines) {
    outline.holes.push(hole(roundedRect(Math.abs(end - start), thick, thick * 0.3, (start + end) / 2, at)));
  }
  const g = slab(outline, THICK * 0.5, edge("round", THICK * 0.25));
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) {
    const forward = BOW.forward * MathUtils.clamp(p[i + 1] / height, 0, 1.1);
    const sideways = BOW.sideways * (p[i] / half);
    const [cf, sf] = [Math.cos(forward), Math.sin(forward)];
    const [cs, ss] = [Math.cos(sideways), Math.sin(sideways)];
    const y = n[i + 1] * cf - n[i + 2] * sf;
    const z = n[i + 1] * sf + n[i + 2] * cf;
    n[i + 1] = y;
    n[i + 2] = z * cs - n[i] * ss;
    n[i] = n[i] * cs + z * ss;
  }
  return g.translate(0, DRUM, 0);
}

/** What turns: the drum the cards stand on, its two flanges, and a knurled knob on each end of the axle. */
function buildWheel(): BufferGeometry {
  const drum = turned([
    [0, -1.08],
    [0.63, -1.08],
    [0.66, -1.05],
    [0.66, -1.035],
    [0.645, -1.014],
    [DRUM, -1.014],
    [DRUM, 1.014],
    [0.645, 1.014],
    [0.66, 1.035],
    [0.66, 1.05],
    [0.63, 1.08],
    [0, 1.08],
  ]);
  const grip = new Shape(
    Array.from({ length: 320 }, (_, i) => {
      const a = (i / 320) * TURN;
      const r = 0.3 + 0.009 * Math.cos(a * 40);
      return new Vector2(Math.cos(a) * r, Math.sin(a) * r);
    }),
  );
  const knobs = [-1, 1].flatMap((side) => [
    turned(
      [
        [0, 1.06],
        [0.09, 1.06],
        [0.09, 1.2],
        [0, 1.2],
      ],
      32,
    ).scale(side, 1, 1),
    slab(grip, 0.2, edge("round", 0.03))
      .rotateY(Math.PI / 2)
      .translate(side * 1.33, 0, 0),
    turned(
      [
        [0, 1.44],
        [0.2, 1.44],
        [0.2, 1.47],
        [0.17, 1.49],
        [0, 1.49],
      ],
      48,
    ).scale(side, 1, 1),
  ]);
  // A mirrored solid is inside out until its faces are wound the other way.
  return merge([drum, ...knobs.map((part) => rewind(part))]);
}

/** Wind every face that a mirror turned inside out the right way round again. */
function rewind(geometry: BufferGeometry): BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i];
    const uy = p[i + 4] - p[i + 1];
    const uz = p[i + 5] - p[i + 2];
    const vx = p[i + 6] - p[i];
    const vy = p[i + 7] - p[i + 1];
    const vz = p[i + 8] - p[i + 2];
    const facing = (uy * vz - uz * vy) * n[i] + (uz * vx - ux * vz) * n[i + 1] + (ux * vy - uy * vx) * n[i + 2];
    if (facing >= 0) continue;
    for (const array of [p, n]) {
      for (let c = 0; c < 3; c += 1) {
        const keep = array[i + 3 + c];
        array[i + 3 + c] = array[i + 6 + c];
        array[i + 6 + c] = keep;
      }
    }
  }
  return g;
}

/** What stands still: an open A at each end of the axle. */
function buildStand(): BufferGeometry {
  const side = polygon([
    [-0.85, -2],
    [0.85, -2],
    [0.17, 0.2, 0.15],
    [-0.17, 0.2, 0.15],
  ]);
  side.holes.push(
    hole(
      polygon([
        [-0.6, -1.84, 0.05],
        [0.6, -1.84, 0.05],
        [0.2, -0.42, 0.06],
        [-0.2, -0.42, 0.06],
      ]),
    ),
  );
  return merge(
    [-1, 1].map((end) =>
      slab(side, 0.034, edge("chamfer", 0.008))
        .rotateY(Math.PI / 2)
        .translate(end * 1.145, 0, 0),
    ),
  );
}

export function cardIndexView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  // The camera starts on the side of the wheel that is towards the page's words.
  const way = rtl ? 1 : -1;
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 1, 200);

    const chrome = tools.chrome();
    const steel = tools.chrome({ color: "#6c6c6c", roughness: 0.12 });
    const polished = tools.chrome({ shine: SHINE.lit });
    const dark = blackChromeMaterial(tools.environment) as MeshStandardMaterial;

    const wheelGeometry = buildWheel();
    const wheel = new Mesh(wheelGeometry, chrome);
    const standGeometry = buildStand();
    const stand = new Mesh(standGeometry, chrome);
    const footGeometry = slab(roundedRect(2.75, 2.1, 0.2), 0.03, edge("round", 0.02))
      .rotateX(Math.PI / 2)
      .translate(0, -2.035, 0);
    const foot = new Mesh(footGeometry, dark);
    const machine = new Group();
    machine.add(wheel, stand, foot);
    scene.add(machine);

    // The cards: one run of instances for each place a tab can stand, and the page's own card by itself.
    const others = Array.from({ length: COUNT }, (_, i) => i).filter((i) => i !== AHEAD);
    const runs = TABS.map((at, v) => {
      const geometry = card(at, CARD.height);
      const members = others.filter((i) => i % TABS.length === v);
      const mesh = new InstancedMesh(geometry, steel, members.length);
      mesh.frustumCulled = false;
      machine.add(mesh);
      return { geometry, mesh, members };
    });
    // The page's card: a wide tab, and a heading and lines cut through it, starting from the side a line of the page starts.
    const tall = CARD.height + TALLER;
    const start = rtl ? 1 : -1;
    const line = (length: number, at: number, thick = 0.04): [number, number, number, number] => [start * 0.78, start * (0.78 - length), tall - at, thick];
    const ownGeometry = card(0, tall, 0.62, [line(0.95, 0.3, 0.1), line(1.56, 0.52), line(1.4, 0.65), line(1.5, 0.78), line(1.1, 0.91)]);
    const own = new Mesh(ownGeometry, polished);
    machine.add(own);

    // ——— State ———
    let want: CardIndexState = { station: 0, ahead: AHEAD, band: false, drift: 0 };
    let fresh = true;
    let station = 0;
    let ahead = AHEAD;
    let placed = Infinity;
    let counted = AHEAD;
    let ticked = 0;
    let band = 0;
    let travelling = false;
    let report: ((marks: CardIndexMarks) => void) | null = null;
    const marks: CardIndexMarks = { x: 0, y: 0, shown: 0, ahead: AHEAD };
    const studio: [number, number] = [0.16, 0.5];
    const lean = { x: 0, y: 0 };
    const matrix = new Matrix4();
    const aim = new Vector3();
    const dir = new Vector3();
    const tab = new Vector3();
    const last = { yaw: 0, pitch: 0, distance: 0 };

    const update: View["update"] = ({ time, dt, width, height, pointer, rect, calm }) => {
      const snap = calm || fresh;
      station += (want.station - station) * (snap ? 1 : 1 - Math.exp(-3.4 * dt));
      ahead += (want.ahead - ahead) * (snap ? 1 : 1 - Math.exp(-7 * dt));
      band += ((want.band ? 1 : 0) - band) * (snap ? 1 : 1 - Math.exp(-5 * dt));

      // ——— The wheel ———
      const turnedBy = AHEAD - ahead;
      const drawn = smooth(MathUtils.clamp(station - (KEYS.length - 1.6), 0, 1));
      if (Math.abs(turnedBy - placed) > 1e-4) {
        placed = turnedBy;
        wheel.rotation.x = turnedBy * STEP * RAD;
        for (const run of runs) {
          run.members.forEach((i, id) => {
            run.mesh.setMatrixAt(id, matrix.makeRotationX(angleOf(i - turnedBy) * RAD));
          });
          run.mesh.instanceMatrix.needsUpdate = true;
        }
        // A card going over the top is heard, though not every one when they go by quickly.
        const whole = Math.round(ahead);
        if (whole !== counted) {
          counted = whole;
          if (!fresh && time - ticked > 0.07) {
            ticked = time;
            cue("tick");
          }
        }
      }
      // The page's card stands where the wheel has it and, at the end, is drawn up out of the wheel.
      const angle = MathUtils.lerp(angleOf(ahead), DRAWN.angle, drawn) * RAD;
      const out = DRAWN.out * drawn;
      own.rotation.x = angle;
      own.position.set(0, Math.cos(angle) * out, Math.sin(angle) * out);

      // ——— The camera ———
      const at = MathUtils.clamp(station, 0, KEYS.length - 1);
      const from = KEYS[Math.floor(at)];
      const to = KEYS[Math.min(KEYS.length - 1, Math.floor(at) + 1)];
      // It holds at a station for the first part of the way to the next, then travels.
      const t = smooth(MathUtils.clamp((at - Math.floor(at) - 0.2) / 0.8, 0, 1));
      const over = !calm && Math.abs(pointer.x) < 1.1 && Math.abs(pointer.y) < 1.1;
      const k = snap ? 1 : 1 - Math.exp(-3 * dt);
      lean.x += ((over ? pointer.x : 0) - lean.x) * k;
      lean.y += ((over ? pointer.y : 0) - lean.y) * k;
      const yaw = MathUtils.lerp(from.yaw, to.yaw, t) * RAD + lean.x * 0.07;
      const pitch = MathUtils.lerp(from.pitch, to.pitch, t) * RAD - lean.y * 0.04;
      dir.set(way * Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      // In a band there is less height: the stand's feet are left below it.
      aim.set(
        way * MathUtils.lerp(from.aim[0], to.aim[0], t),
        MathUtils.lerp(from.aim[1], to.aim[1], t) + band * 0.22,
        MathUtils.lerp(from.aim[2], to.aim[2], t),
      );
      const across = MathUtils.lerp(from.reach[0], to.reach[0], t);
      const up = MathUtils.lerp(from.reach[1], to.reach[1], t) * MathUtils.lerp(1, 0.86, band);
      const aspect = width / height;
      const half = Math.tan((FOV / 2) * RAD);
      const distance = Math.max(up / half, across / (half * aspect));
      camera.position.copy(aim).addScaledVector(dir, distance);
      camera.lookAt(aim);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      // Sharp while the camera moves: blended with the last frame, every edge would leave an echo.
      travelling = Math.abs(yaw - last.yaw) + Math.abs(pitch - last.pitch) + Math.abs(distance - last.distance) * 0.05 > 0.0015;
      last.yaw = yaw;
      last.pitch = pitch;
      last.distance = distance;
      // The studio turns as the page goes by, so the reflections travel over the cards.
      studio[1] = 0.5 + want.drift * 0.22;

      fresh = false;
      if (!report) return;
      const radius = DRUM + CARD.height + TALLER + CARD.tab * 0.5 + out;
      tab.set(0, Math.cos(angle) * radius, Math.sin(angle) * radius);
      // Seen where its top is on the camera's side of the wheel, and from the front once it is the open card or just behind it.
      const facing = (tab.y * dir.y + tab.z * dir.z) / radius;
      const open = (1 - MathUtils.clamp((ahead - 0.4) / 2.4, 0, 1)) * MathUtils.clamp(dir.z * 3, 0, 1);
      marks.shown = smooth(Math.max(MathUtils.clamp((facing + 0.12) / 0.3, 0, 1), open));
      tab.project(camera);
      marks.x = rect.left + (tab.x * 0.5 + 0.5) * width;
      marks.y = rect.top + (-tab.y * 0.5 + 0.5) * height;
      marks.ahead = ahead;
      report(marks);
    };

    return {
      scene,
      camera,
      update,
      studio,
      travelling: () => travelling,
      set: (state) => {
        want = state;
      },
      onMarks: (fn) => {
        report = fn;
      },
      dispose: () => {
        wheelGeometry.dispose();
        standGeometry.dispose();
        footGeometry.dispose();
        ownGeometry.dispose();
        for (const run of runs) {
          run.geometry.dispose();
          run.mesh.dispose();
        }
        for (const material of [chrome, steel, polished, dark]) material.dispose();
      },
    } satisfies CardIndexView;
  };
}
