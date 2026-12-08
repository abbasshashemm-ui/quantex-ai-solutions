import { Group, MathUtils, Mesh, type MeshStandardMaterial, PerspectiveCamera, Scene } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SHINE } from "../hero/chrome-material";
import type { View, ViewFactory } from "./stage";

/**
 * A pricing group's plans as chrome blocks, one over each plan's column:
 * the first plan a single slab, the fullest a whole stack. The plan in
 * focus rises and its slabs light up one after another, like its features.
 */
export type PriceView = View & {
  /** Each block's centre across the view, -1..1. */
  setColumns: (centres: number[]) => void;
  setActive: (plan: number) => void;
};

const SLAB = 0.16;
const GAP = 0.05;
const FOV = 18;

export function priceView(stacks: number[], featured: number): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 60);
    const slab = new RoundedBoxGeometry(1, SLAB, 0.62, 3, 0.05);
    const tallest = Math.max(...stacks);
    const height = tallest * SLAB + (tallest - 1) * GAP;

    const blocks = stacks.map((count, i) => {
      const group = new Group();
      scene.add(group);
      const slabs = Array.from({ length: count }, (_, k) => {
        const material = tools.chrome({ shine: i === featured ? SHINE.rest : SHINE.dim });
        const mesh = new Mesh(slab, material);
        mesh.position.y = k * (SLAB + GAP) + SLAB / 2 - height / 2;
        group.add(mesh);
        return { mesh, material };
      });
      return { group, slabs, on: 0, since: 0 };
    });

    let centres = stacks.map((_, i) => (stacks.length === 1 ? 0 : -0.66 + (1.32 * i) / (stacks.length - 1)));
    let active = -1;
    let clock = 0;

    const update: View["update"] = ({ dt, time, width, height: h, calm }) => {
      clock = time;
      const k = 1 - Math.exp(-6 * dt);
      const live = calm ? 0 : 1;
      // Frame the stacks' height; place each block over its column.
      const half = Math.tan(MathUtils.degToRad(FOV / 2));
      const distance = (height + 1.1) / 2 / half;
      camera.position.set(0, 0.55, distance);
      camera.lookAt(0, 0, 0);
      const halfWide = distance * half * (width / Math.max(1, h));
      // Blocks no wider than their share of the row.
      const share = Math.min(1, ((halfWide * 2) / stacks.length) * 0.72);

      blocks.forEach((block, i) => {
        const on = i === active ? 1 : 0;
        block.on += (on - block.on) * (calm ? 1 : k);
        block.group.position.set(centres[i] * halfWide, block.on * 0.22, 0);
        block.group.scale.set(share, 1, share);
        block.group.rotation.y = -0.5 + Math.sin(time * 0.4 + i) * 0.08 * live + block.on * 0.35;
        // The focused plan's slabs light from the bottom up, one after another.
        block.slabs.forEach((s, n) => {
          const lit = active === i ? MathUtils.clamp((time - block.since) * 4 - n * 0.9, 0, 1) : 0;
          const base = i === featured ? SHINE.rest : SHINE.dim;
          s.material.envMapIntensity = MathUtils.lerp(base, SHINE.lit, calm ? (active === i ? 1 : 0) : lit);
        });
      });
    };

    return {
      scene,
      camera,
      update,
      setColumns: (c) => {
        if (c.length === stacks.length) centres = c;
      },
      setActive: (plan) => {
        if (plan === active) return;
        active = plan;
        if (plan >= 0) blocks[plan].since = clock;
      },
      dispose: () => {
        slab.dispose();
        blocks.forEach((b) => b.slabs.forEach((s) => (s.material as MeshStandardMaterial).dispose()));
      },
    } satisfies PriceView;
  };
}
