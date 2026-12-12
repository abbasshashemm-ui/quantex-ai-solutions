import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Euler,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
} from "three";
import { SHINE, gunmetalMaterial } from "@/components/hero/chrome-material";
import { createFloor, createHaze, createReflection } from "@/components/hero/depth";
import { hole, merge, roundedRect, slab } from "./objects/shared";
import { BEAT, GATES, PIPES, PULSE } from "./line-constants";
import type { View, ViewFactory } from "./stage";

/**
 * The automation page's production line, behind the whole page.
 *
 * At first the business's tools lie in a heap and the work between them is a
 * tangle of bent pipes, each one a route somebody carries information along by
 * hand. As the page begins the pipes pull straight into rails and the tools
 * stand on them in a row, as gates. Then orders run down the line: each comes
 * in rough and leaves a gate a little more finished, until the last gate sends
 * out polished chrome. The camera follows the page from one end of the line to
 * the other (see BEAT).
 */
export type GateMark = {
  /** Where the gate's name goes: above its top, in CSS pixels across the view. */
  x: number;
  y: number;
  /** The gate's height on screen, in CSS pixels (0: behind the camera or off the view). */
  size: number;
  lit: number;
};

export type LineView = View & {
  /** Where the page is (see BEAT). */
  setBeat: (beat: number) => void;
  /** Whether orders run down the line (the visitor can stop it). */
  setRunning: (on: boolean) => void;
  /** How many gates are switched on, counted from the start of the line (null: all of them). */
  setLive: (count: number | null) => void;
  /** Called each frame with where the gates are in the view, for their names. */
  onGates: (fn: ((gates: GateMark[]) => void) | null) => void;
};

const FOV = 30;
const SPACING = 3.4;
const LENGTH = SPACING * (GATES - 1);
const FLOOR = -0.72;

/** A gate: how big its frame is, and the opening the line passes through. */
const GATE = 1.2;
const OPENING = 0.76;

/** The pipes: points each passes through, rings along it, and corners round it. */
const KNOTS = 9;
const RINGS = 180;
const SIDES = 8;
const PIPE = 0.042;
/** Where the rails start and end, along the line. */
const RAIL_FROM = -9;
const RAIL_TO = LENGTH + 9;

/** The orders: where one comes on to the line and where it leaves, and how many are on it. */
const ORDER_FROM = -8;
const ORDER_TO = LENGTH + 8;
const ORDERS = 11;
const ORDER_GAP = (ORDER_TO - ORDER_FROM) / ORDERS;

/** A small seeded random, so the tangle is the same on every visit. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = (t: number) => t * t * (3 - 2 * t);

type Pose = {
  /** The camera and what it looks at, with the line running along +x. */
  from: [number, number, number];
  to: [number, number, number];
  /** How far the subject sits towards the far side of a wide view from the words (0: the middle). */
  aside: number;
  /** How far the subject sits above the middle of the view, as a share of its height. */
  lift: number;
  /** The same on a narrow screen, where the words are underneath (a fifth unless said). */
  liftNarrow?: number;
};

/**
 * The camera for each beat of the page. Past the hero it keeps close to the
 * line's own direction, so the line runs away into the picture and the near
 * rails leave by the bottom of the screen: nothing crosses the side the page's
 * words are on.
 */
function poses(): Pose[] {
  const list: Pose[] = [];
  // The heap, seen whole from the front.
  list[BEAT.tangle] = { from: [2.9, 1.7, 9.6], to: [2.9, 0.15, 0], aside: 1, lift: -0.04, liftNarrow: 0.27 };
  // The line, from before its first gate: the row of gates runs away into the distance.
  list[BEAT.line] = { from: [-5.3, 1.45, -2.2], to: [3.2, -0.25, 0], aside: 1, lift: -0.02 };
  // Low before the first gate, looking through all of them.
  list[BEAT.words] = { from: [-3, 0.2, -0.85], to: [1.5, 0.12, 0], aside: 1, lift: 0 };
  // One gate at a time, the rest of the line showing through its opening.
  for (let i = 0; i < GATES; i += 1) {
    const x = i * SPACING;
    list[BEAT.stations + i] = { from: [x - 3.05, 0.9, -1.1], to: [x + 0.6, -0.06, 0], aside: 1, lift: 0 };
  }
  // From high over the start, the whole row laid out below.
  list[BEAT.phases] = { from: [-4.2, 5.4, -3.1], to: [7.2, -0.4, 0], aside: 1, lift: 0 };
  // Past the last gate, close on what leaves it.
  list[BEAT.order] = { from: [LENGTH + 3.1, 0.5, 0.85], to: [LENGTH - 0.4, -0.06, 0], aside: 1, lift: 0 };
  // Straight down the line from its end, through every gate: the finished orders come out underneath.
  list[BEAT.output] = { from: [LENGTH + 4.6, 0.62, 0], to: [LENGTH - 4, -0.12, 0], aside: 0, lift: 0.2, liftNarrow: 0.26 };
  return list;
}

export function lineView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  // The line runs the way the page reads.
  const way = rtl ? -1 : 1;
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 80);
    const rig = new Group();
    scene.add(rig);
    const random = seeded(11);
    const spread = (size: number) => (random() - 0.5) * size;

    // ——— The gates ———
    const frameOutline = roundedRect(GATE, GATE, 0.2);
    frameOutline.holes.push(hole(roundedRect(OPENING + 0.06, OPENING + 0.06, 0.12)));
    const frameGeometry = slab(frameOutline, 0.15, { bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 6 });
    // A sleeve through the opening and a foot on the floor, in darker steel.
    const sleeveOutline = roundedRect(OPENING + 0.1, OPENING + 0.1, 0.13);
    sleeveOutline.holes.push(hole(roundedRect(OPENING - 0.04, OPENING - 0.04, 0.07)));
    const foot = new BoxGeometry(GATE * 0.82, -FLOOR - GATE / 2, 0.5);
    foot.translate(0, (FLOOR - GATE / 2) / 2, 0);
    const bodyGeometry = merge([slab(sleeveOutline, 0.3, { bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), foot]);
    // A lamp on each face, over the opening.
    const lampGeometry = merge(
      [1, -1].map((side) => {
        const bar = new BoxGeometry(0.34, 0.022, 0.012);
        bar.translate(0, GATE / 2 - 0.105, side * 0.112);
        return bar;
      }),
    );

    const dim = new Color("#5c5c5c");
    const bright = new Color("#ffffff");
    const lampOff = new Color("#2a2a2a");
    const gates = Array.from({ length: GATES }, (_, i) => {
      const group = new Group();
      const material = tools.chrome() as MeshStandardMaterial;
      const frame = new Mesh(frameGeometry, material);
      const bodyMaterial = gunmetalMaterial(tools.environment);
      const body = new Mesh(bodyGeometry, bodyMaterial);
      const lampMaterial = new MeshBasicMaterial({ color: lampOff });
      const lamp = new Mesh(lampGeometry, lampMaterial);
      group.add(frame, body, lamp);
      rig.add(group);
      const lined = new Vector3(way * i * SPACING, 0, 0);
      // In the heap: lying about the first half of the line's length, most of them tipped over.
      const fallen = random() < 0.7;
      const loose = new Vector3(way * (0.8 + random() * 4.2), fallen ? FLOOR + 0.22 + random() * 0.5 : FLOOR + GATE / 2 + 0.05, spread(2.2));
      const spin = new Quaternion().setFromEuler(
        new Euler(fallen ? Math.PI / 2 + spread(0.7) : spread(0.5), spread(Math.PI * 2), spread(0.6)),
      );
      return { group, frame, body, material, bodyMaterial, lampMaterial, lined, loose, spin, lit: 0, live: 1 };
    });
    const upright = new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, 0));

    // ——— The pipes ———
    // Loose, each wanders through the heap; straight, five lie side by side as the bed the orders ride on and two run above it as guides.
    const pipeMaterial = tools.chrome() as MeshStandardMaterial;
    const index: number[] = [];
    for (let r = 0; r < RINGS; r += 1) {
      for (let k = 0; k < SIDES; k += 1) {
        const a = r * SIDES + k;
        const b = r * SIDES + ((k + 1) % SIDES);
        index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
      }
    }
    const pipes = Array.from({ length: PIPES }, (_, j) => {
      const bed = j < 5;
      const lane = bed ? new Vector3(0, -0.2, (j - 2) * 0.1) : new Vector3(0, -0.03, (j === 5 ? -1 : 1) * 0.29);
      const lined = Array.from({ length: KNOTS }, (_, k) =>
        new Vector3(way * MathUtils.lerp(RAIL_FROM, RAIL_TO, k / (KNOTS - 1)), 0, 0).add(lane),
      );
      const loose = Array.from(
        { length: KNOTS },
        () => new Vector3(way * (2.9 + spread(5.6)), Math.max(FLOOR + PIPE, 0.35 + spread(2.1)), spread(2.7)),
      );
      const knots = loose.map((p) => p.clone());
      const curve = new CatmullRomCurve3(knots, false, "centripetal");
      const geometry = new BufferGeometry();
      const count = (RINGS + 1) * SIDES;
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
      geometry.setAttribute("normal", new BufferAttribute(new Float32Array(count * 3), 3));
      geometry.setIndex(index);
      const mesh = new Mesh(geometry, pipeMaterial);
      mesh.frustumCulled = false;
      rig.add(mesh);
      // Each pipe straightens a little after the one before it.
      return { loose, lined, knots, curve, geometry, mesh, delay: (j / PIPES) * 0.3 };
    });

    const centre = new Vector3();
    const ahead = new Vector3();
    const tangent = new Vector3();
    const normal = new Vector3();
    const binormal = new Vector3();
    /** Lays the pipe's rings along its curve as it stands now. */
    const sweep = (pipe: (typeof pipes)[number]) => {
      const position = pipe.geometry.attributes.position as BufferAttribute;
      const normals = pipe.geometry.attributes.normal as BufferAttribute;
      normal.set(0, 1, 0);
      for (let r = 0; r <= RINGS; r += 1) {
        const t = r / RINGS;
        pipe.curve.getPoint(t, centre);
        // The way the pipe runs here: on to the next point, or at its end, on from the one before.
        if (r < RINGS) tangent.copy(pipe.curve.getPoint(t + 0.004, ahead)).sub(centre);
        else tangent.copy(centre).sub(pipe.curve.getPoint(t - 0.004, ahead));
        tangent.normalize();
        // Carry the last ring's up along the pipe, so the rings never twist against each other.
        normal.addScaledVector(tangent, -normal.dot(tangent));
        if (normal.lengthSq() < 1e-6) normal.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
        normal.normalize();
        binormal.crossVectors(tangent, normal);
        // The ends close to a round tip.
        const end = Math.min(r, RINGS - r) / 3;
        const radius = PIPE * (end >= 1 ? 1 : Math.sqrt(1 - (1 - end) ** 2));
        for (let k = 0; k < SIDES; k += 1) {
          const a = (k / SIDES) * Math.PI * 2;
          const c = Math.cos(a);
          const s = Math.sin(a);
          const nx = normal.x * c + binormal.x * s;
          const ny = normal.y * c + binormal.y * s;
          const nz = normal.z * c + binormal.z * s;
          const at = r * SIDES + k;
          position.setXYZ(at, centre.x + nx * radius, centre.y + ny * radius, centre.z + nz * radius);
          normals.setXYZ(at, nx, ny, nz);
        }
      }
      position.needsUpdate = true;
      normals.needsUpdate = true;
    };

    // ——— The orders ———
    // Finished, a polished block; the same block crumpled is how it arrives.
    const orderGeometry = slab(roundedRect(0.34, 0.2, 0.05), 0.24, { bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 5 });
    const blockGeometry = orderGeometry.index ? orderGeometry.toNonIndexed() : orderGeometry;
    {
      const fine = blockGeometry.attributes.position;
      const rough = new Float32Array(fine.count * 3);
      const facets = new Float32Array(fine.count * 3);
      const p = new Vector3();
      for (let i = 0; i < fine.count; i += 1) {
        p.fromBufferAttribute(fine, i);
        const dent =
          Math.sin(p.x * 23 + 1.3) * Math.sin(p.y * 31 + 0.7) * Math.sin(p.z * 27 + 2.1) +
          0.6 * Math.sin(p.x * 47 + p.y * 39 + p.z * 43);
        p.multiplyScalar(1 + dent * 0.22);
        p.x += p.y * 0.35;
        p.toArray(rough, i * 3);
      }
      // Crumpled, every triangle is its own facet.
      const a = new Vector3();
      const b = new Vector3();
      const c = new Vector3();
      for (let i = 0; i < fine.count; i += 3) {
        a.fromArray(rough, i * 3);
        b.fromArray(rough, i * 3 + 3);
        c.fromArray(rough, i * 3 + 6);
        b.sub(a);
        c.sub(a);
        b.cross(c).normalize();
        for (let v = 0; v < 3; v += 1) b.toArray(facets, (i + v) * 3);
      }
      blockGeometry.morphAttributes.position = [new Float32BufferAttribute(rough, 3)];
      blockGeometry.morphAttributes.normal = [new Float32BufferAttribute(facets, 3)];
    }
    const raw = { colour: new Color("#7d7d7d"), roughness: 0.42 };
    const orders = Array.from({ length: ORDERS }, () => {
      const material = tools.chrome() as MeshStandardMaterial;
      const mesh = new Mesh(blockGeometry, material);
      mesh.frustumCulled = false;
      rig.add(mesh);
      return { mesh, material };
    });

    // ——— The floor ———
    const mirrored = [...gates.flatMap((gate) => [gate.frame, gate.body]), ...pipes.map((pipe) => pipe.mesh), ...orders.map((order) => order.mesh)];
    const reflection = createReflection(mirrored, FLOOR, { fade: 0.5, strength: 0.22 });
    scene.add(reflection.group);
    const reflectedOrders = reflection.group.children.slice(-ORDERS) as Mesh[];
    const floor = createFloor({
      y: FLOOR,
      radius: 11,
      shadow: { kind: "oval", x: 1.5, z: 0.75 },
      shade: 0.75,
      pool: 0.55,
      poolRadius: 3.6,
      background: null,
    });
    scene.add(floor.mesh);
    // The line as it is drawn on the floor: two edges the length of it, and a mark across at each gate.
    const drawn: number[] = [];
    for (const z of [-0.95, 0.95]) drawn.push(way * RAIL_FROM, FLOOR + 0.002, z, way * RAIL_TO, FLOOR + 0.002, z);
    for (let i = 0; i < GATES; i += 1) {
      const x = way * (i * SPACING + SPACING / 2);
      drawn.push(x, FLOOR + 0.002, -0.95, x, FLOOR + 0.002, -0.78, x, FLOOR + 0.002, 0.78, x, FLOOR + 0.002, 0.95);
    }
    const drawnGeometry = new BufferGeometry();
    drawnGeometry.setAttribute("position", new Float32BufferAttribute(drawn, 3));
    const drawnMaterial = new LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false });
    const lines = new LineSegments(drawnGeometry, drawnMaterial);
    lines.renderOrder = 2;
    scene.add(lines);
    const haze = createHaze({
      count: window.innerWidth <= 700 ? 160 : 300,
      centre: new Vector3(way * (LENGTH / 2), 0, 0),
      inner: 1.4,
      outer: 12,
      low: FLOOR,
      high: 3.6,
      seed: 9,
      background: new Color("#161616"),
    });
    scene.add(haze.points);

    const shots = poses();
    let beat = 0;
    let shownBeat = -1;
    let travelling = false;
    let runs = true;
    let live: number | null = null;
    let clock = 0;
    let swept = -1;
    let report: ((gates: GateMark[]) => void) | null = null;
    const marks: GateMark[] = gates.map(() => ({ x: 0, y: 0, size: 0, lit: 0 }));
    const lean = { x: 0, y: 0 };
    const eye = new Vector3();
    const look = new Vector3();
    const point = new Vector3();
    const seenFrom = new Vector3();

    const update: View["update"] = ({ dt, time, pointer, calm, width, height }) => {
      const k = 1 - Math.exp(-4.5 * dt);
      const motion = calm ? 0 : 1;
      // Where motion is reduced the camera cuts from one place to the next, and the line is straight from the start.
      const wanted = calm ? Math.max(1, Math.round(beat)) : beat;
      shownBeat = calm || shownBeat < 0 ? wanted : shownBeat + (wanted - shownBeat) * k;
      travelling = Math.abs(wanted - shownBeat) > 0.003;
      const order = MathUtils.clamp(shownBeat, 0, 1);
      const whole = ease(order);

      // ——— The camera ———
      const aspect = width / Math.max(1, height);
      const i = Math.min(shots.length - 2, Math.floor(shownBeat));
      const f = smooth(MathUtils.clamp(shownBeat - i, 0, 1));
      const a = shots[i];
      const b = shots[i + 1];
      eye.set(MathUtils.lerp(a.from[0], b.from[0], f), MathUtils.lerp(a.from[1], b.from[1], f), MathUtils.lerp(a.from[2], b.from[2], f));
      look.set(MathUtils.lerp(a.to[0], b.to[0], f), MathUtils.lerp(a.to[1], b.to[1], f), MathUtils.lerp(a.to[2], b.to[2], f));
      // A narrow view stands further back, so what a wide one shows still fits across it.
      const narrow = MathUtils.clamp((1.25 - aspect) / 0.75, 0, 1);
      eye.sub(look).multiplyScalar(1 + narrow * 0.95).add(look);
      // Before the heap, the camera drifts a little from side to side.
      eye.x += Math.sin(time * 0.22) * 0.55 * (1 - whole) * motion;
      const over = Math.abs(pointer.x) < 1.2 && Math.abs(pointer.y) < 1.2;
      lean.x += ((over ? pointer.x * 0.22 : 0) * motion - lean.x) * k;
      lean.y += ((over ? -pointer.y * 0.12 : 0) * motion - lean.y) * k;
      camera.position.set(way * (eye.x + lean.x), eye.y + lean.y, eye.z);
      camera.lookAt(way * look.x, look.y, look.z);
      camera.fov = FOV + narrow * 6;
      // The subject sits to the far side of a wide view, clear of the words, and high in a narrow one, above them.
      const aside = MathUtils.lerp(a.aside, b.aside, f) * (1 - narrow) * 0.23;
      const lift = MathUtils.lerp(MathUtils.lerp(a.lift, b.lift, f), MathUtils.lerp(a.liftNarrow ?? 0.2, b.liftNarrow ?? 0.2, f), narrow);
      camera.setViewOffset(width, height, -way * aside * width, lift * height, width, height);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      // ——— Gates and pipes, from the heap to the line ———
      gates.forEach((gate, n) => {
        const t = ease(MathUtils.clamp(order * 1.3 - (n / GATES) * 0.3, 0, 1));
        gate.group.position.lerpVectors(gate.loose, gate.lined, t);
        gate.group.quaternion.slerpQuaternions(gate.spin, upright, t);
      });
      if (Math.abs(order - swept) > 1e-4) {
        swept = order;
        pipes.forEach((pipe) => {
          const t = ease(MathUtils.clamp((order - pipe.delay) / 0.7, 0, 1));
          pipe.knots.forEach((knot, n) => knot.lerpVectors(pipe.loose[n], pipe.lined[n], t));
          sweep(pipe);
        });
      }
      drawnMaterial.opacity = whole * 0.16;

      // ——— The orders ———
      const running = MathUtils.clamp((order - 0.9) / 0.1, 0, 1);
      if (runs && running > 0) clock += dt;
      const travelled = (clock / PULSE) * ORDER_GAP;
      gates.forEach((gate, n) => {
        // Switched on, a gate is bright chrome and finishes what passes; off, it stands dark.
        const on = live === null || n < live ? 1 : 0;
        gate.live += (on - gate.live) * (calm ? 1 : Math.min(1, dt * 5));
        gate.lit = 0;
      });
      orders.forEach((item, n) => {
        const x = ORDER_FROM + ((travelled + n * ORDER_GAP) % (ORDER_TO - ORDER_FROM));
        // It grows on to the line and is taken off at the end.
        const size = running * smooth(MathUtils.clamp((x - ORDER_FROM) / 0.6, 0, 1)) * smooth(MathUtils.clamp((ORDER_TO - x) / 0.6, 0, 1));
        item.mesh.visible = size > 0.01;
        item.mesh.scale.setScalar(Math.max(size, 0.001));
        item.mesh.position.set(way * x, -0.064, 0);
        let done = 0;
        gates.forEach((gate, g) => {
          const from = g * SPACING;
          done += smooth(MathUtils.clamp((x - from + 0.12) / 0.5, 0, 1)) * gate.live;
          gate.lit = Math.max(gate.lit, (1 - MathUtils.clamp(Math.abs(x - from) / 0.55, 0, 1)) * size);
        });
        const finish = done / GATES;
        item.mesh.morphTargetInfluences![0] = 1 - finish;
        reflectedOrders[n].morphTargetInfluences![0] = 1 - finish;
        item.material.color.copy(raw.colour).lerp(bright, finish);
        item.material.roughness = MathUtils.lerp(raw.roughness, 0.06, finish);
      });
      gates.forEach((gate) => {
        gate.material.color.copy(dim).lerp(bright, gate.live);
        gate.material.envMapIntensity = MathUtils.lerp(0.55, SHINE.rest, gate.live) + gate.lit * gate.live * 0.4;
        gate.lampMaterial.color.copy(lampOff).lerp(bright, gate.lit * gate.live);
      });

      // ——— The floor under what the camera looks at ———
      floor.setCentre(way * look.x, 0);
      reflection.sync();
      const pixels = height * Math.min(window.devicePixelRatio || 1, 1.75);
      haze.update(time, camera.position.distanceTo(point.set(way * look.x, look.y, look.z)), pixels, camera.fov, calm);

      if (report) {
        camera.updateMatrixWorld();
        const half = Math.tan(MathUtils.degToRad(camera.fov / 2));
        gates.forEach((gate, n) => {
          const mark = marks[n];
          point.copy(gate.group.position);
          point.y += GATE / 2 + 0.08;
          const depth = seenFrom.copy(point).applyMatrix4(camera.matrixWorldInverse).z;
          point.project(camera);
          const seen = depth < -0.4 && Math.abs(point.x) < 1.05 && Math.abs(point.y) < 1.05;
          mark.x = (point.x * 0.5 + 0.5) * width;
          mark.y = (-point.y * 0.5 + 0.5) * height;
          // No names in the heap: they come up as the gates stand.
          mark.size = seen ? (GATE / (-depth * half * 2)) * height * MathUtils.clamp((order - 0.8) / 0.2, 0, 1) : 0;
          mark.lit = gate.lit * gate.live;
        });
        report(marks);
      }
    };

    // The first frame's pipes, before the first update.
    pipes.forEach(sweep);

    return {
      scene,
      camera,
      update,
      studio: [0.2, 0.5],
      travelling: () => travelling,
      setBeat: (value) => {
        beat = MathUtils.clamp(value, 0, shots.length - 1);
      },
      setRunning: (on) => {
        runs = on;
      },
      setLive: (count) => {
        live = count;
      },
      onGates: (fn) => {
        report = fn;
      },
      dispose: () => {
        frameGeometry.dispose();
        bodyGeometry.dispose();
        lampGeometry.dispose();
        blockGeometry.dispose();
        drawnGeometry.dispose();
        drawnMaterial.dispose();
        pipeMaterial.dispose();
        gates.forEach((gate) => {
          gate.material.dispose();
          gate.bodyMaterial.dispose();
          gate.lampMaterial.dispose();
        });
        pipes.forEach((pipe) => pipe.geometry.dispose());
        orders.forEach((item) => item.material.dispose());
        reflection.dispose();
        floor.dispose();
        haze.dispose();
      },
    } satisfies LineView;
  };
}
