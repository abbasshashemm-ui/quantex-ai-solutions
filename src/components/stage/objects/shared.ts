import {
  BufferAttribute,
  BufferGeometry,
  ExtrudeGeometry,
  type ExtrudeGeometryOptions,
  LatheGeometry,
  Path,
  Shape,
  Vector2,
  Vector3,
} from "three";

/**
 * What every chrome object is built with.
 *   Shading   crease, merge: curves shade smooth, corners stay hard, and merging keeps both.
 *   Solids    slab (a drawn outline given depth and an edge), lathe (a turned profile).
 *   Outlines  arc, fillet, polygon, roundedRect, disc, hole: true circular arcs, drawn as points.
 *   Sizing    fit, fitAll.
 * Units are the object's own: an object is drawn about one unit across and fitted to its size afterwards.
 */

export type Point = [x: number, y: number];
/** A corner, and the radius it is rounded with (none: a sharp corner). */
export type Corner = [x: number, y: number, radius?: number];

// ---------------------------------------------------------------- shading

/** Points closer than 1 / WELD are one point when normals are shared. */
const WELD = 1e5;

/** Whether two faces shade as one surface. `a` and `b` are where their unit normals start in `faces`. */
type Together = (faces: Float32Array, a: number, b: number) => boolean;

/** Working memory for `soften`, kept between calls and grown when a geometry needs more. */
const work = {
  corners: 0,
  faces: new Float32Array(0),
  angle: new Float32Array(0),
  cell: new Int32Array(0),
  first: new Int32Array(0),
  next: new Int32Array(0),
  table: new Int32Array(0),
};

/**
 * Normals for the triangles between corners `start` and `end` of an unindexed geometry.
 * Corners that meet at a point share a normal across the faces that go `together`
 * (each face weighted by its angle at the point) and keep their own across the others.
 */
function soften(geometry: BufferGeometry, start: number, end: number, together: Together): void {
  const p = geometry.attributes.position.array;
  const out = geometry.attributes.normal.array;
  const count = end - start;
  if (count > work.corners) {
    work.corners = 2 ** Math.ceil(Math.log2(count));
    work.faces = new Float32Array(work.corners);
    work.angle = new Float32Array(work.corners);
    work.cell = new Int32Array(work.corners * 3);
    work.first = new Int32Array(work.corners);
    work.next = new Int32Array(work.corners);
    work.table = new Int32Array(work.corners * 2);
  }
  const { faces, angle, cell, first, next, table } = work;
  // Each face's unit normal, stored at its first corner, and its angle at each corner.
  // A triangle without area keeps both at nothing, and so takes no part.
  faces.fill(0, 0, count);
  angle.fill(0, 0, count);
  for (let c = 0; c < count; c += 3) {
    const i = (start + c) * 3;
    const abx = p[i + 3] - p[i];
    const aby = p[i + 4] - p[i + 1];
    const abz = p[i + 5] - p[i + 2];
    const bcx = p[i + 6] - p[i + 3];
    const bcy = p[i + 7] - p[i + 4];
    const bcz = p[i + 8] - p[i + 5];
    const cax = p[i] - p[i + 6];
    const cay = p[i + 1] - p[i + 7];
    const caz = p[i + 2] - p[i + 8];
    const nx = cay * abz - caz * aby;
    const ny = caz * abx - cax * abz;
    const nz = cax * aby - cay * abx;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (length <= 1e-12) continue;
    faces[c] = nx / length;
    faces[c + 1] = ny / length;
    faces[c + 2] = nz / length;
    angle[c] = Math.atan2(length, -(abx * cax + aby * cay + abz * caz));
    angle[c + 1] = Math.atan2(length, -(abx * bcx + aby * bcy + abz * bcz));
    angle[c + 2] = Math.atan2(length, -(bcx * cax + bcy * cay + bcz * caz));
  }

  // Corners at one point, chained from the first of them.
  const size = 2 ** Math.ceil(Math.log2(count * 2));
  table.fill(-1, 0, size);
  next.fill(-1, 0, count);
  for (let c = 0; c < count; c += 1) {
    const i = (start + c) * 3;
    const x = (cell[c * 3] = Math.round(p[i] * WELD));
    const y = (cell[c * 3 + 1] = Math.round(p[i + 1] * WELD));
    const z = (cell[c * 3 + 2] = Math.round(p[i + 2] * WELD));
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (size - 1);
    for (;;) {
      const o = table[h];
      if (o < 0) {
        table[h] = c;
        first[c] = c;
        break;
      }
      if (cell[o * 3] === x && cell[o * 3 + 1] === y && cell[o * 3 + 2] === z) {
        first[c] = o;
        next[c] = next[o];
        next[o] = c;
        break;
      }
      h = (h + 1) & (size - 1);
    }
  }

  for (let c = 0; c < count; c += 1) {
    const f = c - (c % 3);
    let x = 0;
    let y = 0;
    let z = 0;
    for (let j = first[c]; j >= 0; j = next[j]) {
      const g = j - (j % 3);
      if (g !== f && !together(faces, f, g)) continue;
      x += faces[g] * angle[j];
      y += faces[g + 1] * angle[j];
      z += faces[g + 2] * angle[j];
    }
    const length = Math.sqrt(x * x + y * y + z * z);
    if (length === 0) continue;
    const i = (start + c) * 3;
    out[i] = x / length;
    out[i + 1] = y / length;
    out[i + 2] = z / length;
  }
  geometry.attributes.normal.needsUpdate = true;
  geometry.userData.shaded = true;
}

/** The geometry without an index, keeping its groups. */
function unindexed(geometry: BufferGeometry): BufferGeometry {
  if (!geometry.index) return geometry;
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  return flat;
}

/**
 * Smooth normals with creases: faces that meet at less than `degrees` shade as one curved
 * surface, sharper edges stay hard. `group` limits it to the triangles of that material
 * index (an ExtrudeGeometry has its lids in 0 and its sides in 1). Use the returned
 * geometry: an indexed one is replaced by an unindexed copy.
 */
export function crease(geometry: BufferGeometry, degrees = 35, group?: number): BufferGeometry {
  const g = unindexed(geometry);
  if (!g.attributes.normal) g.setAttribute("normal", new BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  const cos = Math.cos((degrees * Math.PI) / 180);
  const together: Together = (n, a, b) => n[a] * n[b] + n[a + 1] * n[b + 1] + n[a + 2] * n[b + 2] > cos;
  if (group === undefined) soften(g, 0, g.attributes.position.count, together);
  else for (const range of g.groups) if (range.materialIndex === group) soften(g, range.start, range.start + range.count, together);
  return g;
}

/** A normal further than this from its own triangle is no curve: the primitive is a prism, smoothed over its corners. */
const PRISM = Math.cos((25 * Math.PI) / 180);

/**
 * Merge parts into one geometry of positions and normals. Each part keeps the normals it
 * comes with (a part without any gets them computed); triangles without area are dropped.
 * One kind of part is not taken at its word: a primitive straight from three whose normals
 * lean more than 25 degrees from its own triangles, which is a prism smoothed over its
 * corners (a cylinder, cone or torus of seven sides or fewer). It is creased instead.
 * What crease, slab, lathe or merge made is always kept as it is.
 */
export function merge(parts: BufferGeometry[]): BufferGeometry {
  const corners = (g: BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count);
  const total = parts.reduce((sum, g) => sum + corners(g) * 3, 0);
  const position = new Float32Array(total);
  const normal = new Float32Array(total);
  let o = 0;

  /** Adds a part's triangles at `o`. With `wary`, stops and says so at the first normal that leans like a prism's. */
  const add = (g: BufferGeometry, wary: boolean): boolean => {
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const index = g.index?.array;
    for (let c = 0, last = corners(g) - 3; c <= last; c += 3) {
      const a = (index ? index[c] : c) * 3;
      const b = (index ? index[c + 1] : c + 1) * 3;
      const d = (index ? index[c + 2] : c + 2) * 3;
      const ux = p[b] - p[a];
      const uy = p[b + 1] - p[a + 1];
      const uz = p[b + 2] - p[a + 2];
      const vx = p[d] - p[a];
      const vy = p[d + 1] - p[a + 1];
      const vz = p[d + 2] - p[a + 2];
      const cx = uy * vz - uz * vy;
      const cy = uz * vx - ux * vz;
      const cz = ux * vy - uy * vx;
      const area = cx * cx + cy * cy + cz * cz;
      if (area < 1e-20) continue;
      if (wary) {
        const least = PRISM * Math.sqrt(area);
        if (
          n[a] * cx + n[a + 1] * cy + n[a + 2] * cz < least ||
          n[b] * cx + n[b + 1] * cy + n[b + 2] * cz < least ||
          n[d] * cx + n[d + 1] * cy + n[d + 2] * cz < least
        ) {
          return false;
        }
      }
      for (let k = 0; k < 3; k += 1) {
        position[o + k] = p[a + k];
        position[o + 3 + k] = p[b + k];
        position[o + 6 + k] = p[d + k];
        normal[o + k] = n[a + k];
        normal[o + 3 + k] = n[b + k];
        normal[o + 6 + k] = n[d + k];
      }
      o += 9;
    }
    return true;
  };

  for (const g of parts) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const from = o;
    if (!add(g, !g.userData.shaded)) {
      o = from;
      const creased = crease(g);
      add(creased, false);
      creased.dispose();
    }
    g.dispose();
  }
  const merged = new BufferGeometry();
  merged.setAttribute("position", new BufferAttribute(o < total ? position.slice(0, o) : position, 3));
  merged.setAttribute("normal", new BufferAttribute(o < total ? normal.slice(0, o) : normal, 3));
  merged.userData.shaded = true;
  return merged;
}

// ----------------------------------------------------------------- sizing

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

// ----------------------------------------------------------------- solids

/**
 * How a slab's lids meet its walls. `bevelSize` is how far the edge cuts in from the drawn
 * outline, `bevelThickness` how far it reaches beyond `depth` on each side.
 */
export type Edge = Pick<
  ExtrudeGeometryOptions,
  "bevelEnabled" | "bevelThickness" | "bevelSize" | "bevelSegments" | "bevelOffset" | "curveSegments" | "steps"
> & {
  /** The edge shades as flat cut facets (a chamfer) instead of one round. */
  faceted?: boolean;
  /** Corners of the outline that turn by more than this many degrees stay hard (40). */
  crease?: number;
};

/** The edge slabs had before edges were named; the same as edge("round"). */
export const bevel = { bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 16 };

/**
 * A named edge, `size` wide and deep: "round" is a soft quarter-round that runs smoothly
 * into lid and wall, "chamfer" one flat 45 degree cut for cut-metal glyphs.
 */
export function edge(kind: "round" | "chamfer", size = 0.02, more: Edge = {}): Edge {
  const round = kind === "round";
  return {
    bevelEnabled: true,
    bevelThickness: size,
    bevelSize: size,
    bevelSegments: round ? Math.max(2, Math.min(8, Math.round(size * 200))) : 1,
    curveSegments: 16,
    faceted: !round,
    ...more,
  };
}

/**
 * Extrude an outline into a solid centred on z = 0. The outline as drawn is the widest
 * section: the edge cuts inwards from it, so strokes must be wider than twice the edge.
 * A corner is either sharp or rounded by more than the edge. The solid is `depth` plus the
 * edge's thickness on each side deep. Lids are exactly flat; walls and edge shade smooth
 * along the outline's curves and hard at its corners.
 */
export function slab(shape: Shape | Shape[], depth: number, edging: "round" | "chamfer" | Edge = "round"): BufferGeometry {
  const { faceted = false, crease: degrees = 40, ...given } = typeof edging === "string" ? edge(edging) : edging;
  const options = { ...bevel, ...given };
  const bevelled = options.bevelEnabled && options.bevelThickness > 0;
  const g = new ExtrudeGeometry(shape, { depth, bevelOffset: bevelled ? -options.bevelSize : 0, ...options });
  g.translate(0, 0, -depth / 2);

  // Along the outline faces go together unless it turns a corner; across the edge a round is one surface, a chamfer its own.
  const cos = Math.cos((degrees * Math.PI) / 180);
  const together: Together = (n, a, b) =>
    n[a] * n[b] + n[a + 1] * n[b + 1] > cos * Math.sqrt((n[a] * n[a] + n[a + 1] * n[a + 1]) * (n[b] * n[b] + n[b + 1] * n[b + 1])) &&
    (!faceted || Math.abs(n[a + 2] - n[b + 2]) < 0.1);
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  const wall = depth / 2 + 1e-6;
  const rim = depth / 2 + options.bevelThickness - 1e-6;
  let inverted = false;
  for (const sides of g.groups) {
    if (sides.materialIndex !== 1) continue;
    // An edge face that looks away from its own lid: the edge has cut right through that part of the outline.
    for (let i = sides.start * 3; i < (sides.start + sides.count) * 3; i += 9) inverted ||= n[i + 2] * (p[i + 2] + p[i + 5] + p[i + 8]) < -1e-9;
    soften(g, sides.start, sides.start + sides.count, together);
    if (faceted || !bevelled) continue;
    // A round leaves the lid along the lid and reaches the wall along the wall.
    for (let i = sides.start * 3; i < (sides.start + sides.count) * 3; i += 3) {
      const z = p[i + 2];
      if (Math.abs(z) > rim) {
        n[i] = n[i + 1] = 0;
        n[i + 2] = Math.sign(z);
      } else if (Math.abs(z) < wall) {
        const length = Math.hypot(n[i], n[i + 1]) || 1;
        n[i] /= length;
        n[i + 1] /= length;
        n[i + 2] = 0;
      }
    }
  }
  if (inverted && process.env.NODE_ENV !== "production") {
    console.warn(`slab: an edge of ${options.bevelSize} is too wide for this outline (a stroke under twice it, or a corner rounded by no more than it)`);
  }
  return g;
}

/**
 * Turn a profile of [radius, height] points about the y axis. Steps in the profile sharper
 * than `degrees` are crisp edges, gentler ones one smooth surface, and the turn itself is
 * smooth from 12 segments up (3 or 4 make a prism). The profile may run either way; where it
 * starts or ends on the axis the solid is closed there. Positions and normals only.
 */
export function lathe(profile: Point[], segments = 48, degrees = 35): BufferGeometry {
  // Outwards is to the right of a profile that runs up the outside: one that encloses less than nothing runs the other way.
  let volume = 0;
  for (let i = 0; i + 1 < profile.length; i += 1) {
    const [a, ya] = profile[i];
    const [b, yb] = profile[i + 1];
    volume += (a * a + a * b + b * b) * (yb - ya);
  }
  const points = (volume < 0 ? [...profile].reverse() : profile).map(([x, y]) => new Vector2(Math.max(x, 0), y));
  return merge([crease(new LatheGeometry(points, segments), degrees)]);
}

// --------------------------------------------------------------- outlines

/** The most an arc may stray from the true circle. */
const SAG = 2e-4;
/** The longest step of an arc, well under any crease angle: a round never shades as facets. */
const STEP = Math.PI / 8;

/**
 * Points along a circular arc about (cx, cy) from angle `from` to angle `to` (radians,
 * anticlockwise when `to` is the larger), both ends included, as many as a smooth curve of
 * that radius needs.
 */
export function arc(cx: number, cy: number, r: number, from: number, to: number): Point[] {
  const step = Math.min(STEP, Math.sqrt((8 * SAG) / Math.max(r, SAG)));
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / step - 1e-9));
  return Array.from({ length: steps + 1 }, (_, k): Point => {
    const a = from + ((to - from) * k) / steps;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

/**
 * The points of a path through `corners`, each corner with a radius rounded by a true arc
 * of that radius (cut down where two rounds would not fit on the edge between them).
 * `closed`: the path returns to its start (a polygon); open, its two ends stay as they are.
 */
export function fillet(corners: Corner[], closed = true): Point[] {
  const count = corners.length;
  const at = (i: number) => new Vector2(corners[(i + count) % count][0], corners[(i + count) % count][1]);
  // What each round takes from its two edges, and half the angle between them.
  const half: number[] = [];
  const cut = corners.map(([x, y, r = 0], i) => {
    half[i] = 0;
    if (r <= 0 || (!closed && (i === 0 || i === count - 1))) return 0;
    const here = new Vector2(x, y);
    half[i] = Math.abs(at(i - 1).sub(here).angleTo(at(i + 1).sub(here))) / 2;
    return half[i] > 1e-4 && half[i] < Math.PI / 2 - 1e-4 ? r / Math.tan(half[i]) : 0;
  });
  const keep = cut.map(() => 1);
  for (let i = 0; i < (closed ? count : count - 1); i += 1) {
    const j = (i + 1) % count;
    const room = at(i).distanceTo(at(j));
    if (cut[i] + cut[j] > room) {
      keep[i] = Math.min(keep[i], room / (cut[i] + cut[j]));
      keep[j] = Math.min(keep[j], room / (cut[i] + cut[j]));
    }
  }

  const points: Point[] = [];
  const add = ([x, y]: Point) => {
    const last = points[points.length - 1];
    if (!last || Math.hypot(x - last[0], y - last[1]) > 1e-7) points.push([x, y]);
  };
  corners.forEach(([x, y], i) => {
    const t = cut[i] * keep[i];
    if (t <= 1e-7) return add([x, y]);
    const here = new Vector2(x, y);
    const a = at(i - 1).sub(here).normalize();
    const b = at(i + 1).sub(here).normalize();
    const centre = a.clone().add(b).normalize().multiplyScalar(t / Math.cos(half[i])).add(here);
    const start = a.multiplyScalar(t).add(here).sub(centre);
    const stop = b.multiplyScalar(t).add(here).sub(centre);
    const from = Math.atan2(start.y, start.x);
    let sweep = Math.atan2(stop.y, stop.x) - from;
    if (sweep > Math.PI) sweep -= Math.PI * 2;
    if (sweep < -Math.PI) sweep += Math.PI * 2;
    arc(centre.x, centre.y, t * Math.tan(half[i]), from, from + sweep).forEach(add);
  });
  const [first, last] = [points[0], points[points.length - 1]];
  if (closed && points.length > 1 && Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-7) points.pop();
  return points;
}

/** A closed outline through `corners`, each [x, y] or, to round it, [x, y, radius]. */
export function polygon(corners: Corner[]): Shape {
  return new Shape(fillet(corners).map(([x, y]) => new Vector2(x, y)));
}

/** A `w` by `h` rectangle centred on (x, y) with circular corners of radius `r`. */
export function roundedRect(w: number, h: number, r: number, x = 0, y = 0): Shape {
  const [l, b, rr, t] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  return polygon([
    [l, b, r],
    [rr, b, r],
    [rr, t, r],
    [l, t, r],
  ]);
}

/** A circle of radius `r` about (x, y). */
export function disc(r: number, x = 0, y = 0): Shape {
  return new Shape(
    arc(x, y, r, 0, Math.PI * 2)
      .slice(1)
      .map(([px, py]) => new Vector2(px, py)),
  );
}

/**
 * A hole for a shape: the outline wound the other way. Outlines made here are points and
 * come through as they are; `divisions` only samples an outline drawn with curves.
 */
export function hole(shape: Shape, divisions = 16): Path {
  return new Path(shape.getPoints(divisions).reverse());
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

// ------------------------------------------------------------------ parts

/** One object in parts, each with the way it moves when the object comes apart. */
export type Part = {
  geometry: BufferGeometry;
  /** Which way it moves and, by its length against the object's longest `dir`, how far. */
  dir: [number, number, number];
  /** Where the part sits in the whole: its geometry is centred on its own middle. */
  origin?: Vector3;
  /** Drawn as see-through glass where the parts are drawn one by one; left out of the object in one piece. */
  material?: "glass";
};
