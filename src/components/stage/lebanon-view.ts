import {
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { buildObject } from "./objects";
import type { View, ViewFactory } from "./stage";

/**
 * Lebanon in chrome relief: the country's outline, Mount Lebanon and the
 * Anti-Lebanon raised from it, a cedar standing at the Cedars above Bsharri,
 * and a light at each city we work in. Beirut, the studio, burns brightest.
 */
export type LebanonView = View & {
  setActive: (city: number) => void;
  /** Called every frame with each city's position on screen, in CSS pixels. */
  onProject: (fn: ((points: { x: number; y: number }[]) => void) | null) => void;
};

/** In the order of the page's city list: Beirut, Tripoli, Jounieh, Sidon, Zahle, Tyre, Byblos, Batroun, Aley, Baalbek. */
const CITIES: [number, number][] = [
  [35.5, 33.89],
  [35.84, 34.43],
  [35.62, 33.98],
  [35.37, 33.56],
  [35.9, 33.85],
  [35.2, 33.27],
  [35.65, 34.12],
  [35.66, 34.25],
  [35.6, 33.81],
  [36.21, 34.01],
];

/** A simplified outline of Lebanon (longitude, latitude), anticlockwise from Naqoura. */
const OUTLINE: [number, number][] = [
  [35.1, 33.09],
  [35.55, 33.1],
  [35.62, 33.27],
  [35.84, 33.42],
  [35.98, 33.65],
  [36.25, 33.85],
  [36.4, 34.05],
  [36.62, 34.2],
  [36.45, 34.6],
  [36.3, 34.69],
  [35.97, 34.64],
  [35.8, 34.42],
  [35.66, 34.26],
  [35.65, 34.12],
  [35.62, 33.99],
  [35.5, 33.9],
  [35.47, 33.83],
  [35.37, 33.56],
  [35.2, 33.27],
];

const LON = 35.86;
const LAT = 33.9;
/** Degrees of longitude are shorter than degrees of latitude here. */
const SQUASH = Math.cos(MathUtils.degToRad(34));
const toPlane = (lon: number, lat: number) => [(lon - LON) * SQUASH * 1.25, (lat - LAT) * 1.25] as const;

const BASE = 0.07;

function slab(points: (readonly [number, number])[], depth: number) {
  const s = new Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 2 });
  // Lay it flat: the shape's north becomes away from the camera, its depth becomes height.
  g.rotateX(-Math.PI / 2);
  return g;
}

/** A ridge: a long rounded shape from one point to another, `width` across. */
function ridge(from: [number, number], to: [number, number], width: number) {
  const [ax, ay] = toPlane(...from);
  const [bx, by] = toPlane(...to);
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const points: [number, number][] = [];
  for (let i = 0; i <= 24; i += 1) {
    const t = i / 24;
    const w = Math.sin(Math.PI * t) ** 0.6 * width;
    points.push([ax + dx * t + nx * w, ay + dy * t + ny * w]);
  }
  for (let i = 24; i >= 0; i -= 1) {
    const t = i / 24;
    const w = Math.sin(Math.PI * t) ** 0.6 * width;
    points.push([ax + dx * t - nx * w, ay + dy * t - ny * w]);
  }
  return points;
}

export function lebanonView(): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(26, 1, 0.1, 40);
    const land = new Group();
    scene.add(land);

    const ground = tools.chrome({ roughness: 0.38, shine: 0.45, color: "#4d4d4d" });
    const peaks = tools.chrome({ roughness: 0.2, shine: 0.75, color: "#a8a8a8" });
    const geometries = [
      slab(OUTLINE.map(([lon, lat]) => toPlane(lon, lat)), BASE),
      // Mount Lebanon, in two tiers, and the Anti-Lebanon across the Bekaa.
      slab(ridge([35.45, 33.42], [36.05, 34.5], 0.07), 0.03),
      slab(ridge([35.6, 33.62], [35.98, 34.35], 0.035), 0.03),
      slab(ridge([35.78, 33.35], [36.45, 34.35], 0.05), 0.03),
    ];
    const [baseG, outerG, innerG, antiG] = geometries;
    land.add(new Mesh(baseG, ground));
    const outer = new Mesh(outerG, peaks);
    outer.position.y = BASE;
    land.add(outer);
    const inner = new Mesh(innerG, peaks);
    inner.position.y = BASE + 0.03;
    land.add(inner);
    const anti = new Mesh(antiG, peaks);
    anti.position.y = BASE;
    land.add(anti);

    // The Cedars of God, above Bsharri.
    const cedar = new Mesh(buildObject("cedar", 0.3), tools.chrome({ roughness: 0.1, shine: 1.5 }));
    const [cx, cy] = toPlane(35.95, 34.24);
    cedar.position.set(cx, BASE + 0.06 + 0.13, -cy);
    land.add(cedar);

    // The cities: a light and a ring that pulses out from it.
    const dot = new SphereGeometry(0.018, 16, 12);
    const ringG = new TorusGeometry(1, 0.06, 6, 40);
    ringG.rotateX(Math.PI / 2);
    const cities = CITIES.map(([lon, lat], i) => {
      const [x, y] = toPlane(lon, lat);
      const at = new Vector3(x, BASE + 0.025, -y);
      const light = new Mesh(dot, new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
      light.position.copy(at);
      land.add(light);
      const ring = new Mesh(ringG, new MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false }));
      ring.position.copy(at);
      land.add(ring);
      return { at, light, ring, on: i === 0 ? 0.6 : 0, phase: i * 0.37 };
    });

    let active = -1;
    let project: ((points: { x: number; y: number }[]) => void) | null = null;
    const orbit = { x: 0, y: 0 };
    const v = new Vector3();

    const update: View["update"] = ({ dt, time, pointer, calm, width, height, rect }) => {
      const k = 1 - Math.exp(-4 * dt);
      const live = calm ? 0 : 1;
      const near = Math.abs(pointer.x) < 1.4 && Math.abs(pointer.y) < 1.4;
      orbit.x += ((near ? pointer.x * 0.3 : 0) * live - orbit.x) * k;
      orbit.y += ((near ? pointer.y * 0.2 : 0) * live - orbit.y) * k;
      const aspect = width / Math.max(1, height);
      const distance = 4.3 / Math.min(1, aspect * 1.1);
      const angle = -0.35 + orbit.x + Math.sin(time * 0.15) * 0.08 * live;
      camera.position.set(Math.sin(angle) * distance * 0.75, distance * (0.62 + orbit.y * 0.15), Math.cos(angle) * distance * 0.75);
      camera.lookAt(0, 0, 0.05);

      cedar.rotation.y = time * 0.3 * live;
      cities.forEach((city, i) => {
        const goal = i === active ? 1 : i === 0 ? 0.55 : 0;
        city.on += (goal - city.on) * (calm ? 1 : k * 2);
        city.light.scale.setScalar(1 + city.on * 1.2);
        const t = ((time * 0.5 + city.phase) % 1) * live;
        city.ring.scale.setScalar(0.02 + t * (0.08 + city.on * 0.1));
        (city.ring.material as MeshBasicMaterial).opacity = (1 - t) * (0.35 + city.on * 0.6) * (calm ? 0 : 1);
      });

      if (project) {
        camera.updateMatrixWorld();
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        project(
          cities.map((city) => {
            v.copy(city.at).project(camera);
            return { x: rect.left + (v.x * 0.5 + 0.5) * width, y: rect.top + (-v.y * 0.5 + 0.5) * height };
          }),
        );
      }
    };

    return {
      scene,
      camera,
      update,
      setActive: (i) => {
        active = i;
      },
      onProject: (fn) => {
        project = fn;
      },
      dispose: () => {
        geometries.forEach((g) => g.dispose());
        [ground, peaks, cedar.material as MeshStandardMaterial].forEach((m) => m.dispose());
        cedar.geometry.dispose();
        dot.dispose();
        ringG.dispose();
        cities.forEach((c) => {
          (c.light.material as MeshBasicMaterial).dispose();
          (c.ring.material as MeshBasicMaterial).dispose();
        });
      },
    } satisfies LebanonView;
  };
}
