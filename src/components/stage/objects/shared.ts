import { type BufferGeometry, ExtrudeGeometry, Path, Shape, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * What every chrome object is built with: merging parts, fitting to a size,
 * the shared edge (bevel), and the few outlines more than one object uses.
 */

/** Merge parts into one geometry (positions and normals only). */
export function merge(parts: BufferGeometry[]): BufferGeometry {
  const flat = parts.map((g) => {
    const f = g.index ? g.toNonIndexed() : g;
    f.deleteAttribute("uv");
    if (f !== g) g.dispose();
    return f;
  });
  const merged = mergeGeometries(flat, false)!;
  merged.computeVertexNormals();
  flat.forEach((g) => g.dispose());
  return merged;
}

/** Centre geometries together and scale them so the largest side of the whole is `size`. */
export function fitAll(geometries: BufferGeometry[], size = 1): BufferGeometry[] {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const g of geometries) {
    g.computeBoundingBox();
    min.min(g.boundingBox!.min);
    max.max(g.boundingBox!.max);
  }
  const centre = min.clone().add(max).multiplyScalar(0.5);
  const extent = max.clone().sub(min);
  const k = size / Math.max(extent.x, extent.y, extent.z);
  for (const g of geometries) {
    g.translate(-centre.x, -centre.y, -centre.z);
    g.scale(k, k, k);
    g.computeBoundingSphere();
  }
  return geometries;
}

export function fit(geometry: BufferGeometry, size = 1): BufferGeometry {
  return fitAll([geometry], size)[0];
}

export const bevel = { bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 16 };

/** Extrude a shape `depth` deep, centred on z = 0. */
export function slab(shape: Shape, depth: number, edge = bevel): BufferGeometry {
  const g = new ExtrudeGeometry(shape, { depth, ...edge });
  g.translate(0, 0, -depth / 2);
  return g;
}

export function roundedRect(w: number, h: number, r: number, x = 0, y = 0): Shape {
  const s = new Shape();
  const [l, b, rr, t] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  s.moveTo(l + r, b);
  s.lineTo(rr - r, b);
  s.quadraticCurveTo(rr, b, rr, b + r);
  s.lineTo(rr, t - r);
  s.quadraticCurveTo(rr, t, rr - r, t);
  s.lineTo(l + r, t);
  s.quadraticCurveTo(l, t, l, t - r);
  s.lineTo(l, b + r);
  s.quadraticCurveTo(l, b, l + r, b);
  return s;
}

/** A hole for a shape: the outline wound the other way. */
export function hole(shape: Shape): Path {
  return new Path(shape.getPoints(8).reverse());
}

export function bubbleShape(w: number, h: number) {
  return { body: roundedRect(w, h, Math.min(w, h) * 0.32), tail: (() => {
    const tail = new Shape();
    tail.moveTo(-w * 0.32, -h / 2 + 0.04);
    tail.lineTo(-w * 0.1, -h / 2 + 0.04);
    tail.lineTo(-w * 0.34, -h / 2 - h * 0.42);
    tail.closePath();
    return tail;
  })() };
}

/** One object in parts, each with the direction it moves in when the object comes apart. */
export type Part = {
  geometry: BufferGeometry;
  dir: [number, number, number];
  /** Where the part sits in the whole: its geometry is centred on its own middle. */
  origin?: Vector3;
};
