import {
  BufferGeometry,
  Color,
  CustomBlending,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineLoop,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import { buildRingSpecs, getUnitLoopPoints } from "./ring-math";

/**
 * Depth for the scenes' backgrounds: a floor the chrome stands on (a soft
 * shadow where it meets it and a reflection that fades with depth), dust at
 * every distance that blurs when it is out of focus, and the mark repeated at
 * the scale of a building, far off. All of it sits in the scene's own space,
 * so it moves against the sculpture as the camera does.
 */

// ——— Reflection ———

export type Reflection = {
  group: Group;
  /** Copies each source's place and finish. Call after the sources have moved, before drawing. */
  sync: () => void;
  /** How much of the reflection shows, 0 to 1. */
  setStrength: (value: number) => void;
  dispose: () => void;
};

/**
 * The sources seen in a mirror at height `floor`, fading out over `fade`
 * below it. Each source's material is copied, so a reflection keeps the
 * source's colour and shine as those change.
 */
export function createReflection(sources: Mesh[], floor: number, { fade = 0.6, strength = 0.32 } = {}): Reflection {
  const group = new Group();
  const uniforms = { uFloor: { value: floor }, uFade: { value: fade }, uStrength: { value: strength } };
  const mirror = new Matrix4().makeTranslation(0, 2 * floor, 0).multiply(new Matrix4().makeScale(1, -1, 1));
  const pairs = sources.map((source) => {
    const material = (source.material as MeshStandardMaterial).clone();
    material.transparent = true;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uFloor;\nvarying float vBelow;")
        .replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nvBelow = uFloor - ( modelMatrix * vec4( transformed, 1.0 ) ).y;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uFade;\nuniform float uStrength;\nvarying float vBelow;")
        .replace(
          "#include <premultiplied_alpha_fragment>",
          [
            "float fall = 1.0 - clamp( vBelow / uFade, 0.0, 1.0 );",
            "gl_FragColor.a *= uStrength * fall * fall;",
            "#include <premultiplied_alpha_fragment>",
          ].join("\n"),
        );
    };
    material.customProgramCacheKey = () => "reflection";
    const mesh = new Mesh(source.geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { source, mesh, material };
  });

  return {
    group,
    sync: () => {
      for (const { source, mesh, material } of pairs) {
        source.updateWorldMatrix(true, false);
        mesh.matrix.multiplyMatrices(mirror, source.matrixWorld);
        mesh.visible = source.visible;
        mesh.geometry = source.geometry;
        const from = source.material as MeshStandardMaterial;
        material.color.copy(from.color);
        material.roughness = from.roughness;
        material.envMapIntensity = from.envMapIntensity;
        material.envMapRotation.copy(from.envMapRotation);
      }
    },
    setStrength: (value) => {
      uniforms.uStrength.value = value;
    },
    dispose: () => pairs.forEach(({ material }) => material.dispose()),
  };
}

// ——— Floor ———

export type FloorShadow =
  /** The mark's outline: an equilateral triangle of this circumradius, turned by `rotation`. */
  | { kind: "triangle"; radius: number; rotation: number }
  /** A soft oval, for objects of any shape. */
  | { kind: "oval"; x: number; z: number };

export type FloorOptions = {
  y: number;
  /** Where the floor ends, fading into the background. */
  radius: number;
  shadow: FloorShadow;
  /** How dark the shadow gets, 0 to 1. */
  shade?: number;
  /** How much brighter than the background the light on the floor is at its middle. */
  pool?: number;
  /** How far the light on the floor reaches. */
  poolRadius?: number;
  /**
   * The background's colour as the scene renders it (linear): the floor fades
   * to it. Null on a see-through canvas, where the floor only darkens and lights
   * what is behind it.
   */
  background: Color | null;
  /** How much of the reflection shows through the floor at its middle (opaque scenes). */
  reveal?: number;
};

export type Floor = {
  mesh: Mesh;
  /** Moves the shadow and the light with the object (floor coordinates). */
  setCentre: (x: number, z: number) => void;
  /** Scales the shadow: 1 resting on the floor, less as the object rises off it. */
  setContact: (value: number) => void;
  dispose: () => void;
};

const FLOOR_VERTEX = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`;

const FLOOR_FRAGMENT = /* glsl */ `
uniform vec3 uBackground;
uniform float uOpaque;
uniform float uRadius;
uniform vec2 uCentre;
uniform float uShape;
uniform vec3 uShadow;
uniform float uShade;
uniform float uContact;
uniform float uPool;
uniform float uPoolRadius;
uniform float uReveal;
varying vec2 vAt;

// Distance to an equilateral triangle, apex up, with half side r (negative inside).
float triangle( vec2 p, float r ) {
  const float k = 1.7320508;
  p.x = abs( p.x ) - r;
  p.y = p.y + r / k;
  if ( p.x + k * p.y > 0.0 ) p = vec2( p.x - k * p.y, -k * p.x - p.y ) / 2.0;
  p.x -= clamp( p.x, -2.0 * r, 0.0 );
  return -length( p ) * sign( p.y );
}

void main() {
  vec2 p = vAt - uCentre;
  float r = length( vAt );
  float shadow;
  if ( uShape < 0.5 ) {
    // Under the mark: a line of shadow along the outer ring, and the inside shaded.
    float c = cos( uShadow.z );
    float s = sin( uShadow.z );
    vec2 q = vec2( c * p.x + s * p.y, -s * p.x + c * p.y );
    float d = triangle( q, uShadow.x * 0.8660254 );
    float line = exp( -abs( d ) / 0.035 );
    float inside = 1.0 - smoothstep( -0.35, 0.55, d );
    shadow = clamp( line * 0.85 + inside * 0.55, 0.0, 1.0 );
  } else {
    vec2 q = p / uShadow.xy;
    shadow = exp( -dot( q, q ) * 2.2 );
  }
  shadow *= uShade * uContact;
  float edge = 1.0 - smoothstep( uRadius * 0.45, uRadius, r );
  float pool = uPool * exp( -pow( length( p ) / uPoolRadius, 2.0 ) ) * edge;
  // Premultiplied: what is behind (the reflection, or the page) shows through
  // where the floor lets it, everything is darkened by the shadow, and the light
  // on the floor is added over it.
  float through = uOpaque > 0.5 ? uReveal * ( 1.0 - smoothstep( 0.0, uPoolRadius * 1.6, length( p ) ) ) : 1.0;
  float dark = shadow * ( uOpaque > 0.5 ? 0.9 : 0.85 * edge );
  vec3 light = uOpaque > 0.5 ? uBackground * pool : vec3( 0.03 * pool );
  gl_FragColor = vec4( uBackground * ( 1.0 - through ) * ( 1.0 - dark ) + light, 1.0 - through * ( 1.0 - dark ) );
}
`;

export function createFloor(options: FloorOptions): Floor {
  const { y, radius, shadow, shade = 0.6, pool = 0.9, poolRadius = radius * 0.32, background, reveal = 0.7 } = options;
  const uniforms = {
    uBackground: { value: background ? background.clone() : new Color(0, 0, 0) },
    uOpaque: { value: background ? 1 : 0 },
    uRadius: { value: radius },
    uCentre: { value: new Vector2() },
    uShape: { value: shadow.kind === "triangle" ? 0 : 1 },
    uShadow: {
      value:
        shadow.kind === "triangle"
          ? new Vector3(shadow.radius, 0, shadow.rotation)
          : new Vector3(shadow.x, shadow.z, 0),
    },
    uShade: { value: shade },
    uContact: { value: 1 },
    uPool: { value: pool },
    uPoolRadius: { value: poolRadius },
    uReveal: { value: reveal },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: FLOOR_VERTEX,
    fragmentShader: FLOOR_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  material.blending = CustomBlending;
  material.blendSrc = OneFactor;
  material.blendDst = OneMinusSrcAlphaFactor;
  const geometry = new PlaneGeometry(radius * 2, radius * 2);
  const mesh = new Mesh(geometry, material);
  // Flat on the ground: the plane's own (x, y) is the floor's (x, -z), as for the mark's rings.
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  // Over the reflection, under the far marks.
  mesh.renderOrder = 1;
  return {
    mesh,
    // The plane's y runs along -z.
    setCentre: (x, z) => {
      uniforms.uCentre.value.set(x, -z);
    },
    setContact: (value) => {
      uniforms.uContact.value = value;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

// ——— Haze ———

export type HazeOptions = {
  count: number;
  /** Where the dust gathers, and how far it spreads from there. */
  centre: Vector3;
  inner: number;
  outer: number;
  /** The lowest and highest the dust floats, in world units. */
  low: number;
  high: number;
  seed?: number;
  /** The background's linear colour, which far dust fades into. */
  background: Color;
};

export type Haze = {
  points: Points;
  /**
   * Per frame: where the camera is focused (its distance from the camera), the
   * viewport's height in device pixels and the camera's vertical field of view.
   */
  update: (time: number, focus: number, pixels: number, fov: number, calm: boolean) => void;
  dispose: () => void;
};

const HAZE_VERTEX = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uFocus;
uniform float uPixels;
uniform float uLow;
uniform float uSpan;
varying float vAlpha;
varying float vSoft;
void main() {
  vec3 p = position;
  // A slow rise, wrapping round, with a little sideways wander.
  p.y = uLow + mod( p.y - uLow + uTime * ( 0.015 + 0.03 * aSeed ), uSpan );
  p.x += sin( uTime * 0.13 + aSeed * 40.0 ) * 0.12;
  p.z += cos( uTime * 0.11 + aSeed * 23.0 ) * 0.12;
  vec4 mv = modelViewMatrix * vec4( p, 1.0 );
  float depth = max( 0.05, -mv.z );
  // Sharp where the camera is focused; nearer or further, a wider, fainter disc.
  float core = ( 0.012 + 0.02 * aSeed ) * uPixels / depth;
  float blur = 0.05 * uPixels * abs( depth - uFocus ) / ( depth * uFocus );
  float size = min( core + blur, 0.06 * uPixels );
  gl_PointSize = max( size, 1.5 );
  vSoft = clamp( blur / max( size, 1e-3 ), 0.0, 1.0 );
  float spread = clamp( ( core * core ) / ( size * size ), 0.04, 1.0 );
  // Dust very close to the lens is dropped; far dust sinks into the background.
  float near = smoothstep( 0.6, 1.8, depth );
  float far = 1.0 - smoothstep( uFocus * 1.05, uFocus * 2.6, depth );
  float wrap = smoothstep( 0.0, 0.08, ( p.y - uLow ) / uSpan ) * ( 1.0 - smoothstep( 0.92, 1.0, ( p.y - uLow ) / uSpan ) );
  float twinkle = 0.8 + 0.2 * sin( uTime * ( 0.6 + aSeed ) + aSeed * 31.0 );
  vAlpha = ( 0.18 + 0.5 * aSeed ) * mix( spread, 1.0, 0.12 ) * near * mix( 0.25, 1.0, far ) * wrap * twinkle;
  gl_Position = projectionMatrix * mv;
}
`;

const HAZE_FRAGMENT = /* glsl */ `
uniform vec3 uColour;
varying float vAlpha;
varying float vSoft;
void main() {
  float d = length( gl_PointCoord - 0.5 ) * 2.0;
  // In focus a soft dot; out of focus a flat disc with a soft rim, like a lens's.
  float spot = exp( -d * d * 4.0 );
  float disc = 1.0 - smoothstep( 0.7, 1.0, d );
  float a = mix( spot, disc * 0.85, vSoft ) * vAlpha;
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( uColour, a );
}
`;

export function createHaze(options: HazeOptions): Haze {
  const { count, centre, inner, outer, low, high, seed = 7 } = options;
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const positions: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < count; i += 1) {
    // Even through the volume, not bunched at the middle.
    const r = Math.sqrt(inner * inner + rnd() * (outer * outer - inner * inner));
    const a = rnd() * Math.PI * 2;
    positions.push(centre.x + Math.cos(a) * r, low + rnd() * (high - low), centre.z + Math.sin(a) * r);
    seeds.push(rnd());
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new Float32BufferAttribute(seeds, 1));
  const uniforms = {
    uTime: { value: 0 },
    uFocus: { value: 10 },
    uPixels: { value: 1000 },
    uLow: { value: low },
    uSpan: { value: high - low },
    uColour: { value: new Color("#e8e8e4") },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: HAZE_VERTEX,
    fragmentShader: HAZE_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  // After the floor, so dust in front of it is not hidden by it.
  points.renderOrder = 2;
  return {
    points,
    update: (time, focus, pixels, fov, calm) => {
      uniforms.uTime.value = calm ? 0 : time;
      uniforms.uFocus.value = focus;
      // Device pixels per world unit at a distance of one.
      uniforms.uPixels.value = pixels / (2 * Math.tan((fov * Math.PI) / 360));
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

// ——— Far marks ———

const SPECS = buildRingSpecs(2);
/** Each ring of the mark is this much larger, and this much turned, than the one inside it. */
const GROWTH = SPECS[0].scale / SPECS[1].scale;
const TWIST = SPECS[0].rotation - SPECS[1].rotation;

export type Mark = {
  /** How many rings out from the mark's outer ring: the spiral carried on outwards. */
  step: number;
  opacity: number;
};

/** The outline of the mark's ring `step` rings outside its outer one, as a line in its own plane. */
function outline(step: number) {
  const scale = GROWTH ** step;
  const turn = TWIST * step;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const points: number[] = [];
  for (const [x, y] of getUnitLoopPoints()) points.push((c * x - s * y) * scale, (s * x + c * y) * scale, 0);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  return geometry;
}

export type FarMarks = {
  group: Group;
  /** Fades every line, 0 to 1, from the opacities it was made with. */
  setFade: (value: number) => void;
  dispose: () => void;
};

/**
 * The mark's spiral carried on outwards, ring after ring, in hairlines. Lying
 * flat they are lines on the floor that run off towards the horizon; standing
 * they are the mark at the size of a building, far behind. `fog` lets the
 * scene's fog take them as they recede.
 */
export function createFarMarks(marks: Mark[], { colour = "#9a9a96", fog = true } = {}): FarMarks {
  const group = new Group();
  const parts = marks.map(({ step, opacity }) => {
    const geometry = outline(step);
    const material = new LineBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, fog });
    const line = new LineLoop(geometry, material);
    line.frustumCulled = false;
    line.renderOrder = 2;
    group.add(line);
    return { geometry, material, opacity };
  });
  return {
    group,
    setFade: (value) => parts.forEach(({ material, opacity }) => (material.opacity = opacity * value)),
    dispose: () =>
      parts.forEach(({ geometry, material }) => {
        geometry.dispose();
        material.dispose();
      }),
  };
}
