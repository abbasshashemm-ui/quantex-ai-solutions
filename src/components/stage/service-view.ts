import { Group, MathUtils, Mesh, type MeshStandardMaterial, PerspectiveCamera, Scene } from "three";
import { buildParts, type ObjectKind } from "./objects";
import type { View, ViewFactory } from "./stage";

/**
 * A service's chrome object. In the hero it is whole and turns to the
 * pointer. Beside "How it works" it comes apart as the visitor reads: each
 * part is one step of the delivery, and the step being read stands out.
 */
export type ServiceView = View & {
  /** 0 = whole, 1 = fully apart. */
  setApart: (amount: number) => void;
  /** The step in focus (-1 for none). */
  setStep: (step: number) => void;
  /** Hidden until an object flying in from the last page lands. */
  setHidden: (hidden: boolean) => void;
};

/** How much of the view's height the whole object fills. */
const FILL = 0.62;
const FOV = 28;

export function serviceView(kind: ObjectKind, { rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 40);
    const object = new Group();
    scene.add(object);

    const parts = buildParts(kind).map((part) => {
      const material = tools.chrome({ roughness: 0.13, shine: 1.1 });
      const mesh = new Mesh(part.geometry, material);
      object.add(mesh);
      const [x, y, z] = part.dir;
      const length = Math.hypot(x, y, z) || 1;
      return { mesh, material, origin: part.origin!, dir: [x / length, y / length, z / length], on: 0 };
    });

    let apart = 0;
    let apartNow = 0;
    let step = -1;
    let shown = 1;
    let hidden = false;
    const tilt = { x: 0, y: 0 };
    let turn = 0;

    const update: View["update"] = ({ dt, time, pointer, calm, width, height }) => {
      const k = 1 - Math.exp(-6 * dt);
      const live = calm ? 0 : 1;
      apartNow = calm ? apart : apartNow + (apart - apartNow) * k;
      shown = hidden ? 0 : calm ? 1 : Math.min(1, shown + dt * 6);

      // Stand back far enough for the object, apart, to fit.
      const span = 1 + apartNow * 0.7;
      const half = Math.tan(MathUtils.degToRad(FOV / 2));
      const aspect = width / Math.max(1, height);
      camera.position.set(0, 0, Math.max(span / 2 / (FILL * half), span / 2 / (FILL * half * aspect)) + 0.5);
      camera.lookAt(0, 0, 0);

      // Turn to the pointer (only while it is near), and drift on its own.
      const near = Math.abs(pointer.x) < 1.6 && Math.abs(pointer.y) < 1.6;
      tilt.x += ((near ? -pointer.y * 0.25 : 0) * live - tilt.x) * k;
      tilt.y += ((near ? pointer.x * 0.45 : 0) * live - tilt.y) * k;
      turn += dt * 0.25 * live * (1 - apartNow * 0.8);
      object.rotation.set(
        tilt.x + Math.sin(time * 0.5) * 0.05 * live + apartNow * 0.2,
        tilt.y + Math.sin(turn) * 0.45 + (rtl ? 0.25 : -0.25) * apartNow,
        0,
      );
      object.scale.setScalar(shown);

      parts.forEach((part, i) => {
        part.on += ((i === step ? 1 : 0) - part.on) * (calm ? 1 : k);
        const out = apartNow * 0.34 + part.on * 0.2;
        part.mesh.position.set(
          part.origin.x + part.dir[0] * out,
          part.origin.y + part.dir[1] * out,
          part.origin.z + part.dir[2] * out + part.on * 0.12,
        );
        if (kind === "gears" && i > 0) {
          // The gears drive each other: the big one turns the two small ones.
          part.mesh.rotation.z = time * 0.5 * live * (i === 1 ? 1 : -1.5);
        } else {
          part.mesh.rotation.y = Math.sin(time * 1.4) * 0.18 * part.on * live;
        }
        part.mesh.scale.setScalar(1 + part.on * 0.08);
        const dim = step >= 0 && apartNow > 0.2 ? 0.22 : 1;
        part.material.envMapIntensity = MathUtils.lerp(1.1 * dim, 1.9, part.on);
        part.material.roughness = MathUtils.lerp(0.13, 0.06, part.on);
      });
    };

    return {
      scene,
      camera,
      update,
      setApart: (amount: number) => {
        apart = MathUtils.clamp(amount, 0, 1);
      },
      setStep: (i: number) => {
        step = i;
      },
      setHidden: (value: boolean) => {
        // Landing: the flying object becomes this one, at full size.
        if (hidden && !value) shown = 1;
        hidden = value;
      },
      dispose: () => {
        parts.forEach((part) => {
          part.mesh.geometry.dispose();
          (part.material as MeshStandardMaterial).dispose();
        });
      },
    } satisfies ServiceView;
  };
}
