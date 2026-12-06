import {
  BoxGeometry,
  type BufferGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import type { ObjectKind } from "../objects-map";
import { bubbleShape, merge, slab } from "./shared";

/**
 * The pages' objects, each in one piece: the AI Solutions spine's nine (one
 * per section), also used by the guides, the contact page and the flights.
 */

export const PAGE_OBJECTS: Partial<Record<ObjectKind, () => BufferGeometry>> = {
  // The mark: a triangle ring, a smaller one turned inside it.
  mark: () => {
    const ring = new TorusGeometry(0.3, 0.05, 14, 3);
    ring.rotateZ(Math.PI / 2);
    const inner = new TorusGeometry(0.17, 0.035, 12, 3);
    inner.rotateZ(Math.PI / 2 + 0.25);
    inner.translate(0, 0, 0.04);
    return merge([ring, inner]);
  },
  bubble: () => {
    const { body, tail } = bubbleShape(0.5, 0.32);
    return merge([slab(body, 0.08), slab(tail, 0.08)]);
  },
  pyramid: () =>
    merge(
      [0.32, 0.24, 0.16, 0.08].map((radius, k) => {
        const s = new CylinderGeometry(radius * 0.92, radius, 0.08, 3);
        s.translate(0, k * 0.13, 0);
        return s;
      }),
    ),
  gauge: () => {
    const arc = new TorusGeometry(0.28, 0.04, 12, 40, Math.PI);
    const needle = new BoxGeometry(0.035, 0.24, 0.04);
    needle.translate(0, 0.12, 0);
    needle.rotateZ(-0.55);
    const hub = new SphereGeometry(0.06, 20, 14);
    return merge([arc, needle, hub]);
  },
  cedar: () => {
    const tiers = [
      [0.34, 0],
      [0.27, 0.12],
      [0.19, 0.24],
      [0.11, 0.35],
    ].map(([radius, y]) => {
      const cone = new ConeGeometry(radius, 0.12, 28);
      cone.translate(0, y, 0);
      return cone;
    });
    const trunk = new CylinderGeometry(0.035, 0.045, 0.14, 14);
    trunk.translate(0, -0.12, 0);
    return merge([...tiers, trunk]);
  },
  globe: () => {
    const rings = [0, Math.PI / 3, -Math.PI / 3].map((turn) => {
      const ring = new TorusGeometry(0.28, 0.022, 10, 56);
      ring.rotateY(turn);
      return ring;
    });
    const equator = new TorusGeometry(0.28, 0.022, 10, 56);
    equator.rotateX(Math.PI / 2);
    return merge([...rings, equator, new SphereGeometry(0.09, 24, 16)]);
  },
  stairs: () =>
    merge(
      [0, 1, 2, 3].map((k) => {
        const step = new BoxGeometry(0.13, 0.1 + k * 0.1, 0.22);
        step.translate(-0.2 + k * 0.135, (0.1 + k * 0.1) / 2, 0);
        return step;
      }),
    ),
  question: () => {
    const path = new CatmullRomCurve3(
      [
        [-0.13, 0.16],
        [-0.09, 0.27],
        [0.04, 0.31],
        [0.14, 0.22],
        [0.11, 0.1],
        [0.01, 0.03],
        [0, -0.06],
      ].map(([x, y]) => new Vector3(x, y, 0)),
    );
    const hook = new TubeGeometry(path, 48, 0.045, 12, false);
    const capA = new SphereGeometry(0.045, 14, 10);
    capA.translate(-0.13, 0.16, 0);
    const capB = new SphereGeometry(0.045, 14, 10);
    capB.translate(0, -0.06, 0);
    const dot = new SphereGeometry(0.055, 20, 14);
    dot.translate(0, -0.2, 0);
    return merge([hook, capA, capB, dot]);
  },
  arrow: () => {
    const s = new Shape();
    [
      [-0.3, -0.05],
      [0.08, -0.05],
      [0.08, -0.16],
      [0.3, 0],
      [0.08, 0.16],
      [0.08, 0.05],
      [-0.3, 0.05],
    ].forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    return slab(s, 0.07);
  },
};
