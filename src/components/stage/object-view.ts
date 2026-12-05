import { MathUtils, Mesh, type MeshStandardMaterial, PerspectiveCamera, Scene } from "three";
import { buildObject, type ObjectKind } from "./objects";
import type { View, ViewFactory } from "./stage";

/** One chrome object, turning slowly and leaning towards the pointer. */
export function objectView(kind: ObjectKind): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(24, 1, 0.1, 30);
    camera.position.set(0, 0, 3.4);
    const mesh = new Mesh(buildObject(kind), tools.chrome({ roughness: 0.1, shine: 1.3 }));
    scene.add(mesh);
    const lean = { x: 0, y: 0 };
    let turn = 0;

    const update: View["update"] = ({ dt, pointer, calm }) => {
      const k = 1 - Math.exp(-4 * dt);
      const near = Math.abs(pointer.x) < 3 && Math.abs(pointer.y) < 3;
      lean.x += ((near && !calm ? -pointer.y * 0.08 : 0) - lean.x) * k;
      lean.y += ((near && !calm ? pointer.x * 0.08 : 0) - lean.y) * k;
      turn += calm ? 0 : dt * 0.35;
      mesh.rotation.set(0.15 + MathUtils.clamp(lean.x, -0.4, 0.4), turn + MathUtils.clamp(lean.y, -0.5, 0.5), 0);
    };

    return {
      scene,
      camera,
      update,
      dispose: () => {
        mesh.geometry.dispose();
        (mesh.material as MeshStandardMaterial).dispose();
      },
    };
  };
}
