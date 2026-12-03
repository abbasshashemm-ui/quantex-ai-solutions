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

/**
 * The plate's own reflection: Y2K chrome. A flat mirror shows only a small
 * window of its surroundings, so the shared studio (soft, even grey from the
 * front) reads as matte on it. This one has the hard breaks chrome lettering
 * is painted with: a sky that is brightest at the horizon, a knife-edge
 * horizon, a black floor that lightens toward the ground, and tall strip
 * lights that sweep across the face as it turns.
 */
const DOME_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DOME_FRAGMENT = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    float y = normalize(vDirection).y;
    vec3 sky = mix(vec3(2.4), vec3(0.32), smoothstep(0.0, 0.5, y));
    vec3 ground = mix(vec3(0.012), vec3(0.2), smoothstep(0.02, 0.7, -y));
    gl_FragColor = vec4(mix(ground, sky, smoothstep(-0.006, 0.006, y)), 1.0);
  }
`;

/** Tall strips around the plate: [azimuth, width, intensity]. */
const STRIPS: [number, number, number][] = [
  [0.5, 1.4, 14],
  [1.9, 0.6, 20],
  [3.3, 2.2, 10],
  [4.6, 0.9, 18],
];

export function createPlateEnvironment(renderer: WebGLRenderer): { texture: Texture; dispose: () => void } {
  const scene = new Scene();
  scene.add(
    new Mesh(
      new SphereGeometry(50, 64, 32),
      new ShaderMaterial({ side: BackSide, depthWrite: false, vertexShader: DOME_VERTEX, fragmentShader: DOME_FRAGMENT }),
    ),
  );
  for (const [azimuth, width, intensity] of STRIPS) {
    const strip = new Mesh(
      new PlaneGeometry(width, 34),
      new MeshBasicMaterial({ color: new Color(intensity, intensity, intensity), side: DoubleSide, toneMapped: false }),
    );
    strip.position.set(Math.sin(azimuth) * 20, 6, Math.cos(azimuth) * 20);
    strip.lookAt(0, 6, 0);
    scene.add(strip);
  }

  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0);
  generator.dispose();
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    (object.material as ShaderMaterial | MeshBasicMaterial).dispose();
  });
  return { texture: target.texture, dispose: () => target.dispose() };
}
