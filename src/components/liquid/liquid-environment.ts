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
 * A near-black world with a cool glowing band at the horizon. Mercury seen
 * from above reflects mostly this band, which is what reads as liquid metal
 * at night rather than as grey plastic.
 */
const DOME_FRAGMENT = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vec3 d = normalize(vDirection);
    float y = d.y;
    vec3 deep = vec3(0.006, 0.007, 0.01);
    vec3 band = vec3(0.26, 0.29, 0.38);
    vec3 sky = vec3(0.03, 0.032, 0.045);
    float horizon = exp(-pow(y / 0.09, 2.0));
    vec3 color = mix(deep, sky, smoothstep(-0.1, 0.6, y));
    color += band * horizon;
    // A faint iridescent wash around the horizon, so even the dark parts of
    // the metal carry colour.
    // Cyan to lime only: no pink or purple in the world's light.
    float a = atan(d.z, d.x);
    vec3 wash = mix(vec3(0.49, 0.94, 1.0), vec3(0.84, 1.0, 0.54), 0.5 + 0.5 * sin(a * 2.0));
    color += wash * horizon * 0.3;
    gl_FragColor = vec4(color, 1.0);
  }
`;

type Panel = {
  size: [number, number];
  position: [number, number, number];
  /** Linear colour; channels above 1 act as light sources. */
  color: string;
  intensity: number;
};

// The palette as light: cyan and lime, plus white key lights.
const PANELS: Panel[] = [
  // Long white strip low over the far horizon: the bright line across the sea.
  { size: [60, 1.4], position: [0, 3, -26], color: "#ffffff", intensity: 9 },
  // Coloured soft boxes around the horizon, picked up by every ripple.
  { size: [14, 5], position: [-20, 6, -16], color: "#7ef0ff", intensity: 7 },
  { size: [14, 5], position: [20, 5, -14], color: "#ffffff", intensity: 5 },
  { size: [10, 4], position: [-24, 4, 8], color: "#7ef0ff", intensity: 5 },
  { size: [10, 4], position: [24, 4, 10], color: "#d6ff8a", intensity: 4 },
  // Key lights for the mark: a tall white strip and a hot glint above.
  { size: [2.2, 22], position: [14, 6, 12], color: "#ffffff", intensity: 18 },
  { size: [16, 8], position: [-12, 14, 14], color: "#cfe9ff", intensity: 5 },
  { size: [4, 4], position: [6, 16, -6], color: "#ffffff", intensity: 20 },
];

function addPanel(scene: Scene, panel: Panel) {
  const color = new Color(panel.color).multiplyScalar(panel.intensity);
  const material = new MeshBasicMaterial({
    color,
    side: DoubleSide,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(...panel.size), material);
  mesh.position.set(...panel.position);
  mesh.lookAt(0, 0, 0);
  scene.add(mesh);
}

/**
 * Builds the prefiltered environment in code, so there is no HDR image to
 * download. The caller owns the result and must call `dispose`.
 */
export function createLiquidEnvironment(renderer: WebGLRenderer): {
  texture: Texture;
  dispose: () => void;
} {
  const scene = new Scene();
  scene.add(
    new Mesh(
      new SphereGeometry(50, 48, 24),
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        vertexShader: DOME_VERTEX,
        fragmentShader: DOME_FRAGMENT,
      }),
    ),
  );
  for (const panel of PANELS) addPanel(scene, panel);

  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.02);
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
