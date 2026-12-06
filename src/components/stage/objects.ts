import { type BufferGeometry, Vector3 } from "three";
import type { ObjectKind } from "./objects-map";
import { PAGE_OBJECTS } from "./objects/page";
import { SERVICE_PARTS } from "./objects/service";
import { fit, fitAll, merge, type Part } from "./objects/shared";

/**
 * The site's chrome objects. Every 3D scene builds from this one set, so the
 * spine's speech bubble is the contact page's bubble, and the object that
 * flies from a link to a service page is the one that page takes apart.
 * The objects themselves are in ./objects: page.ts (one piece each) and
 * service.ts (four parts each), built with the helpers in shared.ts.
 */
export type { ObjectKind, Part };
export { bevel, fit, fitAll, merge } from "./objects/shared";

/** An object in its parts, fitted together to `size`. Objects without parts come as one. */
export function buildParts(kind: ObjectKind, size = 1): Part[] {
  const parts = SERVICE_PARTS[kind]?.() ?? [{ geometry: PAGE_OBJECTS[kind]!(), dir: [0, 0, 1] as [number, number, number] }];
  fitAll(parts.map((p) => p.geometry), size);
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    const centre = part.geometry.boundingBox!.getCenter(new Vector3());
    part.geometry.translate(-centre.x, -centre.y, -centre.z);
    part.origin = centre;
  }
  return parts;
}

/** An object as one geometry, fitted to `size`. */
export function buildObject(kind: ObjectKind, size = 1): BufferGeometry {
  if (PAGE_OBJECTS[kind]) return fit(PAGE_OBJECTS[kind]!(), size);
  return fit(merge(buildParts(kind).map((p) => p.geometry)), size);
}
