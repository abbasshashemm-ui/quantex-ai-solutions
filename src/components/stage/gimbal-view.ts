import {
  type BufferGeometry,
  CylinderGeometry,
  Group,
  type Material,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { gunmetalMaterial } from "@/components/hero/chrome-material";
import { cue } from "@/components/sound/sound";
import { lathe, merge, type Point } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * The System Design page's gimbal. A chrome ball, the business, rests in a
 * dish. The dish hangs in two rings, and the rings in a yoke that a joint on
 * the stand holds at an angle: what changes under a business as it grows.
 *
 * To begin with both rings are locked, so the dish tips with the yoke and the
 * ball lies against its rim. The page's plan frees the first ring, then the
 * second, and the dish hangs level with the ball in its middle; then more
 * load lands on it and it stays level. A trial weight is hung on the dish
 * before the plan, when it drags everything further over, and again after it,
 * when the dish dips and holds. At the close the yoke moves with the pointer
 * (or the page), and the dish does not.
 *
 * Built for a page read from left to right; for one read from right to left
 * the yoke leans the other way and the weight hangs on the other side.
 */

/** How high the joint is on the stand, how far above it the rings' middle is, and the sizes of the yoke, the rings, the dish and the ball. */
const JOINT = 0.62;
const YOKE = 0.92;
const HIGH = YOKE + 0.2;
const OUTER = 0.8;
const INNER = 0.64;
const DISH = 0.47;
const DEEP = 0.09;
const BALL = 0.12;
/** The two more that land when the plan scales: where on the dish, and how large. */
const MORE: [x: number, z: number, r: number][] = [
  [0.23, -0.1, 0.09],
  [-0.15, -0.2, 0.075],
];
/** How the joint was left: over to one side, and forward. Radians. */
const LEFT = { roll: 0.26, pitch: 0.17 };
/** How much further the trial weight drags the joint, and how far it dips the dish once the rings are free. */
const SAG = 0.07;
const DIP = 0.05;
/** How hard the slope pulls the ball, how hard the dish's curve holds it, and how far it can go before the rim. */
const PULL = 26;
const HOLD = 14;
const REACH = DISH - BALL - 0.03;

const FOV = 13;
/**
 * How the gimbal is seen: along the foot of a narrow page, or in a column of its own. Degrees round and over,
 * the room left round it in pixels (sides, top, bottom), and whether the stand is in the picture: in a band
 * there is no height for it, and the gimbal rises from the foot of the screen at its joint.
 */
const SEEN = {
  band: { yaw: 24, pitch: 13, room: [12, 26, 4], stand: false },
  side: { yaw: 24, pitch: 16, room: [30, 64, 56], stand: true },
} as const;
export type GimbalLayout = keyof typeof SEEN;

/** How far the page has got: opening, reviewed, on trial, planned, agreed, closed. */
export type GimbalLevel = 0 | 1 | 2 | 3 | 4 | 5;
const MOVES = ["trial", "first", "second", "more", "retrial"] as const;
export type GimbalMove = (typeof MOVES)[number];
/** How long each move takes with what it sets swinging, in seconds. */
const TAKES: Record<GimbalMove, number> = { trial: 1.3, first: 1.9, second: 1.9, more: 1.5, retrial: 1.6 };
const wanted = (move: GimbalMove, level: GimbalLevel) => ((move === "trial" ? level === 2 : move === "retrial" ? level === 4 : level >= 3) ? 1 : 0);

export type GimbalPart = "ball" | "joint" | "first" | "second" | "dish" | "trial";
export type GimbalMarks = {
  /** One unit of the gimbal, in CSS pixels. */
  unit: number;
  /** How much of the trial weight is there, 0 to 1. */
  trial: number;
  /** Where each label goes, in CSS pixels across and down the screen. */
  at: Record<GimbalPart, { x: number; y: number }>;
};

export type GimbalView = View & {
  setLayout: (layout: GimbalLayout) => void;
  /** How far the page has got. `now` puts the gimbal there without the moves. */
  setLevel: (level: GimbalLevel, now?: boolean) => void;
  /** How far down the page is, in screens: at the close the yoke moves with it where there is no pointer. */
  setDrift: (screens: number) => void;
  /** Called when the labels' places change. */
  onMarks: (fn: ((marks: GimbalMarks) => void) | null) => void;
  /** Called with each move as it is finished or undone. */
  onDone: (fn: ((move: GimbalMove, done: boolean) => void) | null) => void;
};

const inOut = (t: number) => t * t * (3 - 2 * t);

/** A value on a spring: it goes to its target, and swings about it on the way if the damping is light. */
type Spring = { at: number; speed: number };
const pull = (spring: Spring, target: number, stiff: number, damp: number, dt: number) => {
  spring.speed += (-stiff * (spring.at - target) - damp * spring.speed) * dt;
  spring.at += spring.speed * dt;
};

/** A thumb screw with a bar through its head, lying along x: its head towards +x. */
const screw = () =>
  merge([
    new CylinderGeometry(0.052, 0.052, 0.05, 28).rotateZ(Math.PI / 2),
    new CylinderGeometry(0.011, 0.011, 0.19, 12).translate(0.012, 0, 0),
    new CylinderGeometry(0.02, 0.02, 0.07, 16).rotateZ(Math.PI / 2).translate(-0.05, 0, 0),
  ]);

export function gimbalView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  const way = rtl ? -1 : 1;

  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 1, 200);
    const chrome = tools.chrome();
    const satin = tools.chrome({ roughness: 0.3, color: "#bdbdbd" });
    const steel = gunmetalMaterial(tools.environment, { color: "#4c4c4c", roughness: 0.3 });
    const made: BufferGeometry[] = [];
    const used: Material[] = [chrome, satin, steel];
    const add = (geometry: BufferGeometry, material: Material, to: Group | Scene = scene) => {
      made.push(geometry);
      const mesh = new Mesh(geometry, material);
      to.add(mesh);
      return mesh;
    };

    // ——— The stand: a foot, a column, and the joint the rest is carried on ———
    add(
      lathe([
        [0, 0],
        [0.54, 0],
        [0.56, 0.025],
        [0.48, 0.05],
        [0.16, 0.09],
        [0.07, 0.16],
        [0.055, JOINT - 0.06],
        [0, JOINT - 0.06],
      ]),
      chrome,
    );
    add(new SphereGeometry(0.085, 40, 28).translate(0, JOINT, 0), steel);

    // ——— The yoke: a half ring on a stem, held at whatever angle the joint is left at ———
    const yoke = new Group();
    yoke.position.set(0, JOINT, 0);
    yoke.rotation.order = "ZXY";
    scene.add(yoke);
    add(
      merge([
        new TorusGeometry(YOKE, 0.036, 20, 96, Math.PI).rotateZ(Math.PI).translate(0, HIGH, 0),
        new CylinderGeometry(0.04, 0.05, HIGH - YOKE, 24).translate(0, (HIGH - YOKE) / 2, 0),
      ]),
      chrome,
      yoke,
    );
    // The first joint's two screws, through the yoke's tips.
    const firstScrews = [-1, 1].map((side) => {
      const mesh = add(screw().rotateY(side < 0 ? Math.PI : 0), steel, yoke);
      mesh.position.set(side * (YOKE + 0.065), HIGH, 0);
      return { mesh, side };
    });

    // ——— The outer ring: turns in the yoke about the line through its tips ———
    const outer = new Group();
    outer.position.set(0, HIGH, 0);
    yoke.add(outer);
    add(
      merge([
        new TorusGeometry(OUTER, 0.032, 20, 120).rotateX(Math.PI / 2),
        ...[-1, 1].map((side) => new CylinderGeometry(0.024, 0.024, YOKE - OUTER + 0.06, 20).rotateZ(Math.PI / 2).translate((side * (YOKE + OUTER)) / 2, 0, 0)),
      ]),
      chrome,
      outer,
    );
    // The second joint's two screws, through the outer ring.
    const secondScrews = [-1, 1].map((side) => {
      const mesh = add(screw().rotateY(side < 0 ? Math.PI / 2 : -Math.PI / 2), steel, outer);
      mesh.position.set(0, 0, side * (OUTER + 0.06));
      return { mesh, side };
    });

    // ——— The inner ring and the dish it carries, with the weight under the dish that brings it level ———
    const inner = new Group();
    outer.add(inner);
    const bowl = (r: number) => -DEEP + DEEP * (r / DISH) ** 2;
    const top: Point[] = [0, 0.16, 0.3, 0.4, DISH].map((r) => [r, bowl(r)]);
    add(
      merge([
        new TorusGeometry(INNER, 0.03, 20, 120).rotateX(Math.PI / 2),
        ...[-1, 1].map((side) =>
          new CylinderGeometry(0.022, 0.022, OUTER - INNER + 0.05, 20).rotateX(Math.PI / 2).translate(0, 0, (side * (OUTER + INNER)) / 2),
        ),
        // Four arms from the ring to the dish.
        ...[0, 1, 2, 3].map((i) =>
          new CylinderGeometry(0.014, 0.014, INNER - DISH + 0.02, 12)
            .rotateZ(Math.PI / 2)
            .translate((INNER + DISH) / 2, 0.004, 0)
            .rotateY((i * Math.PI) / 2 + Math.PI / 4),
        ),
      ]),
      chrome,
      inner,
    );
    add(lathe([...top, [DISH + 0.012, 0.014], [DISH + 0.012, -0.004], ...top.map(([r, y]): Point => [r, y - 0.018]).reverse()]), satin, inner);
    add(
      lathe([
        [0, -DEEP - 0.018],
        [0.016, -DEEP - 0.018],
        [0.016, -0.34],
        [0.08, -0.38],
        [0.08, -0.49],
        [0, -0.59],
      ]),
      steel,
      inner,
    );

    // ——— The load: the business, and the two more that the plan makes room for ———
    const ball = add(new SphereGeometry(BALL, 48, 32), chrome, inner);
    const more = MORE.map(([x, z, r]) => {
      const mesh = add(new SphereGeometry(r, 40, 28), chrome, inner);
      mesh.visible = false;
      return { mesh, x, z, r };
    });

    // ——— The trial weight: hung on the dish's ring by a wire, on the side that is already low ———
    const weight = new Group();
    scene.add(weight);
    weight.visible = false;
    add(
      merge([
        new CylinderGeometry(0.006, 0.006, 0.2, 8).translate(0, -0.1, 0),
        lathe([
          [0, -0.2],
          [0.022, -0.2],
          [0.028, -0.225],
          [0.07, -0.235],
          [0.075, -0.25],
          [0.075, -0.34],
          [0.065, -0.35],
          [0, -0.35],
        ]),
      ]),
      steel,
      weight,
    );
    const hook = new Vector3(-way * INNER, 0, 0);

    // ——— Where things are, and where the page wants them ———
    const now: Record<GimbalMove, number> = { trial: 0, first: 0, second: 0, more: 0, retrial: 0 };
    let level: GimbalLevel = 0;
    let layout: GimbalLayout = "band";
    let drift = 0;
    const sag: Spring = { at: 0, speed: 0 };
    const swayRoll: Spring = { at: 0, speed: 0 };
    const swayPitch: Spring = { at: 0, speed: 0 };
    const turn: Spring = { at: 0, speed: 0 };
    const tip: Spring = { at: 0, speed: 0 };
    // The ball, across the dish.
    const rolled = { x: 0, z: 0, vx: 0, vz: 0 };
    let fitted = "";
    let report: ((marks: GimbalMarks) => void) | null = null;
    let done: ((move: GimbalMove, done: boolean) => void) | null = null;
    const up = new Vector3();
    const down = new Vector3();
    const point = new Vector3();
    const turned = new Quaternion();

    /** Where the two rings would have to be for the dish to hang level, with the yoke as it is. */
    const level2 = () => {
      up.set(0, 1, 0).applyQuaternion(turned.copy(yoke.quaternion).invert());
      return { first: Math.atan2(up.z, up.y), second: -Math.asin(MathUtils.clamp(up.x, -1, 1)) };
    };
    /** Everything put where it rests, with nothing left swinging. */
    const settle = () => {
      const hung = Math.max(now.trial, now.retrial) > 0.8 ? 1 : 0;
      sag.at = way * SAG * hung;
      sag.speed = swayRoll.at = swayRoll.speed = swayPitch.at = swayPitch.speed = 0;
      yoke.rotation.set(LEFT.pitch, 0, way * LEFT.roll + sag.at);
      yoke.updateMatrixWorld();
      const hangs = level2();
      turn.at = now.first > 0.35 ? hangs.first : 0;
      tip.at = now.second > 0.35 ? hangs.second + way * DIP * hung : 0;
      turn.speed = tip.speed = 0;
      rolled.vx = rolled.vz = 0;
      if (now.second > 0.35) rolled.x = rolled.z = 0;
      else {
        // Down the slope, as far as the rim lets it go.
        outer.rotation.x = turn.at;
        inner.rotation.z = tip.at;
        scene.updateMatrixWorld();
        down.set(0, -1, 0).applyQuaternion(inner.getWorldQuaternion(turned).invert());
        const length = Math.hypot(down.x, down.z) || 1;
        const reach = Math.min(REACH, Math.hypot(down.x, down.z) * (PULL / HOLD));
        rolled.x = (down.x / length) * reach;
        rolled.z = (down.z / length) * reach;
      }
    };
    settle();

    // ——— The camera: the whole gimbal, with room for the yoke to move, fitted to the view ———
    // The rings lean out over the side the yoke leans to, and at the close a little over the other.
    const rings: Vector3[] = [];
    for (const x of [-way * 1.46, way * 1.2])
      for (const y of [JOINT + HIGH - 0.45, JOINT + HIGH + 0.5]) for (const z of [-0.75, 0.75]) rings.push(new Vector3(x, y, z));
    const stand: Vector3[] = [];
    for (let i = 0; i < 12; i += 1) stand.push(new Vector3(Math.cos((i / 12) * Math.PI * 2) * 0.57, 0, Math.sin((i / 12) * Math.PI * 2) * 0.57));
    const joint = [new Vector3(0, JOINT - 0.14, 0)];
    const aim = new Vector3();
    const dir = new Vector3();
    const right = new Vector3();
    const upward = new Vector3();
    let distance = 14;
    const frame = (width: number, height: number) => {
      const { yaw, pitch, room } = SEEN[layout];
      const fit = [...rings, ...(SEEN[layout].stand ? stand : joint)];
      const a = MathUtils.degToRad(yaw * way);
      const b = MathUtils.degToRad(pitch);
      const half = Math.tan(MathUtils.degToRad(FOV / 2));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      dir.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
      aim.set(0, 1.2, 0);
      distance = 14;
      const side = Math.min(0.4, (2 * room[0]) / width);
      const top = Math.min(0.5, (2 * room[1]) / height);
      const bottom = Math.min(0.5, (2 * room[2]) / height);
      // The first pass is nearly right; the others settle what perspective left over.
      for (let pass = 0; pass < 3; pass += 1) {
        camera.position.copy(aim).addScaledVector(dir, distance);
        camera.lookAt(aim);
        camera.updateMatrixWorld();
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const corner of fit) {
          point.copy(corner).project(camera);
          minX = Math.min(minX, point.x);
          maxX = Math.max(maxX, point.x);
          minY = Math.min(minY, point.y);
          maxY = Math.max(maxY, point.y);
        }
        const scale = Math.max((maxX - minX) / (2 - 2 * side), (maxY - minY) / (2 - top - bottom));
        distance *= scale;
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        upward.setFromMatrixColumn(camera.matrixWorld, 1);
        aim
          .addScaledVector(right, ((minX + maxX) / 2 / scale) * distance * half * camera.aspect)
          .addScaledVector(upward, ((minY + maxY) / 2 / scale - (bottom - top) / 2) * distance * half);
      }
      camera.position.copy(aim).addScaledVector(dir, distance);
      camera.lookAt(aim);
      camera.updateMatrixWorld();
    };

    const marks: GimbalMarks = {
      unit: 0,
      trial: 0,
      at: { ball: { x: 0, y: 0 }, joint: { x: 0, y: 0 }, first: { x: 0, y: 0 }, second: { x: 0, y: 0 }, dish: { x: 0, y: 0 }, trial: { x: 0, y: 0 } },
    };
    const mark = (name: GimbalPart, from: Group | Scene, x: number, y: number, z: number, rect: DOMRect) => {
      from.localToWorld(point.set(x, y, z)).project(camera);
      marks.at[name].x = rect.left + (point.x * 0.5 + 0.5) * rect.width;
      marks.at[name].y = rect.top + (-point.y * 0.5 + 0.5) * rect.height;
    };

    const update: View["update"] = ({ dt, width, height, rect, pointer, calm }) => {
      const step = Math.min(dt, 0.05);
      const key = `${width}|${height}|${layout}`;
      if (key !== fitted) {
        fitted = key;
        frame(width, height);
      }

      // One thing at a time: what is to be undone goes first, last move first; then what is to be done, in order.
      if (calm) {
        let changed = false;
        for (const move of MOVES) {
          const to = wanted(move, level);
          if (now[move] === to) continue;
          now[move] = to;
          done?.(move, to === 1);
          changed = true;
        }
        if (changed) settle();
      } else {
        const back = [...MOVES].reverse().find((move) => now[move] > wanted(move, level));
        const forth = MOVES.find((move) => now[move] < wanted(move, level));
        if (back) {
          if (now[back] === 1) done?.(back, false);
          now[back] = Math.max(0, now[back] - step / (TAKES[back] * 0.6));
        } else if (forth) {
          now[forth] = Math.min(1, now[forth] + step / TAKES[forth]);
          if (now[forth] === 1) {
            done?.(forth, true);
            cue("tick");
          }
        }
        const busy = !!back || !!forth;

        // The joint: dragged further over while the weight hangs on it, and at the close moved by the pointer or the page.
        const hung = Math.max(now.trial, now.retrial) > 0.8 ? 1 : 0;
        pull(sag, way * SAG * hung, 60, 7, step);
        const free = level >= 5 && !busy;
        const near = Math.abs(pointer.x) < 1.3 && Math.abs(pointer.y) < 1.3;
        pull(swayRoll, free ? (near ? -pointer.x * 0.3 : Math.sin(drift * 5) * 0.24) - way * LEFT.roll * 0.6 : 0, 10, 6, step);
        pull(swayPitch, free ? (near ? -pointer.y * 0.2 : Math.cos(drift * 3.4) * 0.14) - LEFT.pitch * 0.5 : 0, 10, 6, step);
        yoke.rotation.set(LEFT.pitch + swayPitch.at, 0, way * LEFT.roll + sag.at + swayRoll.at);
        yoke.updateMatrixWorld();

        // The rings: locked they are one with the yoke; free they swing to where the dish hangs level, and settle.
        const hangs = level2();
        const firstFree = now.first > 0.35;
        const secondFree = now.second > 0.35;
        pull(turn, firstFree ? hangs.first : 0, firstFree ? 24 : 70, firstFree ? 2.4 : 14, step);
        pull(tip, secondFree ? hangs.second + way * DIP * hung : 0, secondFree ? 24 : 70, secondFree ? 2.4 : 14, step);

        // The ball: down the slope of the dish, held by its curve, stopped by its rim.
        outer.rotation.x = turn.at;
        inner.rotation.z = tip.at;
        scene.updateMatrixWorld();
        down.set(0, -1, 0).applyQuaternion(inner.getWorldQuaternion(turned).invert());
        rolled.vx += (down.x * PULL - HOLD * rolled.x - 5 * rolled.vx) * step;
        rolled.vz += (down.z * PULL - HOLD * rolled.z - 5 * rolled.vz) * step;
        rolled.x += rolled.vx * step;
        rolled.z += rolled.vz * step;
        const out = Math.hypot(rolled.x, rolled.z);
        if (out > REACH) {
          rolled.x *= REACH / out;
          rolled.z *= REACH / out;
          // Against the rim it keeps only what runs along it.
          const along = (rolled.vx * -rolled.z + rolled.vz * rolled.x) / REACH;
          rolled.vx = (-rolled.z / REACH) * along;
          rolled.vz = (rolled.x / REACH) * along;
        }
      }

      outer.rotation.x = turn.at;
      inner.rotation.z = tip.at;
      // A screw backs out and turns as its joint is freed.
      for (const [screws, move] of [
        [firstScrews, "first"],
        [secondScrews, "second"],
      ] as const) {
        const loose = inOut(Math.min(1, now[move] / 0.35));
        for (const { mesh, side } of screws) {
          if (move === "first") {
            mesh.position.x = side * (YOKE + 0.065 + 0.035 * loose);
            mesh.rotation.x = loose * Math.PI * 3;
          } else {
            mesh.position.z = side * (OUTER + 0.06 + 0.035 * loose);
            mesh.rotation.z = loose * Math.PI * 3;
          }
        }
      }
      ball.position.set(rolled.x, bowl(Math.hypot(rolled.x, rolled.z)) + BALL, rolled.z);
      const landing = inOut(now.more);
      more.forEach(({ mesh, x, z, r }, i) => {
        // One after the other, from above.
        const e = inOut(MathUtils.clamp(now.more * 2 - i * 0.8, 0, 1));
        mesh.visible = landing > 0 && e > 0;
        mesh.position.set(x, bowl(Math.hypot(x, z)) + r + (1 - e) * 0.7, z);
        mesh.scale.setScalar(Math.min(1, e * 3));
      });
      scene.updateMatrixWorld();
      // The weight comes down onto its hook, and hangs plumb whatever the dish does.
      const hangs = inOut(Math.min(1, Math.max(now.trial, now.retrial) / 0.8));
      weight.visible = hangs > 0;
      inner.localToWorld(weight.position.copy(hook));
      weight.position.y += (1 - hangs) * 0.5;
      weight.scale.setScalar(Math.min(1, hangs * 3));

      if (!report) return;
      // The labels ride on parts that swing: they are placed every frame the view is drawn.
      marks.unit = height / (2 * distance * Math.tan(MathUtils.degToRad(FOV / 2)));
      marks.trial = hangs;
      mark("ball", inner, rolled.x, bowl(Math.hypot(rolled.x, rolled.z)) + BALL * 2 + 0.13, rolled.z, rect);
      mark("joint", scene, way * 0.44, JOINT + 0.02, 0, rect);
      mark("first", yoke, way * (YOKE + 0.07), HIGH + 0.17, 0, rect);
      mark("second", outer, 0, -0.15, OUTER + 0.08, rect);
      mark("dish", inner, 0, -0.71, 0, rect);
      mark("trial", weight, 0, -0.45, 0, rect);
      report(marks);
    };

    return {
      scene,
      camera,
      update,
      studio: [0.16, 0.5],
      setLayout: (next) => {
        layout = next;
      },
      setLevel: (next, at) => {
        level = next;
        if (!at) return;
        for (const move of MOVES) {
          const to = wanted(move, level);
          if (now[move] !== to) done?.(move, to === 1);
          now[move] = to;
        }
        settle();
      },
      setDrift: (screens) => {
        drift = screens;
      },
      onMarks: (fn) => {
        report = fn;
      },
      onDone: (fn) => {
        done = fn;
      },
      dispose: () => {
        for (const geometry of made) geometry.dispose();
        for (const material of used) material.dispose();
      },
    } satisfies GimbalView;
  };
}
