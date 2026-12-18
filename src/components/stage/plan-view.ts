import { BoxGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene } from "three";
import { POLISH, SHINE, chromeMaterial, inkMaterial } from "../hero/chrome-material";
import { merge } from "./objects";
import { planPartAt } from "./plan-parts";
import type { View, ViewFactory } from "./stage";

/**
 * The case study's drawing being checked: a floor plan in dull grey, its walls
 * slightly off. As the visitor scrolls, it is checked part by part (setbacks,
 * parking, corridors, stairs, rooms): each part straightens into chrome and a
 * dimension line is drawn over it, the way the platform measures a drawing.
 */
export type PlanView = View & { setProgress: (p: number) => void };

/** How brightly the studio lights the sheet the plan is drawn on. */
const PAPER = 2.4;

type Wall = [number, number, number, number];

/** The plan, x across, z towards the viewer; each group is one kind of check. */
const GROUPS: { walls: Wall[]; dim: Wall }[] = [
  // Setbacks: the outer walls.
  {
    walls: [
      [-1, -0.65, 1, -0.65],
      [1, -0.65, 1, 0.65],
      [1, 0.65, -1, 0.65],
      [-1, 0.65, -1, -0.65],
    ],
    dim: [-1, 0.82, 1, 0.82],
  },
  // Parking stalls.
  {
    walls: [-0.45, -0.15, 0.15, 0.45].map((z) => [-1, z, -0.62, z] as Wall),
    dim: [-1.16, -0.45, -1.16, -0.15],
  },
  // Corridor walls.
  {
    walls: [
      [-0.3, -0.65, -0.3, -0.1],
      [-0.3, 0.12, -0.3, 0.65],
      [-0.3, 0.05, 0.25, 0.05],
      [0.4, 0.05, 1, 0.05],
    ],
    dim: [-0.3, -0.05, 0.25, -0.05],
  },
  // Stairs.
  {
    walls: [0, 1, 2, 3, 4].map((k) => [0.55, -0.58 + k * 0.08, 0.92, -0.58 + k * 0.08] as Wall),
    dim: [1.12, -0.58, 1.12, -0.26],
  },
  // Rooms.
  {
    walls: [
      [0.4, 0.05, 0.4, 0.65],
      [0.4, -0.2, 0.4, -0.65],
    ],
    dim: [0.4, 0.78, 1, 0.78],
  },
];

function wallGeometry([x1, z1, x2, z2]: Wall, height: number, thick: number) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const g = new BoxGeometry(len + thick, height, thick);
  g.rotateY(-Math.atan2(z2 - z1, x2 - x1));
  g.translate((x1 + x2) / 2, height / 2, (z1 + z2) / 2);
  return g;
}

function dimensionGeometry([x1, z1, x2, z2]: Wall) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const bar = new BoxGeometry(len, 0.008, 0.008);
  const a = new BoxGeometry(0.008, 0.008, 0.07);
  a.translate(-len / 2, 0, 0);
  const b = new BoxGeometry(0.008, 0.008, 0.07);
  b.translate(len / 2, 0, 0);
  const g = merge([bar, a, b]);
  g.rotateY(-Math.atan2(z2 - z1, x2 - x1));
  return { geometry: g, centre: [(x1 + x2) / 2, (z1 + z2) / 2] as const };
}

/**
 * `unproven` names a part the drawing does not show enough to check: it is
 * left grey and off, with no dimension, for a person to decide.
 */
export function planView({ unproven = -1 }: { unproven?: number } = {}): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(24, 1, 0.1, 40);
    const plan = new Group();
    scene.add(plan);

    // A wall before its check, and once it has passed.
    const dull = { color: 0x6a / 255, metalness: 0.2, roughness: 0.8, env: SHINE.rest };
    const chrome = { color: 1, metalness: 1, roughness: POLISH, env: SHINE.lit };

    const paper = new Mesh(
      new BoxGeometry(2.5, 0.02, 1.85),
      inkMaterial(tools.environment, { color: "#1b1b1b", roughness: 0.9, shine: PAPER }),
    );
    paper.position.y = -0.011;
    plan.add(paper);

    const groups = GROUPS.map((group, g) => {
      const material = chromeMaterial(tools.environment, { color: "#6a6a6a", roughness: dull.roughness, shine: dull.env });
      material.metalness = dull.metalness;
      const walls = group.walls.map((wall, i) => {
        const thin = g === 1 || g === 3;
        const mesh = new Mesh(wallGeometry(wall, thin ? 0.02 : 0.12, thin ? 0.015 : 0.03), material);
        // Off: shifted and turned a little, until it is checked.
        const seed = Math.sin((g + 1) * 12.9 + i * 78.2) * 43758.5;
        const r = seed - Math.floor(seed);
        mesh.userData.off = { x: (r - 0.5) * 0.06, z: (0.5 - r) * 0.05, turn: (r - 0.5) * 0.08 };
        plan.add(mesh);
        return mesh;
      });
      const dim = dimensionGeometry(group.dim);
      const dimMaterial = tools.chrome({ shine: SHINE.lit });
      const line = new Mesh(dim.geometry, dimMaterial);
      line.position.set(dim.centre[0], 0.2, dim.centre[1]);
      line.scale.setScalar(0.0001);
      plan.add(line);
      return { walls, material, line, dimMaterial, on: 0 };
    });

    let progress = 0;

    const update: View["update"] = ({ dt, time, pointer, calm, width, height }) => {
      const k = 1 - Math.exp(-4 * dt);
      const live = calm ? 0 : 1;
      const aspect = width / Math.max(1, height);
      const distance = 3.6 / Math.min(1, aspect / 1.5);
      const near = Math.abs(pointer.x) < 1.4 && Math.abs(pointer.y) < 1.4;
      const angle = -0.5 + progress * 0.7 + (near ? pointer.x * 0.12 : 0) * live;
      camera.position.set(Math.sin(angle) * distance * 0.8, distance * 0.75, Math.cos(angle) * distance * 0.8);
      camera.lookAt(0, 0, 0.05);

      groups.forEach((group, g) => {
        const goal = g === unproven ? 0 : planPartAt(progress, g);
        group.on += (goal - group.on) * (calm ? 1 : k);
        const t = group.on;
        group.material.color.setScalar(MathUtils.lerp(dull.color, chrome.color, t));
        group.material.metalness = MathUtils.lerp(dull.metalness, chrome.metalness, t);
        group.material.roughness = MathUtils.lerp(dull.roughness, chrome.roughness, t);
        group.material.envMapIntensity = MathUtils.lerp(dull.env, chrome.env, t);
        group.walls.forEach((wall) => {
          const off = wall.userData.off as { x: number; z: number; turn: number };
          wall.position.set(off.x * (1 - t), 0, off.z * (1 - t));
          wall.rotation.y = off.turn * (1 - t);
          wall.scale.y = 0.45 + 0.55 * t;
        });
        const drawn = MathUtils.clamp(t * 1.4 - 0.4, 0, 1);
        group.line.scale.set(Math.max(0.0001, drawn), 1, 1);
        group.line.position.y = 0.2 + Math.sin(time * 1.2 + g) * 0.01 * live;
      });
    };

    return {
      scene,
      camera,
      // Seen from above, the walls' tops reflect what is over the far side of
      // the plan: the studio leans towards the viewer so that is the bright
      // sky just over the horizon line, and the walls' sides take the black
      // under it.
      studio: [0.5, 0],
      update,
      setProgress: (p) => {
        progress = MathUtils.clamp(p, 0, 1);
      },
      dispose: () => {
        paper.geometry.dispose();
        (paper.material as MeshStandardMaterial).dispose();
        groups.forEach((group) => {
          group.walls.forEach((w) => w.geometry.dispose());
          group.material.dispose();
          group.line.geometry.dispose();
          group.dimMaterial.dispose();
        });
      },
    } satisfies PlanView;
  };
}
