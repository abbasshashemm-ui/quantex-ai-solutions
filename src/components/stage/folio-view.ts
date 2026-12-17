import { BoxGeometry, type BufferGeometry, Group, type Material, MathUtils, Mesh, PerspectiveCamera, PlaneGeometry, Scene, Vector3 } from "three";
import { gunmetalMaterial, inkMaterial } from "@/components/hero/chrome-material";
import { cue } from "@/components/sound/sound";
import { edge, hole, merge, roundedRect, slab } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * The work page's flat file: a chrome plan chest with one shallow drawer for
 * each project, the first project at the top. It is the page's index as an
 * object: the drawer for the project the visitor points at (on the chest or
 * in the list beside it) slides out. Nothing moves until then, and one drawer
 * moves at a time: the one that is out goes back before the next comes out.
 */

/** The chest: across, front to back, and how tall each drawer's slot is. */
const WIDE = 1.7;
const DEEP = 1.05;
const SLOT = 0.128;
const FRAME = 0.045;
const PLINTH = 0.09;
/** How far a drawer comes out. */
const OUT = 0.52;
/** How long a drawer takes to come out, and to go back, in seconds. */
const OPENS = 0.32;
const SHUTS = 0.18;

const FOV = 13;
const YAW = 31;
const PITCH = 17;
/** The room left round the chest, in pixels. */
const ROOM = 26;

export type FolioMarks = {
  /** Each drawer's front on screen, top drawer first: its edges in CSS pixels within the view. */
  drawers: { left: number; right: number; top: number; bottom: number }[];
};

export type FolioView = View & {
  /** The drawer that is out (the top one is 0), or null for none. */
  setOpen: (index: number | null) => void;
  /** Called when the drawers' places on screen change. */
  onMarks: (fn: ((marks: FolioMarks) => void) | null) => void;
};

const inOut = (t: number) => t * t * (3 - 2 * t);

export function folioView({ count, rtl = false }: { count: number; rtl?: boolean }): ViewFactory {
  // Seen from the side a line of text ends on, so the chest faces into the page.
  const way = rtl ? -1 : 1;
  const high = count * SLOT + FRAME * 2;

  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 1, 200);
    const chrome = tools.chrome();
    const satin = tools.chrome({ roughness: 0.34, color: "#c9c9c9" });
    const steel = gunmetalMaterial(tools.environment, { color: "#3c3c3c", roughness: 0.32 });
    const black = inkMaterial(tools.environment, { color: "#0b0b0b", roughness: 0.5 });
    const made: BufferGeometry[] = [];
    const used: Material[] = [chrome, satin, steel, black];
    const add = (geometry: BufferGeometry, material: Material, to: Group | Scene = scene) => {
      made.push(geometry);
      const mesh = new Mesh(geometry, material);
      to.add(mesh);
      return mesh;
    };
    const flat = { bevelEnabled: false };

    // ——— The carcass: a frame the depth of the chest, a back, and a dark plinth under it ———
    const front = roundedRect(WIDE, high, 0.012, 0, PLINTH + high / 2);
    front.holes.push(hole(roundedRect(WIDE - FRAME * 2, high - FRAME * 2, 0.008, 0, PLINTH + high / 2)));
    add(
      merge([
        slab(front, DEEP - 0.03, edge("round", 0.012)),
        slab(roundedRect(WIDE - 0.02, high - 0.02, 0.02, 0, PLINTH + high / 2), 0.02, flat).translate(0, 0, -DEEP / 2 + 0.02),
      ]),
      chrome,
    );
    add(new BoxGeometry(WIDE - 0.12, PLINTH, DEEP - 0.14).translate(0, PLINTH / 2, -0.02), black);

    // ——— The drawers: a front with its pull and label holder, and behind it a tray with a sheet lying in it ———
    const face = WIDE - FRAME * 2 - 0.012;
    const drawerFront = merge([
      slab(roundedRect(face, SLOT - 0.012, 0.008), 0.026, edge("round", 0.005)),
      // The pull: a bar standing off the front on two posts.
      slab(roundedRect(0.36, 0.02, 0.01, way * 0.3, 0), 0.02, edge("round", 0.004)).translate(0, 0, 0.05),
      ...[-0.15, 0.15].map((x) => new BoxGeometry(0.014, 0.014, 0.034).translate(way * 0.3 + x, 0, 0.03)),
    ]);
    made.push(drawerFront);
    const holder = slab(roundedRect(0.26, 0.052, 0.006, -way * 0.44, 0), 0.004, flat).translate(0, 0, 0.019);
    made.push(holder);
    const tray = merge([
      new BoxGeometry(face - 0.03, 0.012, DEEP - 0.14).translate(0, -SLOT / 2 + 0.02, -(DEEP - 0.14) / 2),
      ...[-1, 1].map((side) => new BoxGeometry(0.012, SLOT - 0.05, DEEP - 0.14).translate((side * (face - 0.04)) / 2, -0.012, -(DEEP - 0.14) / 2)),
    ]);
    made.push(tray);
    const sheet = new PlaneGeometry(face - 0.14, DEEP - 0.3).rotateX(-Math.PI / 2).translate(0, -SLOT / 2 + 0.028, -(DEEP - 0.14) / 2);
    made.push(sheet);
    const drawers = Array.from({ length: count }, (_, i) => {
      const group = new Group();
      group.position.set(0, PLINTH + high - FRAME - SLOT / 2 - i * SLOT, DEEP / 2 - 0.02);
      group.add(new Mesh(drawerFront, chrome), new Mesh(holder, black), new Mesh(tray, steel), new Mesh(sheet, satin));
      scene.add(group);
      return { group, rest: group.position.z, out: 0 };
    });

    let open: number | null = null;
    let fitted = "";
    let dirty = true;
    let report: ((marks: FolioMarks) => void) | null = null;
    const marks: FolioMarks = { drawers: drawers.map(() => ({ left: 0, right: 0, top: 0, bottom: 0 })) };

    // ——— The camera: the whole chest with a drawer out, fitted to the view ———
    const fit: Vector3[] = [];
    for (const x of [-WIDE / 2, WIDE / 2])
      for (const y of [0, PLINTH + high]) for (const z of [-DEEP / 2, DEEP / 2 + OUT + 0.06]) fit.push(new Vector3(x, y, z));
    const aim = new Vector3();
    const dir = new Vector3();
    const right = new Vector3();
    const up = new Vector3();
    const point = new Vector3();
    let distance = 12;
    const frame = (width: number, height: number) => {
      const a = MathUtils.degToRad(YAW * way);
      const b = MathUtils.degToRad(PITCH);
      const half = Math.tan(MathUtils.degToRad(FOV / 2));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      dir.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
      aim.set(0, (PLINTH + high) / 2, 0);
      distance = 12;
      const roomX = Math.min(0.4, (2 * ROOM) / width);
      const roomY = Math.min(0.4, (2 * ROOM) / height);
      // The first pass is nearly right; the others settle what perspective left over.
      for (let pass = 0; pass < 3; pass += 1) {
        camera.position.copy(aim).addScaledVector(dir, distance);
        camera.lookAt(aim);
        camera.updateMatrixWorld();
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const corner of fit) {
          point.copy(corner).project(camera);
          minX = Math.min(minX, point.x);
          maxX = Math.max(maxX, point.x);
          minY = Math.min(minY, point.y);
          maxY = Math.max(maxY, point.y);
        }
        const scale = Math.max((maxX - minX) / (2 - 2 * roomX), (maxY - minY) / (2 - 2 * roomY));
        distance *= scale;
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        aim
          .addScaledVector(right, ((minX + maxX) / 2 / scale) * distance * half * camera.aspect)
          .addScaledVector(up, ((minY + maxY) / 2 / scale) * distance * half);
      }
      camera.position.copy(aim).addScaledVector(dir, distance);
      camera.lookAt(aim);
      camera.updateMatrixWorld();
    };

    const update: View["update"] = ({ dt, width, height, calm }) => {
      const step = Math.min(dt, 0.05);
      const key = `${width}|${height}`;
      if (key !== fitted) {
        fitted = key;
        frame(width, height);
        dirty = true;
      }

      // One drawer at a time: whichever is out and not wanted goes back first, then the wanted one comes out.
      const stray = drawers.findIndex((drawer, i) => drawer.out > 0 && i !== open);
      if (calm) {
        drawers.forEach((drawer, i) => {
          drawer.out = i === open ? 1 : 0;
        });
      } else if (stray >= 0) {
        drawers[stray].out = Math.max(0, drawers[stray].out - step / SHUTS);
      } else if (open !== null && drawers[open].out < 1) {
        drawers[open].out = Math.min(1, drawers[open].out + step / OPENS);
        if (drawers[open].out === 1) cue("tick");
      }
      for (const drawer of drawers) drawer.group.position.z = drawer.rest + OUT * inOut(drawer.out);

      if (!report || !dirty) return;
      dirty = false;
      // Where each drawer's front is at rest: the four corners of its face.
      drawers.forEach((drawer, i) => {
        const box = marks.drawers[i];
        box.left = box.top = Infinity;
        box.right = box.bottom = -Infinity;
        for (const x of [-face / 2, face / 2])
          for (const y of [-SLOT / 2, SLOT / 2]) {
            point.set(x, drawer.group.position.y + y, drawer.rest + 0.02).project(camera);
            const px = (point.x * 0.5 + 0.5) * width;
            const py = (-point.y * 0.5 + 0.5) * height;
            box.left = Math.min(box.left, px);
            box.right = Math.max(box.right, px);
            box.top = Math.min(box.top, py);
            box.bottom = Math.max(box.bottom, py);
          }
      });
      report(marks);
    };

    return {
      scene,
      camera,
      update,
      studio: [0.16, 0.5],
      setOpen: (index) => {
        open = index !== null && index >= 0 && index < count ? index : null;
      },
      onMarks: (fn) => {
        report = fn;
        dirty = true;
      },
      dispose: () => {
        for (const geometry of made) geometry.dispose();
        for (const material of used) material.dispose();
      },
    } satisfies FolioView;
  };
}
