import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineDashedMaterial,
  LineLoop,
  MathUtils,
  Mesh,
  type MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
} from "three";
import { inkMaterial } from "@/components/hero/chrome-material";
import { cue } from "@/components/sound/sound";
import { COUNT, FIELD, MAST, PHONES, reachOf, standing } from "./mast-parts";
import { edge, lathe, merge, roundedRect, slab } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * The SEO page's scene: a transmitting mast in a field of phones. The phones
 * lie face down on the ground, each its own way; the mast's signal goes out
 * over the ground in rings, and a phone it reaches stands up and turns to face
 * the mast. How far the signal carries is the page's to say: it grows as the
 * page is read, until every phone in the field is standing.
 *
 * The mast starts out of true (its aerials askew, its dishes hanging) and is
 * set straight while the page's steps are read. Each of the page's stations
 * has its own place for the camera, which goes once round the mast over the
 * length of the page. The view reports where the top of the mast is on screen,
 * so the page can name it.
 */
export type MastState = {
  /** The station being read, and how far to the next: 0, 1, 2 and the fractions between. */
  station: number;
  /** How strong the signal is, 0 to 1: at 1 it reaches the whole field. */
  signal: number;
  /** The view is a band across the screen (a short, wide box) rather than a tall column. */
  band: boolean;
  /** How far down the page the visitor is, in screens: the studio's reflections travel with it. */
  drift: number;
};

export type MastMarks = {
  /** The top of the mast, in CSS pixels across the screen. */
  x: number;
  y: number;
  /** 1 while it is inside the view. */
  shown: number;
};

export type MastView = View & {
  set: (state: MastState) => void;
  /** Called each frame with where the top of the mast is. */
  onMarks: (fn: ((marks: MastMarks) => void) | null) => void;
};

const FOV = 24;
const TURN = Math.PI * 2;
const RAD = Math.PI / 180;
/** Rings going out over the ground at once, and how long one takes to reach the end of the signal, in seconds. */
const RINGS = 5;
const TRAVEL = 4.2;
/** The stations between which the mast is set straight. */
const TRUED = [3.5, 4.45];

/** Where the camera stands for a station: round the mast, above the ground, what it looks at and what must fit. */
type Key = { yaw: number; pitch: number; aim: [x: number, y: number, z: number]; reach: [across: number, up: number] };

/**
 * The stations, in page order: the opening, the summary, what you get, the
 * four steps (a survey from overhead, the aerials set straight, the signal
 * going out, the whole field), the prices and the close.
 */
const KEYS: Key[] = [
  { yaw: 28, pitch: 17, aim: [0, 1.55, 0], reach: [2.9, 2.4] },
  { yaw: 66, pitch: 6, aim: [0, 2.1, 0], reach: [1.9, 1.95] },
  { yaw: 118, pitch: 33, aim: [0, 0.9, 0], reach: [3.6, 2.7] },
  { yaw: 180, pitch: 80, aim: [0, 0, 0], reach: [4.9, 4.9] },
  { yaw: 214, pitch: 8, aim: [0, 2.5, 0], reach: [1.3, 1.3] },
  { yaw: 278, pitch: 24, aim: [0, 1, 0], reach: [4.3, 2.9] },
  { yaw: 330, pitch: 46, aim: [0, 0.4, 0], reach: [5, 3.7] },
  { yaw: 350, pitch: 10, aim: [0, 1.7, 0], reach: [3.1, 2.3] },
  { yaw: 388, pitch: 19, aim: [0, 1.45, 0], reach: [3.9, 2.6] },
];

/** The aerials: which tier, which way round the mast, and how far out of true each starts (turned, tipped and rolled, in radians). */
const AERIALS: { tier: number; round: number; off: [turn: number, tip: number, roll: number] }[] = [
  { tier: 0, round: 0, off: [0.6, 0.35, 0.2] },
  { tier: 0, round: 120, off: [-0.45, -0.2, -0.3] },
  { tier: 0, round: 240, off: [0.35, 0.5, 0.15] },
  { tier: 1, round: 60, off: [-0.7, 0.25, -0.2] },
  { tier: 1, round: 180, off: [0.5, -0.3, 0.35] },
  { tier: 1, round: 300, off: [-0.3, 0.4, -0.15] },
];
/** Each tier's height up the mast, and its aerials' length and width. */
const TIERS = [
  { at: 2.85, length: 0.86, width: 0.27 },
  { at: 2, length: 0.66, width: 0.23 },
];
/** How far out from the mast's middle the aerials hang, and the rings they hang from reach. */
const ARM = 0.44;
/** The dishes: how high, which way they point, and how far each hangs to start with. */
const DISHES = [
  { at: 1.32, round: 35, hang: 0.55 },
  { at: 0.82, round: 205, hang: -0.4 },
];

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * A plate lit as thin sheet that bows a little, back at its ends and its sides,
 * so the studio's reflections run across it rather than filling it with one grey.
 */
function bowed(g: BufferGeometry, halfWidth: number, halfHeight: number, amount: number): BufferGeometry {
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) {
    const up = -amount * (p[i + 1] / halfHeight);
    const side = amount * 0.6 * (p[i] / halfWidth);
    const [cu, su] = [Math.cos(up), Math.sin(up)];
    const [cs, ss] = [Math.cos(side), Math.sin(side)];
    const y = n[i + 1] * cu - n[i + 2] * su;
    const z = n[i + 1] * su + n[i + 2] * cu;
    n[i + 1] = y;
    n[i + 2] = z * cs - n[i] * ss;
    n[i] = n[i] * cs + z * ss;
  }
  return g;
}

/** What stands still: the pole, the rings its aerials hang from, the rod and the ball at its top. */
function buildPole(): BufferGeometry {
  const pole = lathe(
    [
      [0, 0.5],
      [0.2, 0.5],
      [0.17, 1],
      [0.215, 1],
      [0.215, 1.07],
      [0.165, 1.07],
      [0.14, 2],
      [0.18, 2],
      [0.18, 2.07],
      [0.135, 2.07],
      [0.105, 3.2],
      [0.05, 3.28],
      [0.02, 3.31],
      [0.02, MAST - 0.05],
      [0, MAST - 0.05],
    ],
    64,
  );
  const collars = TIERS.flatMap(({ at, length }) =>
    [at - length * 0.3, at + length * 0.3].map((y) =>
      lathe(
        // Sloped underneath and rounded at its rim, so it is not one flat mirror.
        [
          [0.1, y - 0.075],
          [ARM - 0.09, y - 0.018],
          [ARM - 0.055, y - 0.008],
          [ARM - 0.05, y + 0.006],
          [ARM - 0.07, y + 0.018],
          [0.1, y + 0.03],
          [0.1, y - 0.075],
        ],
        64,
      ),
    ),
  );
  return merge([pole, ...collars, new SphereGeometry(0.06, 32, 20).translate(0, MAST, 0)]);
}

export function mastView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  // The camera starts on the side of the mast that is towards the page's words.
  const way = rtl ? 1 : -1;
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 1, 200);

    const chrome = tools.chrome();
    const ground = inkMaterial(tools.environment, { color: "#0c0c0c", roughness: 0.9, shine: 0.3 }) as MeshStandardMaterial;
    const plate = tools.chrome();

    // ——— The mast ———
    const poleGeometry = buildPole();
    // The foot: a rim on the ground, flaring up into the pole the way a bell does.
    const footGeometry = lathe(
      [
        [0, 0],
        [0.95, 0],
        [0.95, 0.035],
        [0.92, 0.06],
        ...Array.from({ length: 13 }, (_, i): [number, number] => {
          const t = i / 12;
          return [0.2 + 0.7 * Math.pow(1 - t, 2.3), 0.06 + 0.5 * t];
        }),
        [0, 0.56],
      ],
      96,
    );
    // The ground the field lies on: a dark disc, a little wider than the field.
    const groundGeometry = lathe(
      [
        [0, -0.05],
        [FIELD + 0.6, -0.05],
        [FIELD + 0.62, -0.03],
        [FIELD + 0.62, -0.012],
        [FIELD + 0.6, 0],
        [0, 0],
      ],
      128,
    );
    const mast = new Group();
    mast.add(new Mesh(poleGeometry, chrome), new Mesh(footGeometry, chrome), new Mesh(groundGeometry, ground));
    scene.add(mast);

    const aerialGeometries = TIERS.map(({ length, width }) =>
      bowed(slab(roundedRect(width, length, 0.07), 0.03, edge("round", 0.014)), width / 2, length / 2, 0.16),
    );
    const aerials = AERIALS.map(({ tier, round, off }) => {
      // The arm turns with the mast's side; the aerial on it is what goes out of true.
      const arm = new Group();
      arm.rotation.y = round * RAD;
      const aerial = new Mesh(aerialGeometries[tier], plate);
      aerial.position.set(0, TIERS[tier].at, ARM);
      arm.add(aerial);
      mast.add(arm);
      return { aerial, off };
    });
    const dishGeometry = lathe(
      [
        [0, 0],
        [0.3, 0],
        [0.33, 0.03],
        [0.33, 0.15],
        [0.29, 0.19],
        [0.2, 0.245],
        [0.1, 0.275],
        [0, 0.285],
      ],
      64,
    ).rotateX(Math.PI / 2);
    const dishes = DISHES.map(({ at, round, hang }) => {
      const arm = new Group();
      arm.rotation.y = round * RAD;
      const dish = new Mesh(dishGeometry, chrome);
      dish.position.set(0, at, 0.15);
      arm.add(dish);
      mast.add(arm);
      return { dish, hang };
    });

    // ——— The phones ———
    const phoneGeometry = bowed(slab(roundedRect(0.32, 0.6, 0.06), 0.012, edge("round", 0.007)), 0.16, 0.3, 0.2).translate(0, 0.3, 0);
    const phones = new InstancedMesh(phoneGeometry, plate, COUNT);
    phones.frustumCulled = false;
    scene.add(phones);
    const asleep = new Color("#474747");
    const awake = new Color("#ffffff");
    const tint = new Color();
    const hand = new Object3D();

    // ——— The signal: rings going out over the ground, the line where it ends, and the pulse round the aerials ———
    const circle = new BufferGeometry();
    circle.setAttribute(
      "position",
      new Float32BufferAttribute(
        Array.from({ length: 160 }, (_, i) => [Math.sin((i / 160) * TURN), 0, Math.cos((i / 160) * TURN)]).flat(),
        3,
      ),
    );
    const rings = Array.from({ length: RINGS }, () => {
      const material = new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
      const ring = new LineLoop(circle, material);
      ring.position.y = 0.012;
      scene.add(ring);
      return { ring, material };
    });
    const pulses = Array.from({ length: 3 }, () => {
      const material = new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
      const ring = new LineLoop(circle, material);
      scene.add(ring);
      return { ring, material };
    });
    const edgeMaterial = new LineDashedMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, dashSize: 0.09, gapSize: 0.07 });
    const edgeLine = new LineLoop(circle, edgeMaterial);
    edgeLine.computeLineDistances();
    edgeLine.position.y = 0.012;
    scene.add(edgeLine);

    // ——— State ———
    let want: MastState = { station: 0, signal: 0, band: false, drift: 0 };
    let fresh = true;
    let station = 0;
    let signal = 0;
    let placed = Infinity;
    let up = 0;
    let ticked = 0;
    let band = 0;
    let clock = 0;
    let travelling = false;
    let report: ((marks: MastMarks) => void) | null = null;
    const marks: MastMarks = { x: 0, y: 0, shown: 0 };
    const studio: [number, number] = [0.16, 0.5];
    const lean = { x: 0, y: 0 };
    const aim = new Vector3();
    const dir = new Vector3();
    const tip = new Vector3();
    const last = { yaw: 0, pitch: 0, distance: 0 };

    const update: View["update"] = ({ time, dt, width, height, pointer, rect, calm }) => {
      const snap = calm || fresh;
      station += (want.station - station) * (snap ? 1 : 1 - Math.exp(-3.4 * dt));
      signal += (want.signal - signal) * (snap ? 1 : 1 - Math.exp(-5 * dt));
      band += ((want.band ? 1 : 0) - band) * (snap ? 1 : 1 - Math.exp(-5 * dt));
      if (!calm) clock += dt;

      // ——— The mast: out of true until the steps set it straight ———
      const out = 0.7 * (1 - smooth(MathUtils.clamp((station - TRUED[0]) / (TRUED[1] - TRUED[0]), 0, 1)));
      for (const { aerial, off } of aerials) aerial.rotation.set(0.09 + off[1] * out, off[0] * out, off[2] * out);
      for (const { dish, hang } of dishes) dish.rotation.set(hang * out, hang * 0.6 * out, 0);

      // ——— The phones: those the signal has reached stand and face the mast ———
      const reach = reachOf(signal);
      if (Math.abs(reach - placed) > 1e-4) {
        placed = reach;
        let standingNow = 0;
        PHONES.forEach((phone, i) => {
          const a = smooth(standing(phone, reach));
          if (a >= 0.5) standingNow += 1;
          const facing = Math.atan2(-phone.x, -phone.z);
          // The short way round from how it lies to facing the mast.
          const turn = phone.lying + MathUtils.euclideanModulo(facing - phone.lying + Math.PI, TURN) - Math.PI;
          hand.position.set(phone.x, 0.012, phone.z);
          hand.rotation.set(MathUtils.lerp(Math.PI / 2 - 0.03, -0.15, a), MathUtils.lerp(phone.lying, turn, a), 0, "YXZ");
          hand.updateMatrix();
          phones.setMatrixAt(i, hand.matrix);
          phones.setColorAt(i, tint.copy(asleep).lerp(awake, a));
        });
        phones.instanceMatrix.needsUpdate = true;
        if (phones.instanceColor) phones.instanceColor.needsUpdate = true;
        // A phone standing up is heard, though not every one when they go quickly.
        if (standingNow !== up) {
          if (!fresh && standingNow > up && time - ticked > 0.09) {
            ticked = time;
            cue("tick");
          }
          up = standingNow;
        }
      }

      // ——— The signal ———
      rings.forEach(({ ring, material }, j) => {
        const along = (clock / TRAVEL + j / RINGS) % 1;
        ring.scale.setScalar(0.95 + along * (reach - 0.95));
        // It leaves the mast faint, is plain on its way and is spent where the signal ends.
        material.opacity = 0.5 * Math.min(1, along * 7) * Math.pow(1 - along, 0.7);
      });
      pulses.forEach(({ ring, material }, j) => {
        const along = (clock / (TRAVEL * 0.3) + j / pulses.length) % 1;
        ring.scale.setScalar(0.5 + along * 1.2);
        ring.position.y = TIERS[0].at;
        material.opacity = 0.55 * (1 - out) * Math.min(1, along * 6) * (1 - along);
      });
      edgeLine.scale.setScalar(reach);
      edgeMaterial.scale = reach;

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
      const pitch = Math.min(88 * RAD, MathUtils.lerp(from.pitch, to.pitch, t) * RAD - lean.y * 0.04);
      dir.set(way * Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      aim.set(way * MathUtils.lerp(from.aim[0], to.aim[0], t), MathUtils.lerp(from.aim[1], to.aim[1], t), MathUtils.lerp(from.aim[2], to.aim[2], t));
      const across = MathUtils.lerp(from.reach[0], to.reach[0], t);
      // In a band the view is short and its top edge carries the page's readouts: the mast is given more room above it.
      const tall = MathUtils.lerp(from.reach[1], to.reach[1], t) * (1 + 0.12 * band);
      const aspect = width / height;
      const half = Math.tan((FOV / 2) * RAD);
      const distance = Math.max(tall / half, across / (half * aspect));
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
      // The studio turns as the page goes by, so the reflections travel over the metal.
      studio[1] = 0.5 + want.drift * 0.22;

      fresh = false;
      if (!report) return;
      tip.set(0, MAST + 0.06, 0).project(camera);
      marks.x = rect.left + (tip.x * 0.5 + 0.5) * width;
      marks.y = rect.top + (-tip.y * 0.5 + 0.5) * height;
      marks.shown = Math.abs(tip.x) < 0.94 && tip.y < 0.9 && tip.y > -0.94 ? 1 : 0;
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
        for (const geometry of [poleGeometry, footGeometry, groundGeometry, dishGeometry, phoneGeometry, circle, ...aerialGeometries]) geometry.dispose();
        phones.dispose();
        for (const material of [chrome, ground, plate, edgeMaterial, ...rings.map((r) => r.material), ...pulses.map((p) => p.material)]) material.dispose();
      },
    } satisfies MastView;
  };
}
