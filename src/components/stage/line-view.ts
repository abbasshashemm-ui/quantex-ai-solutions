import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Euler,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  type MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
} from "three";
import { SHINE } from "@/components/hero/chrome-material";
import { hole, roundedRect, slab } from "./objects/shared";
import { GATES, PULSE, STRANDS } from "./line-constants";
import type { View, ViewFactory } from "./stage";

/**
 * The automation page's line. At first the business's tools float apart and the
 * work between them is a tangle of hand-made copies, each strand one piece of
 * information carried from one tool to another. As `order` goes to 1 the tools
 * stand in a row as gates and the strands pull straight into one bundle through
 * them; then an order runs down the line, and each gate it passes lights.
 */
export type LineView = View & {
  /** 0 = the tangle, 1 = the line. */
  setOrder: (amount: number) => void;
  /** Whether orders run down the line once it is straight (the visitor can stop it). */
  setRunning: (on: boolean) => void;
  /** Called each frame with the gates' centres in the view, in CSS pixels, for their labels. */
  onGates: (fn: ((gates: { x: number; y: number; lit: number }[]) => void) | null) => void;
};


const FOV = 30;
const SPACING = 1;
const LENGTH = SPACING * GATES;
/** Points each strand passes through, and points drawn along it. */
const KNOTS = 7;
const SAMPLES = 96;
const GATE_SIZE = 0.44;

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

export function lineView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  // The line runs the way the page reads.
  const way = rtl ? -1 : 1;
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 60);
    const rig = new Group();
    scene.add(rig);
    const random = seeded(7);

    // The gates: a square frame each, the line passing through its opening.
    const outline = roundedRect(GATE_SIZE, GATE_SIZE, 0.07);
    outline.holes.push(hole(roundedRect(GATE_SIZE * 0.62, GATE_SIZE * 0.62, 0.04)));
    const gateGeometry = slab(outline, 0.05, "round");
    gateGeometry.center();
    const gates = Array.from({ length: GATES }, (_, i) => {
      const material = tools.chrome();
      const mesh = new Mesh(gateGeometry, material);
      rig.add(mesh);
      const lined = new Vector3(way * (-LENGTH / 2 + SPACING * (i + 0.5)), 0, 0);
      const loose = new Vector3(
        way * (-LENGTH / 2 + SPACING * (i + 0.5)) + (random() - 0.5) * 1.6,
        (random() - 0.5) * 1.5,
        (random() - 0.5) * 2.2,
      );
      const spin = new Euler((random() - 0.5) * 2.4, (random() - 0.5) * 3, (random() - 0.5) * 2.4);
      return { mesh, material: material as MeshStandardMaterial, lined, loose, spin, lit: 0, drift: random() * Math.PI * 2 };
    });

    // The strands: in the tangle each runs between two tools by way of a loop; in the line, all lie in one bundle.
    const strandMaterial = new LineBasicMaterial({ color: "#d9d9dd", transparent: true, opacity: 0.5, depthWrite: false });
    const strands = Array.from({ length: STRANDS }, (_, j) => {
      const from = Math.floor(random() * GATES);
      let to = Math.floor(random() * (GATES - 1));
      if (to >= from) to += 1;
      const loose = Array.from({ length: KNOTS }, (_, k) => {
        if (k === 0) return gates[from].loose.clone();
        if (k === KNOTS - 1) return gates[to].loose.clone();
        return new Vector3((random() - 0.5) * LENGTH * 1.05, (random() - 0.5) * 2.2, (random() - 0.5) * 2.6);
      });
      const lane = new Vector3(0, (j - (STRANDS - 1) / 2) * 0.016, ((j % 3) - 1) * 0.016);
      const lined = Array.from({ length: KNOTS }, (_, k) => {
        const x = -LENGTH / 2 - 0.7 + ((LENGTH + 1.4) * k) / (KNOTS - 1);
        return new Vector3(way * x, 0, 0).add(lane);
      });
      const knots = loose.map((p) => p.clone());
      const curve = new CatmullRomCurve3(knots, false, "centripetal");
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(SAMPLES * 3), 3));
      const line = new Line(geometry, strandMaterial);
      line.frustumCulled = false;
      rig.add(line);
      // Each strand straightens a little after the one before it.
      return { loose, lined, knots, curve, geometry, line, delay: (j / STRANDS) * 0.35 };
    });

    // The order: a bead that runs down the line once it is straight.
    const beadMaterial = tools.chrome({ shine: SHINE.lit });
    const bead = new Mesh(new SphereGeometry(0.045, 24, 16), beadMaterial);
    rig.add(bead);

    let order = 0;
    let runs = true;
    let clock = 0;
    let shown = -1;
    let report: ((gates: { x: number; y: number; lit: number }[]) => void) | null = null;
    const point = new Vector3();
    const lean = { x: 0, y: 0 };
    const at = new Vector3();

    const update: View["update"] = ({ dt, time, pointer, calm, width, height }) => {
      const k = 1 - Math.exp(-5 * dt);
      const live = calm ? 0 : 1;
      shown = calm || shown < 0 ? order : shown + (order - shown) * k;
      const whole = ease(MathUtils.clamp(shown, 0, 1));

      // Looking along the line from its start, a little above, so it runs away into the distance.
      // The narrower the view, the more end-on the look, so the whole line still fits across.
      const aspect = width / Math.max(1, height);
      const wide = MathUtils.clamp((aspect - 1.2) / 1.6, 0, 1);
      const back = MathUtils.lerp(8.6, 7.2, wide);
      near(pointer, lean, k, live);
      camera.aspect = aspect;
      camera.fov = FOV;
      camera.position.set(
        way * (-back * MathUtils.lerp(0.84, 0.62, wide) + lean.x),
        1.15 + lean.y + (1 - whole) * 0.4,
        back * MathUtils.lerp(0.36, 0.62, wide),
      );
      at.set(way * MathUtils.lerp(1.1, 0.55, wide), -0.05, 0);
      camera.lookAt(at);
      camera.updateProjectionMatrix();

      gates.forEach((gate, i) => {
        const t = ease(MathUtils.clamp(shown * 1.25 - (i / GATES) * 0.25, 0, 1));
        gate.mesh.position.lerpVectors(gate.loose, gate.lined, t);
        gate.mesh.position.y += Math.sin(time * 0.6 + gate.drift) * 0.06 * (1 - t) * live;
        const loose = 1 - t;
        gate.mesh.rotation.set(
          gate.spin.x * loose + time * 0.15 * loose * live,
          Math.PI / 2 + gate.spin.y * loose,
          gate.spin.z * loose,
        );
      });

      strands.forEach((strand) => {
        const t = ease(MathUtils.clamp((shown - strand.delay) / 0.62, 0, 1));
        strand.knots.forEach((knot, n) => {
          knot.lerpVectors(strand.loose[n], strand.lined[n], t);
          // The loose strands sway; the straight ones hold still.
          knot.y += Math.sin(time * 0.7 + n + strand.delay * 9) * 0.05 * (1 - t) * live;
        });
        const positions = strand.geometry.attributes.position as BufferAttribute;
        for (let s = 0; s < SAMPLES; s += 1) {
          strand.curve.getPoint(s / (SAMPLES - 1), point);
          positions.setXYZ(s, point.x, point.y, point.z);
        }
        positions.needsUpdate = true;
      });
      strandMaterial.opacity = 0.32 + whole * 0.3;

      // The order runs only along a straight line, and only while the line is running.
      const running = MathUtils.clamp((shown - 0.88) / 0.12, 0, 1) * (runs ? 1 : 0);
      if (runs) clock += dt;
      const run = (clock / PULSE) % 1;
      const x = -LENGTH / 2 - 0.4 + (LENGTH + 0.8) * run;
      bead.position.set(way * x, 0, 0);
      bead.scale.setScalar(running);
      bead.visible = running > 0.01;

      gates.forEach((gate) => {
        const passing = running > 0 ? Math.max(0, 1 - Math.abs(way * gate.lined.x - x) / 0.35) : 0;
        gate.lit += (passing - gate.lit) * (calm ? 1 : Math.min(1, dt * 14));
        gate.material.envMapIntensity = MathUtils.lerp(SHINE.rest, SHINE.lit + 0.35, gate.lit);
      });

      if (report) {
        report(
          gates.map((gate) => {
            point.copy(gate.mesh.position).project(camera);
            return {
              x: (point.x * 0.5 + 0.5) * width,
              y: (-point.y * 0.5 + 0.5) * height,
              lit: gate.lit,
            };
          }),
        );
      }
    };

    return {
      scene,
      camera,
      update,
      studio: [0.25, 0.6],
      setRunning: (on: boolean) => {
        runs = on;
      },
      setOrder: (amount: number) => {
        order = MathUtils.clamp(amount, 0, 1);
      },
      onGates: (fn) => {
        report = fn;
      },
      dispose: () => {
        gateGeometry.dispose();
        gates.forEach((gate) => gate.material.dispose());
        strands.forEach((strand) => strand.geometry.dispose());
        strandMaterial.dispose();
        bead.geometry.dispose();
        beadMaterial.dispose();
      },
    } satisfies LineView;
  };
}

/** The camera leans a little towards the pointer while it is over the view. */
function near(pointer: { x: number; y: number }, lean: { x: number; y: number }, k: number, live: number) {
  const over = Math.abs(pointer.x) < 1.4 && Math.abs(pointer.y) < 1.4;
  lean.x += ((over ? pointer.x * 0.35 : 0) * live - lean.x) * k;
  lean.y += ((over ? -pointer.y * 0.2 : 0) * live - lean.y) * k;
}
