import { type BufferGeometry, ExtrudeGeometry, Matrix4, Mesh, PerspectiveCamera, Scene, Shape, Vector3 } from "three";
import { cue } from "@/components/sound/sound";
import { crease } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * A chrome frame round a box of the page: four corner brackets, and a rail
 * along each side between them. It is drawn square on and to the pixel, so
 * what the page holds inside it stays where it is and can be used. A page
 * builds it up: the corners first, then a rail at a time.
 */
export type FrameState = {
  /** Whether the corner brackets are there. */
  corners: boolean;
  /** How many of the rails are fitted, in order: the top, the side the page starts from, the other side, the bottom. */
  rails: number;
};

export type FrameView = View & { set: (state: FrameState) => void };

const FOV = 30;
const RAD = Math.PI / 180;
/**
 * The frame, in CSS pixels: the room its box keeps round it on every side, how
 * long each leg of a corner bracket is and how thick, and how thick a rail is.
 * The page's stylesheet keeps the same room (see build.css).
 */
const ROOM = 14;
const LEG = 52;
const BRACKET = { thick: 14, deep: 24 };
const RAIL = { thick: 10, deep: 18 };

/** A rail's section: a rounded bar, so the studio's light runs along it in stripes. */
function section(width: number, depth: number, radius: number) {
  const [x, y] = [width / 2, depth / 2];
  const shape = new Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.absarc(x - radius, -y + radius, radius, -Math.PI / 2, 0, false);
  shape.lineTo(x, y - radius);
  shape.absarc(x - radius, y - radius, radius, 0, Math.PI / 2, false);
  shape.lineTo(-x + radius, y);
  shape.absarc(-x + radius, y - radius, radius, Math.PI / 2, Math.PI, false);
  shape.lineTo(-x, -y + radius);
  shape.absarc(-x + radius, -y + radius, radius, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** A rail one pixel long, lying along x, or (`upright`) along y, its section's depth towards the viewer. */
function railGeometry(upright: boolean): BufferGeometry {
  const made = new ExtrudeGeometry(section(RAIL.thick, RAIL.deep, 4.6), { depth: 1, bevelEnabled: false, curveSegments: 10 });
  made.translate(0, 0, -0.5);
  // The section is drawn across and deep, and drawn out along z: it is stood so that its length lies along the side it is for.
  const stand = new Matrix4();
  if (upright) stand.makeBasis(new Vector3(-1, 0, 0), new Vector3(0, 0, 1), new Vector3(0, 1, 0));
  else stand.makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, 1), new Vector3(1, 0, 0));
  made.applyMatrix4(stand);
  const geometry = crease(made, 40);
  if (geometry !== made) made.dispose();
  return geometry;
}

/** The top left corner bracket, its outer corner at the origin: one leg to the right, one down. */
function bracketGeometry(): BufferGeometry {
  const t = BRACKET.thick;
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.lineTo(LEG, 0);
  shape.lineTo(LEG, -t);
  shape.lineTo(t, -t);
  shape.lineTo(t, -LEG);
  shape.lineTo(0, -LEG);
  shape.closePath();
  const edge = 3;
  const made = new ExtrudeGeometry(shape, {
    depth: BRACKET.deep - edge * 2,
    bevelEnabled: true,
    bevelThickness: edge,
    bevelSize: edge,
    bevelOffset: -edge,
    bevelSegments: 5,
    curveSegments: 4,
  });
  made.translate(0, 0, -(BRACKET.deep - edge * 2) / 2);
  const geometry = crease(made, 40);
  if (geometry !== made) made.dispose();
  return geometry;
}

export function frameView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 1, 4000);
    const chrome = tools.chrome();

    const bracket = bracketGeometry();
    // Top left, top right, bottom left, bottom right: each the first one turned over.
    const corners = [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].map(([x, y]) => {
      const mesh = new Mesh(bracket, chrome);
      mesh.scale.set(x, y, 1);
      scene.add(mesh);
      return mesh;
    });

    const flat = railGeometry(false);
    const upright = railGeometry(true);
    // The top, the side the page starts from, the other side, the bottom. `fitted` is how far each has slid in;
    // the first frame draws the frame as it was asked for, with nothing sliding.
    const rails = [flat, upright, upright, flat].map((geometry) => {
      const mesh = new Mesh(geometry, chrome);
      scene.add(mesh);
      return { mesh, fitted: 0 };
    });

    let want: FrameState = { corners: false, rails: 0 };
    let fresh = true;
    const studio: [number, number] = [0.22, 0.42];

    const update: View["update"] = ({ dt, width, height, calm }) => {
      // One unit of the scene is one CSS pixel where the frame stands.
      const distance = height / 2 / Math.tan((FOV / 2) * RAD);
      camera.position.set(0, 0, distance);
      camera.near = Math.max(1, distance - 300);
      camera.far = distance + 300;

      const [w, h] = [width / 2 - ROOM, height / 2 - ROOM];
      corners.forEach((mesh, i) => {
        mesh.visible = want.corners;
        mesh.position.set(i % 2 ? w : -w, i < 2 ? h : -h, 0);
      });

      const inset = BRACKET.thick / 2;
      const across = Math.max(1, 2 * (w - LEG) + 4);
      const down = Math.max(1, 2 * (h - LEG) + 4);
      const side = rtl ? -1 : 1;
      rails.forEach((rail, i) => {
        const target = i < want.rails ? 1 : 0;
        const before = rail.fitted;
        rail.fitted = calm || fresh ? target : rail.fitted + (target - rail.fitted) * (1 - Math.exp(-6.5 * dt));
        if (Math.abs(target - rail.fitted) < 0.002) rail.fitted = target;
        if (!fresh && before < 1 && rail.fitted === 1) cue("tick");
        rail.mesh.visible = rail.fitted > 0.002;
        const grown = Math.max(rail.fitted, 0.002);
        if (i === 0 || i === 3) {
          // The top slides in from the side the page starts from, the bottom from the other.
          const from = (i === 0 ? -side : side) * (across / 2);
          rail.mesh.scale.set(across * grown, 1, 1);
          rail.mesh.position.set(from * (1 - grown), (i === 0 ? 1 : -1) * (h - inset), 0);
        } else {
          // The first side comes down from the top, the second up from the bottom.
          const from = (i === 1 ? 1 : -1) * (down / 2);
          rail.mesh.scale.set(1, down * grown, 1);
          rail.mesh.position.set((i === 1 ? -side : side) * (w - inset), from * (1 - grown), 0);
        }
      });
      fresh = false;
    };

    return {
      scene,
      camera,
      update,
      studio,
      set: (state) => {
        want = state;
      },
      dispose: () => {
        for (const geometry of [bracket, flat, upright]) geometry.dispose();
        chrome.dispose();
      },
    } satisfies FrameView;
  };
}
