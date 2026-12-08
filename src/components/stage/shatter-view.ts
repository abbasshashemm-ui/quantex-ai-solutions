import { Group, MathUtils, Mesh, type MeshStandardMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import { buildMarkFrames } from "./objects";
import type { View, ViewFactory } from "./stage";

/**
 * The 404 page's mark, broken: the whirl's frames hang apart in the air, each
 * turned its own way. Bringing the pointer to it pulls them back into the
 * mark; away, they drift apart again. Without a pointer it mends and breaks
 * on its own, slowly.
 */
export function shatterView(): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(26, 1, 0.1, 30);
    camera.position.set(0, 0, 4);
    const mark = new Group();
    scene.add(mark);

    const material = tools.chrome();
    const pieces = buildMarkFrames(1.2).map((geometry, i) => {
      const mesh = new Mesh(geometry, material);
      mark.add(mesh);
      // Where it drifts to when broken: out from the middle, turned, and forward or back.
      const r = (n: number) => {
        const s = Math.sin((i + 1) * 91.7 + n * 37.3) * 43758.5;
        return s - Math.floor(s) - 0.5;
      };
      // The frames leave in different directions round the mark, the inner ones furthest.
      const bearing = (i * 2.4 + r(1) * 0.8) % (Math.PI * 2);
      const reach = 0.12 + i * 0.1 + r(2) * 0.08;
      const away = new Vector3(Math.cos(bearing) * reach, Math.sin(bearing) * reach, r(4) * 0.9);
      return { mesh, geometry, away, spin: new Vector3(r(5) * 2.4, r(6) * 2.4, r(7) * 1.6) };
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
        p.mesh.position.copy(p.away).multiplyScalar(broken);
        p.mesh.rotation.set(p.spin.x * broken, p.spin.y * broken, p.spin.z * broken);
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
