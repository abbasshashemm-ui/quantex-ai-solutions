import {
  BackSide,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  type WebGLRenderer,
} from "three";

const DOME_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * The chrome sky: dark overhead, brightening to a hot line at the horizon, a
 * hard break, black just under it, and a ground that lifts to mid-grey at the
 * nadir. Polished metal reflects this as the light band over a black band
 * that makes chrome read as chrome, on a bevel as much as on a ball. Neutral
 * grey throughout: any tint would show as colour on a large flat face.
 */
const DOME_FRAGMENT = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vec3 d = normalize(vDirection);
    float up = max(d.y, 0.0);
    float down = max(-d.y, 0.0);
    // Linear light: 3.3 on the horizon line, under 1 by six degrees up, 0.12 overhead.
    float sky = 0.025 + 0.9 * exp(-up / 0.45) + 2.4 * exp(-up / 0.04);
    // Black on the line itself, then a quick step up to a dark grey that is
    // lighter than the page (#161616) by three degrees down, so the dark half
    // of a face that looks at the viewer still holds its outline.
    float ground = 0.004 + 0.26 * pow(down, 1.15) + 0.02 * (1.0 - exp(-down / 0.03));
    float level = mix(ground, sky, smoothstep(-0.004, 0.004, d.y));
    // The sky behind the camera is held back, so a face that looks straight
    // at the viewer keeps its tone instead of burning out.
    float behind = smoothstep(0.35, 0.95, normalize(vec3(d.x, 0.0, d.z) + vec3(0.0, 0.0, 1e-5)).z);
    level *= mix(1.0, 0.65, behind * step(0.0, d.y));
    gl_FragColor = vec4(vec3(level), 1.0);
  }
`;

type Panel = {
  size: [number, number];
  position: [number, number, number];
  /** Linear light level; values above 1 act as light sources. */
  intensity: number;
};

const PANELS: Panel[] = [
  // Key: a long soft box overhead, front left. The broad highlight on tops and
  // upper bevels. It is large enough to fill a whole flat face, so it stays
  // under the level where the glow starts: a face that reflects it reads as
  // bright metal, not as a lamp.
  { size: [20, 7], position: [-6, 14, 7], intensity: 1 },
  // A bar high behind the object: top faces show it as a band, not a fill.
  { size: [22, 1.2], position: [0, 9, -15], intensity: 3.5 },
  // Front fill, low and right: a soft gradient for faces that look at the viewer. Under the glow, like the key.
  { size: [9, 3], position: [6, 7, 14], intensity: 0.8 },
  // Strip, right: the long vertical streak down tubes and right-hand edges.
  { size: [1.6, 22], position: [16, 5, 3], intensity: 14 },
  // Strip, left and behind: a thinner second streak, and a rim on the left.
  { size: [1.0, 18], position: [-15, 4, -7], intensity: 9 },
  // Rim, low and behind: lights the bottom edges against the dark page.
  { size: [24, 0.8], position: [0, -3.2, -15], intensity: 7 },
  // Black cards: they cut the horizon line into segments, front left and back right.
  { size: [7, 9], position: [-13, 1.5, 11], intensity: 0.003 },
  { size: [5, 7], position: [12, 1, -12], intensity: 0.003 },
];

function addPanel(scene: Scene, panel: Panel) {
  const material = new MeshBasicMaterial({
    color: new Color(panel.intensity, panel.intensity, panel.intensity),
    side: DoubleSide,
    toneMapped: false,
  });
  const mesh = new Mesh(
    new PlaneGeometry(panel.size[0], panel.size[1]),
    material,
  );
  mesh.position.set(...panel.position);
  mesh.lookAt(0, 0, 0);
  scene.add(mesh);
}

/**
 * Builds the studio environment map in code, so there is no HDR image to
 * download. It is kept sharp: the finish of a surface is its material's
 * roughness, not a blur baked in here. The caller owns the result and must
 * call `dispose`.
 *
 * `neutral` is accepted for callers that ask for it; the studio has no tint
 * either way.
 */
export function createStudioEnvironment(
  renderer: WebGLRenderer,
  options: { neutral?: boolean } = {},
): {
  texture: Texture;
  dispose: () => void;
} {
  void options;
  const scene = new Scene();

  const dome = new Mesh(
    new SphereGeometry(50, 48, 24),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      vertexShader: DOME_VERTEX,
      fragmentShader: DOME_FRAGMENT,
    }),
  );
  scene.add(dome);

  for (const panel of PANELS) addPanel(scene, panel);

  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene);
  generator.dispose();

  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    const material = object.material;
    if (Array.isArray(material)) material.forEach((item) => item.dispose());
    else material.dispose();
  });

  return { texture: target.texture, dispose: () => target.dispose() };
}
