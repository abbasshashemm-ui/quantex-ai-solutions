import { type BufferGeometry, Vector3 } from "three";
import type { ObjectKind } from "./objects-map";
import { PAGE_OBJECTS, markFrames } from "./objects/page";
import { SERVICE_PARTS } from "./objects/service";
import { fitAll, merge, type Part } from "./objects/shared";

/**
 * The site's chrome objects. Every 3D scene builds from this one set, so the
 * spine's speech bubble is the contact page's bubble, and the object that
 * flies from a link to a service page is the one that page takes apart.
 * The objects themselves are in ./objects: page.ts (one piece each) and
 * service.ts (four parts each), built with the helpers in shared.ts.
 */
export type { ObjectKind, Part };
export { bevel, crease, edge, fit, fitAll, lathe, merge, slab } from "./objects/shared";

/** An object's parts as they are drawn, each where it sits in the whole. Objects without parts come as one. */
function drawnParts(kind: ObjectKind): Part[] {
  return SERVICE_PARTS[kind]?.() ?? [{ geometry: PAGE_OBJECTS[kind]!(), dir: [0, 0, 1] }];
}

/**
 * An object in its parts, fitted together to `size`. Each geometry is positions and normals,
 * centred on its own middle, and `origin` says where that middle sits in the whole.
 */
export function buildParts(kind: ObjectKind, size = 1): Part[] {
  const parts = drawnParts(kind);
  for (const part of parts) part.geometry = merge([part.geometry]);
  fitAll(parts.map((p) => p.geometry), size);
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    const centre = part.geometry.boundingBox!.getCenter(new Vector3());
    part.geometry.translate(-centre.x, -centre.y, -centre.z);
    part.origin = centre;
  }
  return parts;
}

/** The mark as its separate frames, outermost first, fitted together to `size` and left where they sit in it. */
export function buildMarkFrames(size = 1): BufferGeometry[] {
  const frames = markFrames().map((frame) => merge([frame]));
  fitAll(frames, size);
  return frames;
}

/**
 * How far each part moves when the object is fully apart, in step with `parts`: its `dir`
 * over the longest `dir` of the object, so the part that travels furthest moves by one.
 */
export function partTravel(parts: Part[]): Vector3[] {
  const longest = Math.max(...parts.map((p) => Math.hypot(...p.dir))) || 1;
  return parts.map((p) => new Vector3(...p.dir).divideScalar(longest));
}

/**
 * An object as one geometry of positions and normals for one material, fitted to `size`:
 * the same size and place as its parts put together. Parts meant as glass are left out.
 */
export function buildObject(kind: ObjectKind, size = 1): BufferGeometry {
  const parts = drawnParts(kind);
  fitAll(parts.map((p) => p.geometry), size);
  const whole = merge(parts.filter((p) => p.material !== "glass").map((p) => p.geometry));
  parts.forEach((p) => p.geometry.dispose());
  whole.computeBoundingBox();
  whole.computeBoundingSphere();
  return whole;
}
