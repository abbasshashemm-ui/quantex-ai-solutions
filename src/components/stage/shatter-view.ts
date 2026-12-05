import { CapsuleGeometry, Group, MathUtils, Mesh, type MeshStandardMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import type { View, ViewFactory } from "./stage";

/**
 * The 404 page's mark, broken: the triangle's edges hang apart in the air.
 * Bringing the pointer to it pulls the pieces back together; away, they
 * drift apart again. Without a pointer it mends and breaks on its own, slowly.
 */
export function shatterView(): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(26, 1, 0.1, 30);
    camera.position.set(0, 0, 4);
    const mark = new Group();
    scene.add(mark);

    const corners = (r: number, turn: number) =>
      [0, 1, 2].map((i) => {
        const a = Math.PI / 2 + turn + (i * Math.PI * 2) / 3;
        return new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
      });
    // The outer triangle's three edges, each in two pieces, and the inner one's three.
    const edges: { from: Vector3; to: Vector3; thick: number }[] = [];
    const outer = corners(0.62, 0);
    outer.forEach((a, i) => {
      const b = outer[(i + 1) % 3];
      const mid = a.clone().lerp(b, 0.5);
      edges.push({ from: a, to: mid, thick: 0.075 }, { from: mid, to: b, thick: 0.075 });
    });
    const inner = corners(0.33, 0.25);
    inner.forEach((a, i) => edges.push({ from: a, to: inner[(i + 1) % 3], thick: 0.05 }));

    const material = tools.chrome({ roughness: 0.1, shine: 1.3 });
    const pieces = edges.map(({ from, to, thick }, i) => {
      const length = from.distanceTo(to);
      const geometry = new CapsuleGeometry(thick / 2, length, 6, 16);
      const mesh = new Mesh(geometry, material);
      const home = from.clone().lerp(to, 0.5);
      const angle = Math.atan2(to.y - from.y, to.x - from.x) - Math.PI / 2;
      mark.add(mesh);
      // Where it drifts to when broken: out from the middle, turned, and forward or back.
      const r = (n: number) => {
        const s = Math.sin((i + 1) * 91.7 + n * 37.3) * 43758.5;
        return s - Math.floor(s) - 0.5;
      };
      const away = home.clone().normalize().multiplyScalar(0.35 + r(1) * 0.3).add(new Vector3(r(2) * 0.3, r(3) * 0.3, r(4) * 0.9));
      return { mesh, geometry, home, angle, away, spin: new Vector3(r(5) * 2.4, r(6) * 2.4, r(7) * 1.6) };
    });

    let whole = 0;
    const update: View["update"] = ({ dt, time, pointer, calm }) => {
      const distance = Math.hypot(pointer.x, pointer.y);
      const hasPointer = distance < 6;
      const goal = calm
        ? 1
        : hasPointer
          ? 1 - MathUtils.smoothstep(distance, 0.25, 1.4)
          : 0.5 + 0.5 * Math.sin(time * 0.5);
      whole += (goal - whole) * (1 - Math.exp(-3 * dt));
      const broken = 1 - whole;
      pieces.forEach((p) => {
        p.mesh.position.copy(p.home).addScaledVector(p.away, broken);
        p.mesh.rotation.set(p.spin.x * broken, p.spin.y * broken, p.angle + p.spin.z * broken);
      });
      mark.rotation.set(Math.sin(time * 0.4) * 0.15 * broken, Math.sin(time * 0.3) * 0.3 * broken, 0);
    };

    return {
      scene,
      camera,
      update,
      dispose: () => {
        pieces.forEach((p) => p.geometry.dispose());
        (material as MeshStandardMaterial).dispose();
      },
    };
  };
}
