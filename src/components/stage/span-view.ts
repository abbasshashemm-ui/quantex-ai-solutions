import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
} from "three";
import { gunmetalMaterial } from "@/components/hero/chrome-material";
import { cue } from "@/components/sound/sound";
import { lathe } from "./objects/shared";
import { BAYS, condition, GAP_COUNT, give, HALF, JOINTS, LOWEST, MEMBERS, RISE, type Role, SELF, SPAN, WEAK_COUNT } from "./span-parts";
import type { View, ViewFactory } from "./stage";

/**
 * The System Design page's scene: a truss bridge between two banks, with
 * loads rolling over it. To begin with it is a fragile thing: braces are
 * missing, some members are weak, and it sags under its own weight and dips
 * further under each load that crosses. A dashed line marks where its deck
 * should be.
 *
 * Reading the page works on it. The review points its faults out; the test
 * lowers a weight onto it; then the plan's three phases fit the missing
 * braces, replace the weak members and build a second lane beside the first,
 * bay by bay from the bank. By the end it carries three times the loads and
 * lies along the dashed line.
 *
 * The view reports where the lowest point of the span is on screen, how far
 * it sags and how many loads are crossing, so the page can say so.
 */
export type SpanState = {
  /** The station being read, and how far to the next: 0, 1, 2 and the fractions between. */
  station: number;
  /** How far down the page the visitor is, in screens: the studio's reflections travel with it. */
  drift: number;
  /**
   * How much of the view's height, from its foot, the bridge is composed in, in CSS pixels. The
   * view itself may be taller: what is over the bridge (the line the test weight hangs from) is
   * drawn up through the page. Left out, the bridge has the whole view.
   */
  room?: number;
};

export type SpanMarks = {
  /** The lowest point of the span, in CSS pixels across the screen. */
  x: number;
  y: number;
  /** 1 while it is inside the view. */
  shown: number;
  /** How far the span sags there, in hundredths of a bay. */
  sag: number;
  /** The loads crossing. */
  load: number;
  /** The head of the post at each end of the span, where a flag stands: the end the loads come on at, then the other. */
  ends: [Spot, Spot];
};

/** A point of the scene on the screen, in CSS pixels, and whether it is inside the view. */
export type Spot = { x: number; y: number; shown: number };

export type SpanView = View & {
  set: (state: SpanState) => void;
  /** Called each frame with where the span's lowest point is and what the bridge is doing. */
  onMarks: (fn: ((marks: SpanMarks) => void) | null) => void;
};

const FOV = 24;
const RAD = Math.PI / 180;
/** How thick each kind of member is, and the joints between them. */
const THICK: Record<Role, number> = { chord: 0.068, post: 0.048, brace: 0.044, tie: 0.036 };
const KNUCKLE = 0.105;
/** The deck's top, above the bottom chord's middle. */
const DECK = 0.075;
/** A load: its size, what it weighs, how fast it rolls and the length of road it travels before it comes round again. */
const BALL = 0.27;
const WEIGHT = 0.22;
const SPEED = 1.05;
const ROAD = 20;
/** Where along its lap each load starts, on the first lane and on the second. Those a lane is not yet carrying wait their turn. */
const LAPS = [
  [0.02, 0.35, 0.68, 0.19, 0.52],
  [0.1, 0.43, 0.76, 0.27, 0.6],
];
/** The test weight: where along the span it is set down, and what it weighs. */
const TEST_AT = -1;
const TEST_WEIGHT = 0.8;

/** A box the camera must hold in view: from, to along the span, then bottom, top, then back, front. */
type Box = [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];
/** The first lane and its banks' edges; both lanes; and the end of the span the test weight is lowered onto. */
const ONE: Box = [-4.4, 4.4, -0.45, 1.3, -0.75, 0.75];
const TWO: Box = [-4.4, 4.4, -0.3, 1.3, -2, 0.75];
const TEST: Box = [-4.25, 1.9, -0.6, 2.2, -0.75, 0.75];
/** How much of the view's width and height that box may fill. */
const FILL = [0.9, 0.92];

/** Where the camera stands for a station: round the bridge from its front, above the deck, and what it holds in view. */
type Stand = { yaw: number; pitch: number; box: Box };
/** A station's stand in a wide view, and where it stands in a narrow one, in which the bridge is seen more along its length. */
type Key = Stand & { tight: [yaw: number, pitch: number] };

/**
 * The stations, in page order: the opening, the summary, what you get (the
 * bridge square on, as a drawing shows it), the review from underneath, the
 * test close to, the three phases, the agreement, the cost and the close.
 */
const KEYS: Key[] = [
  { yaw: 17, pitch: 9, box: ONE, tight: [60, 13] },
  { yaw: 38, pitch: 7, box: ONE, tight: [68, 9] },
  { yaw: 0, pitch: 2, box: ONE, tight: [42, 5] },
  { yaw: -26, pitch: -15, box: ONE, tight: [-56, -14] },
  { yaw: 27, pitch: 12, box: TEST, tight: [44, 12] },
  { yaw: -30, pitch: 10, box: ONE, tight: [-60, 12] },
  { yaw: -7, pitch: 4, box: ONE, tight: [-42, 7] },
  { yaw: 24, pitch: 22, box: TWO, tight: [58, 30] },
  { yaw: 36, pitch: 13, box: TWO, tight: [64, 17] },
  { yaw: 21, pitch: 19, box: TWO, tight: [52, 23] },
  { yaw: -19, pitch: 11, box: TWO, tight: [-58, 14] },
];

const smooth = (t: number) => t * t * (3 - 2 * t);
const unit = (v: number) => MathUtils.clamp(v, 0, 1);

export function spanView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  // A page read from the right sees the bridge the other way round: its loads cross from the right, and its second lane is built from there.
  const way = rtl ? -1 : 1;
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 1, 200);
    const world = new Group();
    world.scale.x = way;
    scene.add(world);

    const chrome = tools.chrome();
    const polished = tools.chrome();
    const road = gunmetalMaterial(tools.environment, { color: "#3a3a3a", roughness: 0.34 }) as MeshStandardMaterial;
    // The banks are the page's own ground. They are not painted: they only hide what is behind them, so the page shows
    // where they stand, and their edges and their roads are all that is drawn of them.
    const earth = new MeshBasicMaterial({ colorWrite: false });
    // Where a bank faces the gap it is in shade: a wash of black over the page.
    const shade = new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false });

    // ——— The truss: every member a tube between two joints, every joint a ball ———
    const tubeGeometry = new CylinderGeometry(1, 1, 1, 20, 1, true);
    const tubes = new InstancedMesh(tubeGeometry, chrome, MEMBERS.length);
    const knuckleGeometry = new SphereGeometry(1, 20, 14);
    const knuckles = new InstancedMesh(knuckleGeometry, chrome, JOINTS.length);
    const plateGeometry = new BoxGeometry(1, 0.05, 1);
    const plates = new InstancedMesh(plateGeometry, road, BAYS * 2);
    for (const mesh of [tubes, knuckles, plates]) {
      mesh.frustumCulled = false;
      world.add(mesh);
    }
    const sound = new Color("#ffffff");
    const frail = new Color("#3d3d3d");
    const flagged = new Color("#9a9a9a");
    const tint = new Color();
    MEMBERS.forEach((_, k) => tubes.setColorAt(k, sound));

    // ——— The banks: the road each lane runs on, and a seat under each of the truss's ends ———
    const BANK = { long: 12, deep: 8, wide: 5.4, front: HALF + 0.95 };
    const bankGeometry = new BoxGeometry(BANK.long, BANK.deep, BANK.wide);
    const wallGeometry = new PlaneGeometry(BANK.wide, BANK.deep);
    const roadGeometry = new BoxGeometry(BANK.long, 0.03, HALF * 2 - 0.16);
    const seatGeometry = new BoxGeometry(0.26, 0.14, 0.26);
    const edges = new BufferGeometry();
    const edgeMaterial = new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 });
    const corners: number[] = [];
    /** What the second lane brings to a bank once it reaches it: its road and its seat. `first` is the bank it is built from. */
    const later: { mesh: Mesh; first: boolean }[] = [];
    for (const side of [-1, 1]) {
      const bank = new Mesh(bankGeometry, earth);
      const face = side * (SPAN / 2 + 0.12);
      const top = DECK - 0.02;
      bank.position.set(face + (side * BANK.long) / 2, top - BANK.deep / 2, BANK.front - BANK.wide / 2);
      // Before everything else, so that nothing behind it is ever painted.
      bank.renderOrder = -1;
      world.add(bank);
      const wall = new Mesh(wallGeometry, shade);
      wall.position.set(face - side * 0.002, top - BANK.deep / 2, BANK.front - BANK.wide / 2);
      wall.rotation.y = (-side * Math.PI) / 2;
      world.add(wall);
      for (const lane of [0, 1]) {
        const strip = new Mesh(roadGeometry, road);
        strip.position.set(face + (side * BANK.long) / 2, DECK - 0.015, lane ? -2 * HALF : 0);
        world.add(strip);
        if (lane) later.push({ mesh: strip, first: side < 0 });
      }
      [HALF, -HALF, -3 * HALF].forEach((z, plane) => {
        const seat = new Mesh(seatGeometry, road);
        seat.position.set(side * (SPAN / 2 - 0.01), -0.18, z);
        world.add(seat);
        if (plane === 2) later.push({ mesh: seat, first: side < 0 });
      });
      // The bank's edges, each a hairline: along its front, down its corner, and the lip the bridge leaves from.
      const back = BANK.front - BANK.wide;
      corners.push(face, top, BANK.front, face + side * BANK.long, top, BANK.front, face, top, BANK.front, face, top - BANK.deep, BANK.front, face, top, BANK.front, face, top, back);
      corners.push(face, top, back, face + side * BANK.long, top, back, face, top, back, face, top - BANK.deep, back);
    }
    edges.setAttribute("position", new Float32BufferAttribute(corners, 3));
    world.add(new LineSegments(edges, edgeMaterial));

    // ——— Where the deck should lie: a dashed line along the front of the span, and a tick at each end ———
    const datumGeometry = new BufferGeometry();
    const out = HALF + 0.13;
    datumGeometry.setAttribute(
      "position",
      new Float32BufferAttribute([-SPAN / 2 - 0.5, 0, out, SPAN / 2 + 0.5, 0, out, -SPAN / 2, -0.16, out, -SPAN / 2, 0.16, out, SPAN / 2, -0.16, out, SPAN / 2, 0.16, out], 3),
    );
    const datumMaterial = new LineDashedMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, dashSize: 0.11, gapSize: 0.08 });
    const datum = new LineSegments(datumGeometry, datumMaterial);
    datum.computeLineDistances();
    world.add(datum);

    // ——— The braces that are missing, each drawn as a dashed line where it will go ———
    const gaps = MEMBERS.filter((m) => m.gap !== undefined);
    const ghostGeometry = new BufferGeometry();
    ghostGeometry.setAttribute("position", new Float32BufferAttribute(new Float32Array(gaps.length * 6), 3));
    const ghostMaterial = new LineDashedMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, dashSize: 0.07, gapSize: 0.06 });
    const ghosts = new LineSegments(ghostGeometry, ghostMaterial);
    ghosts.frustumCulled = false;
    world.add(ghosts);

    // ——— The loads ———
    const ballGeometry = new SphereGeometry(BALL, 40, 28);
    const balls = new InstancedMesh(ballGeometry, polished, LAPS[0].length + LAPS[1].length);
    balls.frustumCulled = false;
    world.add(balls);
    const loads = LAPS.flatMap((laps, lane) => laps.map((lap, order) => ({ lane, lap, order, size: 0, x: 0 })));

    // ——— The test weight: a scale weight on a saddle across the top of the truss, lowered on a line ———
    const weightGeometry = lathe(
      [
        [0, 0.05],
        [0.33, 0.05],
        [0.36, 0.08],
        [0.36, 0.4],
        [0.3, 0.48],
        [0.12, 0.51],
        [0.085, 0.54],
        [0.085, 0.6],
        [0.15, 0.64],
        [0.15, 0.71],
        [0.1, 0.75],
        [0, 0.75],
      ],
      64,
    );
    const saddleGeometry = new BoxGeometry(0.95, 0.05, HALF * 2 + 0.34);
    const lineGeometry = new BufferGeometry();
    // The line it hangs from is lost a little way up: it comes down out of the page, not from a point on it.
    lineGeometry.setAttribute("position", new Float32BufferAttribute([0, 0.75, 0, 0, 4.4, 0], 3));
    lineGeometry.setAttribute("color", new Float32BufferAttribute([1, 1, 1, 0.6, 1, 1, 1, 0], 4));
    const lineMaterial = new LineBasicMaterial({ vertexColors: true, transparent: true });
    const test = new Group();
    const saddle = new Mesh(saddleGeometry, polished);
    saddle.position.y = 0.025;
    test.add(new Mesh(weightGeometry, polished), saddle, new Line(lineGeometry, lineMaterial));
    test.position.x = TEST_AT;
    world.add(test);

    // ——— State ———
    let want: SpanState = { station: 0, drift: 0 };
    let fresh = true;
    let station = 0;
    let clock = 0;
    let fitted = 0;
    let ticked = 0;
    let travelling = false;
    let report: ((marks: SpanMarks) => void) | null = null;
    const marks: SpanMarks = { x: 0, y: 0, shown: 0, sag: 0, load: 0, ends: [{ x: 0, y: 0, shown: 0 }, { x: 0, y: 0, shown: 0 }] };
    const studio: [number, number] = [0.16, 0.5];
    const lean = { x: 0, y: 0 };
    const at = JOINTS.map(() => new Vector3());
    const hand = new Object3D();
    const upright = new Vector3(0, 1, 0);
    const along = new Vector3();
    const end = new Vector3();
    const turn = new Quaternion();
    const aim = new Vector3();
    const right = new Vector3();
    const above = new Vector3();
    const corner = new Vector3();
    const seen = Array.from({ length: 8 }, () => new Vector3());
    const box: Box = [0, 0, 0, 0, 0, 0];
    const dir = new Vector3();
    const low = new Vector3();
    const last = { yaw: 0, pitch: 0, distance: 0 };

    /** A member from one joint towards the other: `grown` of the way there, `thick` through. */
    const lay = (k: number, from: Vector3, to: Vector3, grown: number, thick: number) => {
      end.copy(from).lerp(to, grown);
      along.copy(end).sub(from);
      const length = along.length();
      hand.position.copy(from).addScaledVector(along, 0.5);
      hand.quaternion.copy(length > 1e-5 ? turn.setFromUnitVectors(upright, along.divideScalar(length)) : turn.identity());
      hand.scale.set(thick, Math.max(length, 1e-5), thick);
      hand.updateMatrix();
      tubes.setMatrixAt(k, hand.matrix);
    };

    const update: View["update"] = ({ time, dt, width, height, pointer, rect, calm }) => {
      const snap = calm || fresh;
      const ease = (rate: number) => (snap ? 1 : 1 - Math.exp(-rate * dt));
      station += (want.station - station) * ease(3.4);
      if (!calm) clock += dt;
      const state = condition(station);

      // ——— The loads, and what the bridge is carrying ———
      let press = SELF;
      let crossing = 0;
      const lowered = smooth(unit(state.tested / 0.8));
      const resting = smooth(unit((state.tested - 0.8) / 0.2));
      press += TEST_WEIGHT * resting * give(TEST_AT);
      for (const load of loads) {
        const wanted = load.order < state.loads[load.lane] ? 1 : 0;
        crossing += wanted;
        load.size += (wanted - load.size) * ease(4);
        const lap = (((clock * SPEED) / ROAD + load.lap) % 1) * ROAD - ROAD / 2;
        // The second lane's traffic comes the other way.
        load.x = load.lane ? -lap : lap;
        press += WEIGHT * load.size * give(load.x);
      }
      const dip = (x: number) => -state.flex * press * give(x);

      // ——— The truss ———
      JOINTS.forEach((joint, j) => {
        const built = joint.lane ? smooth(unit(state.grown * (BAYS + 1.5) - joint.bay)) : 1;
        at[j].set(joint.x, joint.y + dip(joint.x), joint.z);
        hand.position.copy(at[j]);
        hand.quaternion.identity();
        hand.scale.setScalar(KNUCKLE * built);
        hand.updateMatrix();
        knuckles.setMatrixAt(j, hand.matrix);
      });
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
      let standing = 0;
      const ghost = ghostGeometry.attributes.position;
      MEMBERS.forEach((member, k) => {
        let grown = 1;
        let strong = 1;
        if (member.lane) grown = smooth(unit(state.grown * (BAYS + 1.5) - member.bay - 0.5));
        if (member.gap !== undefined) {
          grown = smooth(unit(state.braced * (GAP_COUNT + 0.6) - member.gap));
          // Until it is fitted its place is drawn; once it is, the drawing is folded away.
          const g = gaps.indexOf(member);
          const [a, b] = [at[member.a], grown >= 1 ? at[member.a] : at[member.b]];
          ghost.setXYZ(g * 2, a.x, a.y, a.z);
          ghost.setXYZ(g * 2 + 1, b.x, b.y, b.z);
        }
        if (member.weak !== undefined) {
          strong = smooth(unit(state.mended * (WEAK_COUNT + 0.6) - member.weak));
          // Under review a weak member shows itself.
          tint.copy(frail).lerp(flagged, state.reviewed * pulse * (1 - strong)).lerp(sound, strong);
          tubes.setColorAt(k, tint);
        }
        if (grown >= 1 && (member.gap !== undefined || member.lane)) standing += 1;
        lay(k, at[member.a], at[member.b], grown, THICK[member.role] * MathUtils.lerp(0.55, 1, strong));
      });
      tubes.instanceMatrix.needsUpdate = true;
      knuckles.instanceMatrix.needsUpdate = true;
      if (tubes.instanceColor) tubes.instanceColor.needsUpdate = true;
      ghost.needsUpdate = true;
      ghosts.computeLineDistances();
      ghostMaterial.opacity = 0.34 + 0.5 * state.reviewed * pulse;
      // A member landing is heard, though not every one when they go quickly.
      if (standing !== fitted) {
        if (!fresh && standing > fitted && time - ticked > 0.09) {
          ticked = time;
          cue("tick");
        }
        fitted = standing;
      }

      // ——— The deck: a plate to each bay, lying between its joints ———
      for (let lane = 0; lane < 2; lane++) {
        for (let i = 0; i < BAYS; i++) {
          const x = i - SPAN / 2;
          const [from, to] = [dip(x), dip(x + 1)];
          const laid = lane ? smooth(unit(state.grown * (BAYS + 1.5) - i - 1)) : 1;
          hand.position.set(x + 0.5, (from + to) / 2 + DECK - 0.025, lane ? -2 * HALF : 0);
          hand.rotation.set(0, 0, Math.atan2(to - from, 1));
          hand.scale.set(Math.hypot(1, to - from) * laid, 1, (HALF * 2 - 0.16) * laid);
          hand.updateMatrix();
          plates.setMatrixAt(lane * BAYS + i, hand.matrix);
        }
      }
      plates.instanceMatrix.needsUpdate = true;
      for (const { mesh, first } of later) {
        const there = first ? smooth(unit(state.grown * 12)) : smooth(unit((state.grown - 0.9) * 12));
        mesh.visible = there > 0.001;
        mesh.scale.setScalar(Math.max(there, 1e-3));
      }

      loads.forEach((load, k) => {
        // A load is small where it comes onto the road and where it leaves it.
        const edge = smooth(unit((ROAD / 2 - Math.abs(load.x)) / 1.2));
        hand.position.set(load.x, DECK + BALL + dip(load.x), load.lane ? -2 * HALF : 0);
        hand.quaternion.identity();
        hand.scale.setScalar(Math.max(1e-4, load.size * edge));
        hand.updateMatrix();
        balls.setMatrixAt(k, hand.matrix);
      });
      balls.instanceMatrix.needsUpdate = true;

      test.visible = state.tested > 0.002;
      test.position.y = RISE + THICK.chord + dip(TEST_AT) + (1 - lowered) * 4.6;

      // ——— The camera ———
      // The bridge is composed in the foot of the view; the rest of the view is the same picture carried on upwards.
      const room = MathUtils.clamp(want.room ?? height, 1, height);
      const aspect = width / room;
      const tight = unit((2.35 - aspect) / 0.95);
      const where = MathUtils.clamp(station, 0, KEYS.length - 1);
      const from = KEYS[Math.floor(where)];
      const to = KEYS[Math.min(KEYS.length - 1, Math.floor(where) + 1)];
      // It holds at a station for the first part of the way to the next, then travels.
      const t = smooth(unit((where - Math.floor(where) - 0.2) / 0.8));
      const over = !calm && Math.abs(pointer.x) < 1.1 && Math.abs(pointer.y) < 1.1;
      lean.x += ((over ? pointer.x : 0) - lean.x) * ease(3);
      lean.y += ((over ? pointer.y : 0) - lean.y) * ease(3);
      const angle = (key: Key, i: 0 | 1) => MathUtils.lerp(i ? key.pitch : key.yaw, key.tight[i], tight);
      const yaw = MathUtils.lerp(angle(from, 0), angle(to, 0), t) * RAD + lean.x * 0.06;
      const pitch = MathUtils.lerp(angle(from, 1), angle(to, 1), t) * RAD - lean.y * 0.035;
      dir.set(way * Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      right.crossVectors(upright, dir).normalize();
      above.crossVectors(dir, right);
      // The box it must hold in view, as its eight corners measured from the box's middle: across, up and towards the camera.
      for (let i = 0; i < 6; i++) box[i] = MathUtils.lerp(from.box[i], to.box[i], t);
      aim.set((way * (box[0] + box[1])) / 2, (box[2] + box[3]) / 2, (box[4] + box[5]) / 2);
      for (let i = 0; i < 8; i++) {
        corner.set(way * box[i & 1], box[2 + ((i >> 1) & 1)], box[4 + ((i >> 2) & 1)]).sub(aim);
        seen[i].set(corner.dot(right), corner.dot(above), corner.dot(dir));
      }
      // Far enough back that every corner is inside the view, and aside by however much leaves the box in the middle of it:
      // the near end of the span is larger on screen than the far end, so its middle is not the picture's.
      const half = Math.tan((FOV / 2) * RAD);
      const [wide, tall] = [half * aspect * FILL[0], half * FILL[1]];
      let distance = 1;
      let [asideX, asideY] = [0, 0];
      for (let pass = 0; pass < 4; pass++) {
        distance = 1;
        for (const c of seen) distance = Math.max(distance, c.z + Math.abs(c.x - asideX) / wide, c.z + Math.abs(c.y - asideY) / tall);
        let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
        for (const c of seen) {
          const depth = distance - c.z;
          x0 = Math.min(x0, (c.x - asideX) / depth);
          x1 = Math.max(x1, (c.x - asideX) / depth);
          y0 = Math.min(y0, (c.y - asideY) / depth);
          y1 = Math.max(y1, (c.y - asideY) / depth);
        }
        asideX += ((x0 + x1) / 2) * distance;
        asideY += ((y0 + y1) / 2) * distance;
      }
      aim.addScaledVector(right, asideX).addScaledVector(above, asideY);
      camera.position.copy(aim).addScaledVector(dir, distance);
      camera.lookAt(aim);
      camera.aspect = width / height;
      camera.fov = (2 * Math.atan((half * height) / room)) / RAD;
      if (room < height) camera.setViewOffset(width, height, 0, (room - height) / 2, width, height);
      else camera.clearViewOffset();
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
      world.updateMatrixWorld();
      /** Where a point of the bridge is on the screen. */
      const spot = (into: Spot, x: number, y: number, z: number) => {
        low.set(x, y, z).applyMatrix4(world.matrixWorld).project(camera);
        into.x = rect.left + (low.x * 0.5 + 0.5) * width;
        into.y = rect.top + (-low.y * 0.5 + 0.5) * height;
        into.shown = Math.abs(low.x) < 0.94 && low.y > -0.94 && low.y < 1 ? 1 : 0;
      };
      spot(marks, at[LOWEST].x, at[LOWEST].y, at[LOWEST].z + 0.13);
      marks.ends.forEach((end, i) => spot(end, (i ? 1 : -1) * (SPAN / 2), RISE + KNUCKLE, HALF));
      marks.sag = Math.round(-dip(0) * 100);
      marks.load = crossing;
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
        for (const geometry of [tubeGeometry, knuckleGeometry, plateGeometry, bankGeometry, wallGeometry, roadGeometry, seatGeometry, edges, datumGeometry, ghostGeometry, ballGeometry, weightGeometry, saddleGeometry, lineGeometry])
          geometry.dispose();
        for (const mesh of [tubes, knuckles, plates, balls]) mesh.dispose();
        for (const material of [chrome, polished, road, earth, shade, edgeMaterial, datumMaterial, ghostMaterial, lineMaterial]) material.dispose();
      },
    } satisfies SpanView;
  };
}
