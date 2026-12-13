import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  EdgesGeometry,
  Group,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  NoBlending,
  PerspectiveCamera,
  Scene,
  Shape,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { gunmetalMaterial } from "@/components/hero/chrome-material";
import { cue } from "@/components/sound/sound";
import { BUILT, GAP, LENGTH, PARTS, RADIUS, SPINDLE } from "./drawing-parts";
import { arc, disc, edge, hole, lathe, merge, slab, type Point } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * The custom software page's assembly: six machined parts on one axis, seen
 * the way an engineering drawing shows them. Each part is either still on the
 * drawing (white outline and edges, nothing behind them hidden lines would
 * show) or built (chrome), and turns from one into the other. The assembly
 * comes apart along its axis, closes up, and can be looked at from three
 * quarters or flat from the side, as an elevation.
 *
 * The camera fits the assembly into the room the page leaves it and reports
 * where its parts are on screen, so the page can hang numbers and dimension
 * lines on them.
 */
export type DrawingState = {
  /** 1: seen flat from the side. 0: from three quarters. */
  flat: number;
  /** 0: closed up. 1: fully apart. */
  explode: number;
  /** How many parts are built, counted from the first: the rest are lines. */
  made: number;
  /**
   * Apart, the parts stand this many CSS pixels from one middle to the next across the screen,
   * so each can stand over a column of the page. 0: they stand a set gap apart.
   */
  pitch: number;
  /** With `pitch`: where across the view, in CSS pixels, the middle of the row of parts stands. */
  middle: number;
  /** Whether the assembly runs: it turns on its axis at speed. */
  spin: boolean;
  /** How far down the page the visitor is, in screens: the studio's reflections travel with it. */
  drift: number;
};

export type DrawingMarks = {
  /** Each part's middle on the axis, and its radius, in CSS pixels across the view. */
  parts: { x: number; y: number; r: number }[];
  /** The axis' two ends, and the point between the last part built on the opening screen and the next. */
  start: number;
  end: number;
  split: number;
  /** The assembly's highest and lowest points. */
  top: number;
  bottom: number;
  /** How many parts are built so far. */
  made: number;
};

/** Space to keep clear inside the view, in CSS pixels. */
export type DrawingRoom = { top: number; right: number; bottom: number; left: number };

export type DrawingView = View & {
  set: (state: DrawingState) => void;
  setRoom: (room: DrawingRoom) => void;
  /** Called each frame with where the parts are, for what the page hangs on them. */
  onMarks: (fn: ((marks: DrawingMarks) => void) | null) => void;
};

const FOV = 9;
const TURN = Math.PI * 2;
/** Segments round a turned part. */
const ROUND = 96;
/** The cut on a plate's edges. */
const CUT = 0.012;
/** The outline's width, in CSS pixels. */
const OUTLINE = 1.2;
/** How fast parts are built, in parts a second. */
const PACE = 3;
/** How fast the assembly turns on its axis at rest and when it runs, in radians a second. */
const IDLE = 0.1;
const RUN = 1.1;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** A turned profile of [radius, along] points, laid along x. */
const turned = (profile: Point[]) => lathe(profile, ROUND).rotateZ(-Math.PI / 2);
/** A plate cut from an outline, `depth` thick along x, its back face at x = `at`. */
const plate = (shape: Shape, depth: number, at = 0) =>
  slab(shape, depth - CUT * 2, edge("chamfer", CUT))
    .rotateY(Math.PI / 2)
    .translate(at + depth / 2, 0, 0);
const outlined = (points: Point[]) => new Shape(points.map(([x, y]) => new Vector2(x, y)));

/** The six parts, each from x = 0 at its back face to its own length. */
function buildParts(): BufferGeometry[] {
  // 1. The mounting plate: six bolt holes, a hub, and the spindle.
  const mount = disc(0.8);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TURN;
    mount.holes.push(hole(disc(0.07, Math.cos(a) * 0.64, Math.sin(a) * 0.64)));
  }
  const first = merge([
    plate(mount, 0.19),
    turned([
      [0.5, 0.17],
      [0.5, 0.44],
      [0.44, 0.5],
      [SPINDLE.radius, 0.5],
      [SPINDLE.radius, SPINDLE.end - 0.04],
      [SPINDLE.radius - 0.04, SPINDLE.end],
      [0, SPINDLE.end],
    ]),
  ]);

  // 2. The body: a grooved barrel with a wider shoulder, bored through and counterbored at the front.
  const grooves = [0, 1, 2, 3].flatMap((k): Point[] => {
    const at = 0.3 + k * 0.18;
    return [
      [0.7, at],
      [0.655, at + 0.03],
      [0.655, at + 0.07],
      [0.7, at + 0.1],
    ];
  });
  const body = turned([
    [0.2, 0],
    [0.66, 0],
    [0.7, 0.04],
    ...grooves,
    [0.7, 1.06],
    [0.78, 1.12],
    [0.78, 1.64],
    [0.72, 1.7],
    [0.52, 1.7],
    [0.52, 1.3],
    [0.2, 1.3],
    [0.2, 0],
  ]);

  // 3. The collar: a ring with three slots cut in from its rim.
  const slot = 0.2;
  const rim: Point[] = [];
  for (let k = 0; k < 3; k += 1) {
    const mid = Math.PI / 2 + (k * TURN) / 3;
    rim.push(...arc(0, 0, 0.74, mid - TURN / 3 + slot, mid - slot), ...arc(0, 0, 0.54, mid - slot, mid + slot));
  }
  const ring = outlined(rim);
  ring.holes.push(hole(disc(0.3)));
  const collar = plate(ring, 0.34);

  // 4. The coupling: twelve splines on a thin flange.
  const splines = outlined(
    Array.from({ length: 192 }, (_, i): Point => {
      const a = (i / 192) * TURN;
      const r = 0.54 + 0.055 * Math.cos(a * 12);
      return [Math.cos(a) * r, Math.sin(a) * r];
    }),
  );
  splines.holes.push(hole(disc(0.18)));
  const coupling = merge([
    turned([
      [0.18, 0],
      [0.64, 0],
      [0.66, 0.02],
      [0.66, 0.08],
      [0.18, 0.08],
      [0.18, 0],
    ]),
    plate(splines, 0.52, 0.08),
  ]);

  // 5. The bearing: two races and nine balls between them.
  const bearing = merge([
    turned([
      [0.6, 0],
      [0.74, 0],
      [0.76, 0.02],
      [0.76, 0.34],
      [0.74, 0.36],
      [0.6, 0.36],
      [0.6, 0],
    ]),
    turned([
      [0.2, 0],
      [0.36, 0],
      [0.36, 0.36],
      [0.2, 0.36],
      [0.2, 0],
    ]),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * TURN;
      return new SphereGeometry(0.115, 32, 20).translate(0.18, Math.cos(a) * 0.48, Math.sin(a) * 0.48);
    }),
  ]);

  // 6. The end cap: a rim, a dome and a knob, bored at the back for the spindle's end.
  const dome = Array.from({ length: 9 }, (_, i): Point => {
    const t = (i / 8) * (Math.PI / 2);
    return [0.2 + 0.4 * Math.cos(t), 0.27 + 0.37 * Math.sin(t)];
  });
  const cap = turned([
    [0, 0.3],
    [0.17, 0.3],
    [0.17, 0],
    [0.62, 0],
    [0.66, 0.04],
    [0.66, 0.22],
    ...dome,
    [0.2, 0.68],
    [0.26, 0.72],
    [0.26, 0.78],
    [0.22, 0.82],
    [0, 0.82],
  ]);

  return [first, body, collar, coupling, bearing, cap];
}

/**
 * The same solid, with each point given the direction its skin is pushed out
 * in: one direction for every corner that meets at a point, so the skin stays
 * closed across hard edges. The directions take the place of the normals.
 */
function skinOf(solid: BufferGeometry): BufferGeometry {
  const corners = solid.index ? solid.toNonIndexed() : solid;
  const p = corners.attributes.position.array;
  const sums = new Map<string, [number, number, number]>();
  const keys: string[] = [];
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i];
    const uy = p[i + 4] - p[i + 1];
    const uz = p[i + 5] - p[i + 2];
    const vx = p[i + 6] - p[i];
    const vy = p[i + 7] - p[i + 1];
    const vz = p[i + 8] - p[i + 2];
    // The face's normal, as long as the face is large.
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let c = 0; c < 9; c += 3) {
      const key = `${Math.round(p[i + c] * 4e3)},${Math.round(p[i + c + 1] * 4e3)},${Math.round(p[i + c + 2] * 4e3)}`;
      keys.push(key);
      const sum = sums.get(key);
      if (sum) {
        sum[0] += n[0];
        sum[1] += n[1];
        sum[2] += n[2];
      } else sums.set(key, [n[0], n[1], n[2]]);
    }
  }
  const out = new Float32Array(p.length);
  keys.forEach((key, i) => {
    const [x, y, z] = sums.get(key) as [number, number, number];
    const length = Math.hypot(x, y, z) || 1;
    out[i * 3] = x / length;
    out[i * 3 + 1] = y / length;
    out[i * 3 + 2] = z / length;
  });
  const skin = new BufferGeometry();
  skin.setAttribute("position", corners.attributes.position);
  skin.setAttribute("normal", new BufferAttribute(out, 3));
  return skin;
}

export function drawingView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  // The assembly runs the way the page reads: its first part is where a line starts.
  const way = rtl ? -1 : 1;
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 1, 400);
    const assembly = new Group();
    scene.add(assembly);

    // ——— What a part is drawn with ———
    // The outline is the part's own skin, pushed out a line's width and seen from inside.
    const inflate = { value: 0 };
    const outlineMaterial = () => {
      const material = new MeshBasicMaterial({ color: 0xffffff, side: BackSide, transparent: true });
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uInflate = inflate;
        shader.vertexShader = shader.vertexShader
          .replace("void main() {", "uniform float uInflate;\nvoid main() {")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\n\ttransformed += normal * uInflate;");
      };
      return material;
    };
    // The paper: it draws nothing, and clears what is behind the part, so hidden lines stay hidden.
    const paper = new MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0,
      blending: NoBlending,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });

    const parts = buildParts().map((solid, i) => {
      const group = new Group();
      // The collar is cut from darker steel.
      const metal = (i === 2 ? gunmetalMaterial(tools.environment) : tools.chrome()) as MeshStandardMaterial;
      metal.transparent = true;
      const skin = skinOf(solid);
      const edges = new EdgesGeometry(solid, 25);
      const outline = outlineMaterial();
      const ink = new LineBasicMaterial({ color: 0xffffff, transparent: true });
      const built = new Mesh(solid, metal);
      const drawn = [new Mesh(skin, outline), new Mesh(solid, paper), new LineSegments(edges, ink)];
      // Outlines first, then the paper over what they should not show, then the edges and the metal.
      drawn.forEach((object, order) => {
        object.renderOrder = order;
      });
      built.renderOrder = 3;
      group.add(built, ...drawn);
      assembly.add(group);
      return { group, solid, skin, edges, metal, outline, ink, built, drawn, shown: -1 };
    });

    // The centre line, through and beyond the assembly.
    const axisGeometry = new BufferGeometry();
    axisGeometry.setAttribute("position", new BufferAttribute(new Float32Array(6), 3));
    axisGeometry.setAttribute("lineDistance", new BufferAttribute(new Float32Array(2), 1));
    const axisMaterial = new LineDashedMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, dashSize: 0.16, gapSize: 0.07 });
    const axis = new Line(axisGeometry, axisMaterial);
    axis.frustumCulled = false;
    scene.add(axis);

    // ——— State ———
    let want: DrawingState = { flat: 0, explode: 0.28, made: BUILT, pitch: 0, middle: 0, spin: false, drift: 0 };
    let wantRoom: DrawingRoom = { top: 24, right: 24, bottom: 24, left: 24 };
    const room: DrawingRoom = { ...wantRoom };
    let fresh = true;
    let flat = 0;
    let explode = 0;
    let made = 0;
    // How far the parts' middles are spread evenly (0: by their gaps), and how far apart that is along the axis.
    let even = 0;
    let spacing = (LENGTH + GAP * (PARTS.length - 1)) / PARTS.length;
    let speed = 0;
    let turn = 0;
    let distance = 30;
    let travelling = false;
    let report: ((marks: DrawingMarks) => void) | null = null;
    const marks: DrawingMarks = { parts: parts.map(() => ({ x: 0, y: 0, r: 0 })), start: 0, end: 0, split: 0, top: 0, bottom: 0, made: 0 };
    const middles = parts.map(() => 0);
    const studio: [number, number] = [0.16, 0.5];
    const lean = { x: 0, y: 0 };
    const aim = new Vector3();
    const dir = new Vector3();
    const right = new Vector3();
    const up = new Vector3();
    const point = new Vector3();
    const box = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    const rim = Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * TURN) * RADIUS, Math.sin((i / 12) * TURN) * RADIUS]);

    const place = () => {
      camera.position.copy(aim).addScaledVector(dir, distance);
      camera.lookAt(aim);
      camera.updateMatrixWorld();
    };
    /** The assembly's outline on screen, -1..1 each way: its two end circles hold all of it. */
    const measure = (half: number) => {
      box.minX = box.minY = Infinity;
      box.maxX = box.maxY = -Infinity;
      for (const x of [-half, half]) {
        for (const [y, z] of rim) {
          point.set(x, y, z).project(camera);
          box.minX = Math.min(box.minX, point.x);
          box.maxX = Math.max(box.maxX, point.x);
          box.minY = Math.min(box.minY, point.y);
          box.maxY = Math.max(box.maxY, point.y);
        }
      }
    };

    const update: View["update"] = ({ dt, width, height, pointer, calm }) => {
      const snap = calm || fresh;
      const k = snap ? 1 : 1 - Math.exp(-3.2 * dt);
      const before = { flat, explode, even };
      flat += (want.flat - flat) * k;
      explode += (want.explode - explode) * k;
      even += ((want.pitch > 0 ? 1 : 0) - even) * k;
      room.top += (wantRoom.top - room.top) * k;
      room.right += (wantRoom.right - room.right) * k;
      room.bottom += (wantRoom.bottom - room.bottom) * k;
      room.left += (wantRoom.left - room.left) * k;
      const pace = snap ? Infinity : PACE * dt;
      made += MathUtils.clamp(want.made - made, -pace, pace);
      speed += ((calm ? 0 : want.spin ? RUN : IDLE) - speed) * (snap ? 1 : 1 - Math.exp(-2 * dt));
      turn = (turn + speed * dt) % TURN;
      // Sharp while the camera moves: blended with the last frame, every edge would leave an echo.
      travelling = Math.abs(flat - before.flat) + Math.abs(explode - before.explode) + Math.abs(even - before.even) > 0.002;

      // ——— The parts: where each stands, and how far it is built ———
      // By their gaps, or with their middles evenly spread; either way the whole is centred.
      let at = 0;
      let back = Infinity;
      let front = -Infinity;
      parts.forEach((_, i) => {
        const length = PARTS[i].length;
        const spread = (i - (parts.length - 1) / 2) * spacing;
        middles[i] = MathUtils.lerp(at + length / 2, spread, smooth(even));
        back = Math.min(back, middles[i] - length / 2);
        front = Math.max(front, middles[i] + length / 2);
        at += length + GAP * explode;
      });
      const total = front - back;
      const shift = (back + front) / 2;
      parts.forEach((part, i) => {
        middles[i] -= shift;
        part.group.position.x = middles[i] - PARTS[i].length / 2;
        const amount = smooth(MathUtils.clamp(made - i, 0, 1));
        if (amount === part.shown) return;
        if (!fresh && part.shown < 0.5 && amount >= 0.5) cue("tick");
        part.shown = amount;
        part.built.visible = amount > 0;
        part.metal.opacity = amount;
        part.outline.opacity = part.ink.opacity = 1 - amount;
        for (const object of part.drawn) object.visible = amount < 1;
      });
      assembly.rotation.x = turn;
      const reach = total / 2 + 0.5;
      axisGeometry.attributes.position.setXYZ(0, -reach, 0, 0).setXYZ(1, reach, 0, 0).needsUpdate = true;
      axisGeometry.attributes.lineDistance.setX(1, reach * 2).needsUpdate = true;

      // ——— The camera ———
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // A wide view is looked at more from the side, a narrow one more from the end, where the axis runs down the screen.
      const wide = MathUtils.clamp((camera.aspect - 1.3) / 1.1, 0, 1);
      const turned3 = 1 - smooth(flat);
      const over = !calm && Math.abs(pointer.x) < 1.1 && Math.abs(pointer.y) < 1.1;
      lean.x += ((over ? pointer.x : 0) - lean.x) * k;
      lean.y += ((over ? pointer.y : 0) - lean.y) * k;
      const yaw = MathUtils.degToRad(MathUtils.lerp(52, 32, wide)) * turned3 + lean.x * 0.1 * (0.3 + 0.7 * turned3);
      // Spread over the page's columns it is seen from nearly level, so the axis runs straight across.
      const pitch = MathUtils.degToRad(MathUtils.lerp(MathUtils.lerp(30, 16, wide), 7, smooth(even))) * turned3 - lean.y * 0.05 * (0.3 + 0.7 * turned3);
      dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), way * Math.cos(yaw) * Math.cos(pitch));

      // Fitted to the room it has: twice over, since a nearer camera sees a little more of the ends.
      const half = Math.tan(MathUtils.degToRad(FOV / 2));
      const left = -1 + (2 * room.left) / width;
      const rightEdge = 1 - (2 * room.right) / width;
      const low = -1 + (2 * room.bottom) / height;
      const high = 1 - (2 * room.top) / height;
      aim.set(0, 0, 0);
      for (let pass = 0; pass < 2; pass += 1) {
        place();
        measure(total / 2);
        const scale = Math.max((box.maxX - box.minX) / Math.max(0.05, rightEdge - left), (box.maxY - box.minY) / Math.max(0.05, high - low));
        distance *= scale;
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        aim
          .addScaledVector(right, ((box.minX + box.maxX) / 2 / scale - (left + rightEdge) / 2) * distance * half * camera.aspect)
          .addScaledVector(up, ((box.minY + box.maxY) / 2 / scale - (low + high) / 2) * distance * half);
      }
      place();
      const perPixel = (2 * distance * half) / height;
      const across = (x: number) => (point.set(x, 0, 0).project(camera).x * 0.5 + 0.5) * width;
      const last = parts.length - 1;
      if (want.pitch > 0) {
        // Over the page's columns: the first and last parts' middles are measured on screen, the row is
        // moved to stand where the page wants it, and its spacing along the axis is corrected for the next frame.
        const from = across(middles[0]);
        const to = across(middles[last]);
        aim.addScaledVector(right, ((from + to) / 2 - want.middle) * perPixel * smooth(even));
        place();
        const apart = Math.abs(to - from) / last;
        if (even > 0.9 && apart > 1) spacing += (spacing * (want.pitch / apart) - spacing) * k;
        else spacing += (want.pitch / Math.max(1, Math.abs(across(1) - across(0))) - spacing) * k;
      }
      inflate.value = OUTLINE * perPixel;
      // The studio turns as the page goes by and as the assembly runs, so the reflections travel over the parts.
      studio[1] = 0.5 + want.drift * 0.25 + turn * 0.12;

      fresh = false;
      if (!report) return;
      measure(total / 2);
      marks.top = (-box.maxY * 0.5 + 0.5) * height;
      marks.bottom = (-box.minY * 0.5 + 0.5) * height;
      marks.start = across(-total / 2);
      marks.end = across(total / 2);
      marks.split = across((middles[BUILT - 1] + PARTS[BUILT - 1].length / 2 + middles[BUILT] - PARTS[BUILT].length / 2) / 2);
      marks.made = made;
      marks.parts.forEach((centre, i) => {
        point.set(middles[i], 0, 0).project(camera);
        centre.x = (point.x * 0.5 + 0.5) * width;
        centre.y = (-point.y * 0.5 + 0.5) * height;
        centre.r = Math.max(...PARTS[i].outline.map((step) => step[2])) / perPixel;
      });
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
      setRoom: (next) => {
        wantRoom = next;
      },
      onMarks: (fn) => {
        report = fn;
      },
      dispose: () => {
        for (const part of parts) {
          part.solid.dispose();
          part.skin.dispose();
          part.edges.dispose();
          part.metal.dispose();
          part.outline.dispose();
          part.ink.dispose();
        }
        paper.dispose();
        axisGeometry.dispose();
        axisMaterial.dispose();
      },
    } satisfies DrawingView;
  };
}
