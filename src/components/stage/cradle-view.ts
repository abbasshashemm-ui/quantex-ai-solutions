import { CylinderGeometry, Group, MathUtils, Mesh, type MeshStandardMaterial, PerspectiveCamera, Scene, SphereGeometry, Vector3 } from "three";
import { gunmetalMaterial } from "@/components/hero/chrome-material";
import { cue } from "@/components/sound/sound";
import { merge } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * The assistants page's cradle: five chrome balls hung in a row from two rails
 * under the site's header. One end ball is the customer's and the other the
 * assistant's. A question lifts the customer's ball and lets it fall; the
 * knock passes through the three in the middle, which stand for what the
 * business knows, and the assistant's ball swings out with the answer.
 *
 * It is seen from straight ahead and laid out in the page's own pixels. On a
 * narrow page it hangs in a band above the conversation. On a wide one it
 * opens the page above the title, then comes down and grows until its end
 * balls hang either side of the conversation and the middle three behind it.
 */
export type BallMark = {
  /** Under the ball where it hangs at rest, in CSS pixels across the view. */
  x: number;
  y: number;
  /** The ball's width on screen, in CSS pixels. */
  size: number;
};

export type CradleLayout = "band" | "flank";

export type CradleView = View & {
  /**
   * How the page is laid out round the cradle, how far below the view's top edge the header ends, and
   * how wide the page has made room for a ball to be (in a band, and on a wide page's opening screen).
   */
  setLayout: (layout: CradleLayout, top: number, ball: number) => void;
  /** Where the page is: 0 on the opening screen, 1 and over once the conversation has begun. */
  setBeat: (beat: number) => void;
  /** Whether the cradle keeps swinging on its own (the opening screen). */
  setSwinging: (on: boolean) => void;
  /** A question: the customer's ball is lifted and let go. */
  ask: () => void;
  /** While set, the assistant's ball stays out at the top of its swing once it gets there (an answer on its way, or a handover). */
  setHeld: (on: boolean) => void;
  /** Called each frame with where the balls hang, for their labels. */
  onMarks: (fn: ((marks: BallMark[]) => void) | null) => void;
};

const BALLS = 5;
const FOV = 20;
const RADIUS = 0.5;
/** Ball centre to ball centre: touching, but for a hair. */
const PITCH = RADIUS * 2 + 0.004;
/** From the rails down to the balls' centres, and the rails' distance either side of the row. */
const DROP = 1.5;
const RAIL = 0.5;
const RAIL_RADIUS = 0.04;
const WIRE = 0.011;

/** A full swing out and back on both sides, in seconds. */
const PERIOD = 1.5;
/** How far the end balls swing, in radians: kept up on the opening screen, after a question, and held out. */
const SWING = { idle: 0.5, ask: 0.6, held: 0.5 };
/** How long a swing takes to die away, in seconds. */
const FADE = 1.5;
const LIFT = 0.5;

const smooth = (t: number) => t * t * (3 - 2 * t);
const TURN = Math.PI * 2;
/** The shortest way round from one angle to another. */
const towards = (from: number, to: number) => from + (((to - from + Math.PI) % TURN) + TURN) % TURN - Math.PI;

export function cradleView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  // The knock travels the way the page reads: the customer's ball hangs where a line starts.
  const way = rtl ? -1 : 1;
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 200);
    const chrome = tools.chrome() as MeshStandardMaterial;
    const steel = gunmetalMaterial(tools.environment);

    // ——— The rails ———
    const railGeometry = merge(
      [1, -1].map((side) => {
        const rail = new CylinderGeometry(RAIL_RADIUS, RAIL_RADIUS, 60, 20, 1);
        rail.rotateZ(Math.PI / 2);
        rail.translate(0, DROP, side * RAIL);
        return rail;
      }),
    );
    scene.add(new Mesh(railGeometry, chrome));

    // ——— The balls ———
    // Each hangs from the middle of the rails on two wires, so it can only swing along the row.
    const ballGeometry = new SphereGeometry(RADIUS, 72, 48);
    ballGeometry.translate(0, -DROP, 0);
    const eye = -DROP + RADIUS + 0.05;
    const hangGeometry = merge([
      ...[1, -1].map((side) => {
        const length = Math.hypot(-eye, RAIL);
        const wire = new CylinderGeometry(WIRE, WIRE, length, 8, 1);
        wire.rotateX(side * Math.atan2(RAIL, -eye));
        wire.translate(0, eye / 2, (side * RAIL) / 2);
        return wire;
      }),
      // Where the wires meet the ball.
      new CylinderGeometry(0.035, 0.06, 0.09, 20, 1).translate(0, eye - 0.03, 0),
      // And the rings they hang from.
      ...[1, -1].map((side) => new CylinderGeometry(RAIL_RADIUS + 0.018, RAIL_RADIUS + 0.018, 0.07, 20, 1).rotateZ(Math.PI / 2).translate(0, 0, side * RAIL)),
    ]);
    const balls = Array.from({ length: BALLS }, (_, i) => {
      const group = new Group();
      group.position.set((i - (BALLS - 1) / 2) * PITCH, DROP, 0);
      group.add(new Mesh(ballGeometry, chrome), new Mesh(hangGeometry, steel));
      scene.add(group);
      return group;
    });
    const customer = balls[way > 0 ? 0 : BALLS - 1];
    const assistant = balls[way > 0 ? BALLS - 1 : 0];

    let layout: CradleLayout = "band";
    let top = 0;
    let ball = 100;
    let beat = 0;
    let shownBeat = -1;
    let travelling = false;
    let swinging = false;
    let held = false;
    // The swing: how far along it is, and how wide. Its sine is how far out the customer's ball is; below zero, the assistant's.
    let phase = 0;
    let reach = 0;
    let mode: "free" | "lift" | "hold" = "free";
    let lifted = 0;
    let knock = 0;
    let report: ((marks: BallMark[]) => void) | null = null;
    const marks: BallMark[] = balls.map(() => ({ x: 0, y: 0, size: 0 }));
    const studio: [number, number] = [0.16, 0.5];
    const lean = { x: 0 };
    const point = new Vector3();

    const update: View["update"] = ({ dt, time, width, height, pointer, calm }) => {
      const k = 1 - Math.exp(-5 * dt);
      const wanted = MathUtils.clamp(beat, 0, 1);
      const open = calm ? Math.round(wanted) : wanted;
      shownBeat = calm || shownBeat < 0 ? open : shownBeat + (open - shownBeat) * k;
      // Sharp while the camera moves, and while a ball swings: blended with the last frame, a fast ball leaves echoes of itself.
      travelling = Math.abs(open - shownBeat) > 0.003 || (reach > 0.03 && mode !== "hold");

      // ——— The camera: the cradle is laid out in the page's pixels ———
      let size: number;
      let roof: number;
      if (layout === "band") {
        // Across a narrow page, hung just under the header.
        size = ball;
        roof = DROP + (top + 12) / size;
      } else {
        // Whole above the title, then down and larger: the end balls either side of the conversation.
        const then = Math.min(width * 0.16, height * 0.4);
        const f = smooth(shownBeat);
        size = MathUtils.lerp(ball, then, f);
        const hung = DROP + (top + 14) / size;
        roof = MathUtils.lerp(hung, Math.min(hung, height / 2 / size), f);
      }
      const span = height / size;
      const half = Math.tan(MathUtils.degToRad(FOV / 2));
      const over = Math.abs(pointer.x) < 1.2 && Math.abs(pointer.y) < 1.2;
      lean.x += ((over && !calm ? pointer.x * 0.35 : 0) - lean.x) * k;
      camera.position.set(lean.x, roof - span / 2, span / 2 / half);
      camera.lookAt(0, roof - span / 2, 0);
      // The studio turns as the page goes by, so the reflections travel over the balls.
      studio[1] = 0.5 + beat * 0.3;

      // ——— The swing ———
      if (calm) {
        // Nothing swings: the assistant's ball is simply out while it is held.
        mode = "free";
        phase = Math.PI * 1.5;
        reach = held ? SWING.held * 0.6 : 0;
      } else if (mode === "lift") {
        lifted += dt;
        phase += (towards(phase, Math.PI / 2) - phase) * (1 - Math.exp(-9 * dt));
        reach += (SWING.ask - reach) * (1 - Math.exp(-8 * dt));
        if (lifted > LIFT) mode = "free";
      } else if (mode === "hold") {
        phase += (towards(phase, Math.PI * 1.5) - phase) * (1 - Math.exp(-7 * dt));
        reach += (SWING.held - reach) * (1 - Math.exp(-3 * dt));
        if (!held) mode = "free";
      } else {
        const before = phase;
        phase += (TURN / PERIOD) * dt;
        // The row is struck each time the swing passes through hanging straight.
        if (Math.floor(before / Math.PI) !== Math.floor(phase / Math.PI) && reach > 0.06) {
          knock = Math.min(1, reach / SWING.ask);
          cue("tick");
        }
        const peak = Math.PI * 1.5;
        const passed = Math.floor((before - peak) / TURN) !== Math.floor((phase - peak) / TURN);
        if (held && (passed || reach < 0.04)) mode = "hold";
        const keep = swinging ? SWING.idle : 0;
        reach = reach > keep ? keep + (reach - keep) * Math.exp(-dt / FADE) : reach + (keep - reach) * (1 - Math.exp(-1.2 * dt));
        if (phase > TURN * 64) phase -= TURN * 64;
      }
      knock *= Math.exp(-6 * dt);
      const out = reach * Math.sin(phase);
      // Held out, a ball is never quite still.
      const tremble = mode === "hold" ? Math.sin(time * 9) * 0.006 + Math.sin(time * 5.3) * 0.008 : 0;
      customer.rotation.z = -way * Math.max(0, out);
      assistant.rotation.z = way * (Math.max(0, -out) + tremble);
      balls.forEach((ball, i) => {
        if (ball === customer || ball === assistant) return;
        ball.rotation.z = knock * 0.012 * Math.sin(time * 46 + i * 2.1);
      });

      if (report) {
        camera.updateMatrixWorld();
        balls.forEach((ball, i) => {
          point.set(ball.position.x, -RADIUS, 0).project(camera);
          const mark = marks[i];
          mark.x = (point.x * 0.5 + 0.5) * width;
          mark.y = (-point.y * 0.5 + 0.5) * height;
          mark.size = size;
        });
        report(marks);
      }
    };

    return {
      scene,
      camera,
      update,
      studio,
      travelling: () => travelling,
      setLayout: (next, headerEnd, room) => {
        layout = next;
        top = headerEnd;
        ball = Math.max(8, room);
      },
      setBeat: (value) => {
        beat = value;
      },
      setSwinging: (on) => {
        swinging = on;
      },
      ask: () => {
        mode = "lift";
        lifted = 0;
      },
      setHeld: (on) => {
        held = on;
      },
      onMarks: (fn) => {
        report = fn;
      },
      dispose: () => {
        railGeometry.dispose();
        ballGeometry.dispose();
        hangGeometry.dispose();
        chrome.dispose();
        steel.dispose();
      },
    } satisfies CradleView;
  };
}
