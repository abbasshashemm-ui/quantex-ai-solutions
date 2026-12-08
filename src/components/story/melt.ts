import {
  BufferGeometry,
  Float32BufferAttribute,
  type MeshStandardMaterial,
  type Texture,
  Uint32BufferAttribute,
} from "three";
import { chromeMaterial } from "@/components/hero/chrome-material";
import { getUnitLoop, tubeSize, type RingSpec } from "@/components/hero/ring-math";

/**
 * The end of the home page story: the pyramid turns to melted chrome. Each
 * ring goes heavy and rounded and has run in drips from its underside, but
 * it is solid: the drips have set, nothing moves or collapses.
 *
 * All of it happens in the vertex shader, so the CPU only moves a few
 * uniforms. The rings need a finer mesh than the story's (drips need
 * vertices to run along), so they swap to the geometry built here while
 * the melt runs. Normals are rebuilt from the displaced surface by finite
 * differences, which keeps the reflections clean.
 */

export type MeltRing = {
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  uniforms: Record<string, { value: number }>;
};

const TAU = Math.PI * 2;

/** A ring as a tube with many samples along it, carrying what the shader needs. */
function meltGeometry(spec: RingSpec, samples: number, segments: number) {
  const { points, normals } = getUnitLoop();
  const n = points.length;
  const cumulative = [0];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % n];
    cumulative.push(cumulative[i] + Math.hypot(bx - ax, by - ay));
  }
  const total = cumulative[n];
  const cos = Math.cos(spec.rotation);
  const sin = Math.sin(spec.rotation);
  const { width, depth } = tubeSize(spec.scale);

  const count = samples * segments;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const center = new Float32Array(count * 3);
  const tangent = new Float32Array(count * 3);
  const arc = new Float32Array(count);

  let i = 0;
  for (let s = 0; s < samples; s++) {
    const along = (s / samples) * total;
    while (cumulative[i + 1] < along) i++;
    const t = (along - cumulative[i]) / Math.max(1e-9, cumulative[i + 1] - cumulative[i]);
    const a = points[i];
    const b = points[(i + 1) % n];
    const na = normals[i];
    const nb = normals[(i + 1) % n];
    const px = (a[0] + (b[0] - a[0]) * t) * spec.scale;
    const py = (a[1] + (b[1] - a[1]) * t) * spec.scale;
    let nx0 = na[0] + (nb[0] - na[0]) * t;
    let ny0 = na[1] + (nb[1] - na[1]) * t;
    const nl = Math.hypot(nx0, ny0) || 1;
    nx0 /= nl;
    ny0 /= nl;
    const cx = px * cos - py * sin;
    const cy = px * sin + py * cos;
    const nx = nx0 * cos - ny0 * sin;
    const ny = nx0 * sin + ny0 * cos;
    // Clockwise loop, outward normal (nx, ny): the direction of travel is (ny, -nx).
    const tx = ny;
    const ty = -nx;

    for (let j = 0; j < segments; j++) {
      const phi = (j / segments) * TAU;
      const c = Math.cos(phi);
      const sn = Math.sin(phi);
      const k = s * segments + j;
      const at = k * 3;
      position[at] = cx + width * c * nx;
      position[at + 1] = cy + width * c * ny;
      position[at + 2] = depth * sn;
      const gx = (c / width) * nx;
      const gy = (c / width) * ny;
      const gz = sn / depth;
      const gl = Math.hypot(gx, gy, gz) || 1;
      normal[at] = gx / gl;
      normal[at + 1] = gy / gl;
      normal[at + 2] = gz / gl;
      center[at] = cx;
      center[at + 1] = cy;
      tangent[at] = tx;
      tangent[at + 1] = ty;
      arc[k] = s / samples;
    }
  }

  const indices = new Uint32Array(count * 6);
  let cursor = 0;
  for (let s = 0; s < samples; s++) {
    const s1 = (s + 1) % samples;
    for (let j = 0; j < segments; j++) {
      const j1 = (j + 1) % segments;
      const a = s * segments + j;
      const b = s * segments + j1;
      const c = s1 * segments + j;
      const d = s1 * segments + j1;
      indices[cursor++] = a;
      indices[cursor++] = b;
      indices[cursor++] = c;
      indices[cursor++] = b;
      indices[cursor++] = d;
      indices[cursor++] = c;
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aCenter", new Float32BufferAttribute(center, 3));
  geometry.setAttribute("aTangent", new Float32BufferAttribute(tangent, 3));
  geometry.setAttribute("aArc", new Float32BufferAttribute(arc, 1));
  geometry.setIndex(new Uint32BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return { geometry, loop: total * spec.scale, depth };
}

const RING_VERTEX = /* glsl */ `
uniform float uMelt;
uniform float uLift;
uniform float uFloor;
uniform float uSeed;
uniform float uLoop;
uniform float uDepth;
attribute vec3 aCenter;
attribute vec3 aTangent;
attribute float aArc;

// Where along the ring drips form: a few long ones and some short ones.
float meltDrips(float arc) {
  float a = arc * 6.2831853;
  float big = pow(max(0.0, sin(a * 5.0 + uSeed)), 14.0) * (0.6 + 0.4 * sin(a * 2.0 + uSeed * 1.7));
  float small = pow(max(0.0, sin(a * 9.0 + uSeed * 2.3 + 1.3)), 24.0) * 0.5;
  return big + small;
}

float meltSmax(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(b, a, h) + k * h * (1.0 - h);
}

vec3 meltAt(vec3 p, vec3 c, float arc) {
  float m = uMelt;
  float soft = smoothstep(0.0, 1.0, m);
  float run = smoothstep(0.05, 1.0, m);
  float height = uLift - uFloor;

  vec3 o = p - c;
  float below = clamp(-o.z / uDepth, 0.0, 1.0);
  float drip = meltDrips(arc);
  // The tube goes heavy and rounded, fattest at the tip of a drip.
  o.xy *= 1.0 + 0.7 * soft + 1.7 * below * below * below * drip * run;
  o.z *= 1.0 + 0.25 * soft;
  // The metal has run down from the underside, and set there.
  o.z -= drip * run * (height + 0.04) * 0.78 * pow(below, 1.6);
  // A slight sag between the corners, as if it softened under its own weight.
  float sag = uDepth * 2.2 * soft * (0.5 + 0.5 * sin(arc * 18.8495559 + uSeed + 1.5707963));
  vec3 q = c + o;
  q.z -= sag;
  // Nothing passes through the floor.
  float floorZ = uFloor - uLift;
  q.z = mix(q.z, meltSmax(q.z, floorZ, uDepth * 0.9), smoothstep(0.0, 0.12, m));
  return q;
}
`;

const RING_NORMAL = /* glsl */ `
vec3 meltT = normalize(aTangent);
vec3 meltB = normalize(cross(normal, meltT));
const float meltE = 0.0015;
vec3 meltP = meltAt(position, aCenter, aArc);
vec3 meltP1 = meltAt(position + meltT * meltE, aCenter + meltT * meltE, aArc + meltE / uLoop);
vec3 meltP2 = meltAt(position + meltB * meltE, aCenter, aArc);
vec3 objectNormal = normalize(cross(meltP1 - meltP, meltP2 - meltP));
`;

/** Ring `index` of the pyramid in its melting form. `small` builds a coarser mesh. */
export function createMeltRing(spec: RingSpec, index: number, small: boolean, studio: Texture): MeltRing {
  const { geometry, loop, depth } = meltGeometry(spec, small ? 200 : 360, small ? 16 : 24);
  const uniforms = {
    uMelt: { value: 0 },
    uLift: { value: 0 },
    uFloor: { value: 0 },
    uSeed: { value: index * 1.618 + 0.4 },
    uLoop: { value: loop },
    uDepth: { value: depth },
  };
  const material = chromeMaterial(studio);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${RING_VERTEX}`)
      .replace("#include <beginnormal_vertex>", RING_NORMAL)
      .replace("#include <begin_vertex>", "vec3 transformed = meltP;");
  };
  material.customProgramCacheKey = () => "quantex-melt-ring";
  return { geometry, material, uniforms };
}
