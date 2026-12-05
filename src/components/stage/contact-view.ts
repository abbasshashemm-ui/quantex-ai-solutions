import { BoxGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene } from "three";
import { buildObject } from "./objects";
import type { View, ViewFactory } from "./stage";

/**
 * The contact page's speech bubble. It fills with lines as the message grows,
 * turns to face the field being typed in, shakes its head at a mistake, and on
 * send folds flat into an arrow that leaves.
 */
export type ContactView = View & {
  setLength: (characters: number) => void;
  /** Where the field in focus is, in the view's -1..1 space (null: none). */
  setLook: (at: { x: number; y: number } | null) => void;
  send: () => void;
  shake: () => void;
};

const PER_LINE = 70;
const LINES = 4;
/** The middle of the bubble's body (above its tail), with the object fitted to 1. */
const BODY_Y = 0.137;

export function contactView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(26, 1, 0.1, 40);
    camera.position.set(0, 0, 3.5);

    const bubble = new Group();
    scene.add(bubble);
    const shell = new Mesh(buildObject("bubble"), tools.chrome({ roughness: 0.1, shine: 1.2 }));
    if (rtl) shell.scale.x = -1;
    bubble.add(shell);

    // The message, as engraved lines on the bubble's face.
    const ink = new MeshStandardMaterial({ color: "#262626", metalness: 0.5, roughness: 0.4, envMapIntensity: 0.6 });
    const lineGeometry = new BoxGeometry(1, 0.045, 0.02);
    lineGeometry.translate(0.5, 0, 0);
    const lines = Array.from({ length: LINES }, (_, i) => {
      const line = new Mesh(lineGeometry, ink);
      line.position.set(rtl ? 0.34 : -0.34, BODY_Y + 0.15 - i * 0.1, 0.135);
      line.scale.x = 0.0001;
      if (rtl) line.rotation.y = Math.PI;
      bubble.add(line);
      return { line, width: 0 };
    });

    const arrow = new Mesh(buildObject("arrow", 0.9), tools.chrome({ shine: 1.6 }));
    if (rtl) arrow.rotation.y = Math.PI;
    arrow.visible = false;
    scene.add(arrow);

    let length = 0;
    let look: { x: number; y: number } | null = null;
    const turn = { x: 0, y: 0 };
    let sentAt = -1;
    let shakeAt = -1;
    let clock = 0;

    const update: View["update"] = ({ dt, time, pointer, calm }) => {
      clock = time;
      const k = 1 - Math.exp(-5 * dt);
      const live = calm ? 0 : 1;

      // Face the field in focus, or the pointer when nothing is.
      const want = look ?? (Math.abs(pointer.x) < 2 && Math.abs(pointer.y) < 2 ? { x: pointer.x * 0.5, y: pointer.y * 0.5 } : { x: 0, y: 0 });
      turn.y += (MathUtils.clamp(want.x, -1.2, 1.2) * 0.55 * live - turn.y) * k;
      turn.x += (-MathUtils.clamp(want.y, -1.2, 1.2) * 0.35 * live - turn.x) * k;

      let wobble = 0;
      if (shakeAt >= 0) {
        const t = time - shakeAt;
        wobble = t < 0.7 ? Math.sin(t * 34) * 0.16 * (1 - t / 0.7) * live : 0;
      }
      bubble.rotation.set(turn.x + Math.sin(time * 0.7) * 0.03 * live, turn.y + wobble, Math.sin(time * 0.5) * 0.02 * live);

      // Lines: each fills as the message reaches it.
      lines.forEach((entry, i) => {
        const filled = MathUtils.clamp((length - i * PER_LINE) / PER_LINE, 0, 1);
        const target = filled * (i === LINES - 1 ? 0.42 : 0.68 - (i % 2) * 0.08);
        entry.width += (target - entry.width) * (calm ? 1 : k);
        entry.line.scale.x = Math.max(0.0001, entry.width);
      });

      // Sent: flatten, become the arrow, and go.
      if (sentAt >= 0) {
        const t = time - sentAt;
        const fold = MathUtils.smoothstep(t, 0, 0.35);
        const away = MathUtils.clamp((t - 0.35) / 0.7, 0, 1);
        const back = MathUtils.smoothstep(t, 1.6, 2.1);
        bubble.scale.set(1 - fold * 0.2 + back * 0.2, Math.max(0.0001, 1 - fold + back), 1 - fold * 0.9 + back * 0.9);
        bubble.visible = fold < 1 || back > 0;
        arrow.visible = fold >= 1 && back === 0;
        arrow.position.set((rtl ? -1 : 1) * away * away * 3.2, BODY_Y * 0.5, 0);
        arrow.scale.setScalar(MathUtils.smoothstep(t, 0.3, 0.45));
        if (t > 2.1) {
          sentAt = -1;
          bubble.scale.set(1, 1, 1);
        }
      }
      if (calm && sentAt >= 0) {
        sentAt = -1;
        bubble.scale.set(1, 1, 1);
        bubble.visible = true;
        arrow.visible = false;
      }
    };

    return {
      scene,
      camera,
      update,
      setLength: (n: number) => {
        length = n;
      },
      setLook: (at) => {
        look = at;
      },
      send: () => {
        sentAt = clock;
      },
      shake: () => {
        shakeAt = clock;
      },
      dispose: () => {
        shell.geometry.dispose();
        (shell.material as MeshStandardMaterial).dispose();
        lineGeometry.dispose();
        ink.dispose();
        arrow.geometry.dispose();
        (arrow.material as MeshStandardMaterial).dispose();
      },
    } satisfies ContactView;
  };
}
