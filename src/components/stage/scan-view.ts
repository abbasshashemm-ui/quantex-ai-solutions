import {
  AdditiveBlending,
  type BufferGeometry,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Shape,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { POLISH, SHINE, gunmetalMaterial } from "../hero/chrome-material";
import type { View, ViewFactory } from "./stage";

/**
 * The site check as a chrome page: one tile for each check. While the check
 * runs a beam sweeps the page; when the report arrives a last pass of the
 * beam turns each tile into its result. Passed checks stay polished, warnings
 * crack, failures split apart and lose their shine.
 */
export type ScanStatus = "pass" | "warn" | "fail";
export type ScanView = View & {
  setScanning: (on: boolean) => void;
  setResults: (results: ScanStatus[] | null) => void;
};

const COLS = 3;
const TILE = 0.28;
const PITCH = 0.33;
const DEPTH = 0.05;

/** A tile in two pieces, split along a jagged crack from top to bottom. */
function crackedPieces(seed: number): [BufferGeometry, BufferGeometry] {
  const h = TILE / 2;
  const zig = [h, h * 0.45, 0, -h * 0.5, -h].map((y, i) => [((Math.sin(seed * 7.3 + i * 2.1) * 0.5) * h) * 0.7, y] as const);
  // zig runs from the top edge (zig[0]) to the bottom edge (zig[4]).
  const left = new Shape();
  left.moveTo(-h, -h);
  [...zig].reverse().forEach(([x, y]) => left.lineTo(x, y));
  left.lineTo(-h, h);
  left.closePath();
  const right = new Shape();
  right.moveTo(zig[0][0], zig[0][1]);
  right.lineTo(h, h);
  right.lineTo(h, -h);
  [...zig].reverse().forEach(([x, y]) => right.lineTo(x, y));
  right.closePath();
  const extrude = (s: Shape) => {
    const g = new ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
    g.translate(0, 0, -DEPTH / 2);
    return g;
  };
  return [extrude(left), extrude(right)];
}

export function scanView(): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(24, 1, 0.1, 40);
    const page = new Group();
    scene.add(page);

    const sheet = new Mesh(new RoundedBoxGeometry(1.18, 1.5, 0.04, 3, 0.03), gunmetalMaterial(tools.environment, { roughness: 0.3, shine: SHINE.dim }));
    sheet.position.z = -0.05;
    page.add(sheet);

    const beamMaterial = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
    const beam = new Mesh(new PlaneGeometry(1.3, 0.05), beamMaterial);
    beam.position.z = 0.06;
    page.add(beam);

    const whole = new RoundedBoxGeometry(TILE, TILE, DEPTH, 2, 0.02);
    type Tile = {
      group: Group;
      solid: Mesh;
      pieces: Mesh[];
      geometries: BufferGeometry[];
      material: MeshStandardMaterial;
      status: ScanStatus | null;
      shown: number;
    };
    let tiles: Tile[] = [];
    const tileArea = new Group();
    page.add(tileArea);

    const build = (count: number) => {
      tiles.forEach((t) => {
        t.geometries.forEach((g) => g.dispose());
        t.material.dispose();
      });
      tileArea.clear();
      const rows = Math.ceil(count / COLS);
      tiles = Array.from({ length: count }, (_, i) => {
        const group = new Group();
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        group.position.set((col - (COLS - 1) / 2) * PITCH, ((rows - 1) / 2 - row) * PITCH, 0.03);
        const material = tools.chrome({ shine: SHINE.dim });
        const solid = new Mesh(whole, material);
        group.add(solid);
        const geometries = crackedPieces(i + 1);
        const pieces = geometries.map((g) => {
          const m = new Mesh(g, material);
          m.visible = false;
          group.add(m);
          return m;
        });
        tileArea.add(group);
        return { group, solid, pieces, geometries, material, status: null, shown: 0 };
      });
      // Fit the page to its rows.
      const height = rows * PITCH + 0.2;
      sheet.scale.y = height / 1.5;
      tileArea.userData.height = height;
    };
    build(12);

    let scanning = false;
    let results: ScanStatus[] | null = null;
    let revealAt = -1;
    let clock = 0;
    const tilt = { x: 0, y: 0 };

    const update: View["update"] = ({ dt, time, pointer, calm, width, height }) => {
      clock = time;
      const k = 1 - Math.exp(-5 * dt);
      const live = calm ? 0 : 1;
      const pageHeight = (tileArea.userData.height as number) ?? 1.5;
      const half = Math.tan(MathUtils.degToRad(12));
      const aspect = width / Math.max(1, height);
      camera.position.set(0, 0, Math.max((pageHeight * 0.5) / half, (0.75 / half) / aspect) + 0.4);
      camera.lookAt(0, 0, 0);

      const near = Math.abs(pointer.x) < 1.5 && Math.abs(pointer.y) < 1.5;
      tilt.x += ((near ? -pointer.y * 0.15 : 0) * live - tilt.x) * k;
      tilt.y += ((near ? pointer.x * 0.25 : 0) * live - tilt.y) * k;
      page.rotation.set(-0.42 + tilt.x, -0.28 + tilt.y + Math.sin(time * 0.3) * 0.04 * live, 0);

      // The beam: looping while the check runs, one last pass revealing the results.
      const top = pageHeight / 2;
      let beamY = top;
      let beamOn = 0;
      if (revealAt >= 0) {
        const t = (time - revealAt) / 1.6;
        beamY = top - Math.min(1, t) * pageHeight;
        beamOn = t < 1 ? 1 : 0;
      } else if (scanning) {
        const t = (time * 0.55) % 1;
        beamY = top - t * pageHeight;
        beamOn = Math.sin(t * Math.PI);
      }
      beam.position.y = beamY;
      beamMaterial.opacity += (beamOn * 0.85 * (calm ? 0 : 1) - beamMaterial.opacity) * Math.min(1, dt * 12);

      tiles.forEach((tile, i) => {
        const y = tile.group.position.y;
        // A tile takes its result once the reveal beam has passed it.
        const passed = revealAt >= 0 && (calm || beamY < y - 0.02);
        const status = passed && results ? results[i] : null;
        if (status !== tile.status) {
          tile.status = status;
          const cracked = status === "warn" || status === "fail";
          tile.solid.visible = !cracked;
          tile.pieces.forEach((p) => (p.visible = cracked));
        }
        const goal = tile.status ? 1 : 0;
        tile.shown += (goal - tile.shown) * (calm ? 1 : k);
        const gap = tile.status === "fail" ? 0.035 : tile.status === "warn" ? 0.012 : 0;
        tile.pieces.forEach((p, n) => {
          const side = n === 0 ? -1 : 1;
          p.position.set(side * gap * tile.shown, side * gap * 0.3 * tile.shown, 0);
          p.rotation.z = side * (tile.status === "fail" ? 0.08 : 0.02) * tile.shown;
        });
        const scanningGlow = scanning && revealAt < 0 ? Math.exp(-Math.abs(beamY - y) * 18) : 0;
        const pass = tile.status === "pass" ? 1 : 0;
        const fail = tile.status === "fail" ? 1 : 0;
        const lift = Math.min(1, scanningGlow + pass * tile.shown);
        tile.material.envMapIntensity = MathUtils.lerp(SHINE.dim, SHINE.lit, lift) - fail * tile.shown * 0.2;
        tile.material.roughness = POLISH + fail * 0.3 * tile.shown;
        tile.group.position.z = 0.03 + pass * 0.03 * tile.shown;
      });
    };

    return {
      scene,
      camera,
      update,
      setScanning: (on) => {
        scanning = on;
        if (on) {
          results = null;
          revealAt = -1;
          tiles.forEach((t) => (t.status = null));
        }
      },
      setResults: (next) => {
        results = next;
        if (!next) {
          revealAt = -1;
          return;
        }
        if (next.length !== tiles.length) build(next.length);
        revealAt = clock;
      },
      dispose: () => {
        tiles.forEach((t) => {
          t.geometries.forEach((g) => g.dispose());
          t.material.dispose();
        });
        whole.dispose();
        sheet.geometry.dispose();
        (sheet.material as MeshStandardMaterial).dispose();
        beam.geometry.dispose();
        beamMaterial.dispose();
      },
    } satisfies ScanView;
  };
}

