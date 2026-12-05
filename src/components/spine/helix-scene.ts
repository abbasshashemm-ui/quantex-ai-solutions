import {
  ACESFilmicToneMapping,
  Box3,
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  HalfFloatType,
  LatheGeometry,
  LinearSRGBColorSpace,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  ShaderMaterial,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createStudioEnvironment } from "@/components/hero/chrome-environment";
import { MotionBlurPass } from "@/components/story/motion-blur";
import { createGlow } from "@/components/story/glow";
import { untoned } from "@/components/story/pyramid-scene";
import { bevel, buildObject, merge, type ObjectKind } from "@/components/stage/objects";

/**
 * The AI solutions page's index: a chrome spine standing in the middle of
 * the stage, twisting as it rises. Each section of the page hangs off its own
 * vertebra on a thin rod, a chrome object that says what the section is
 * (the mark, a speech bubble, the pyramid, a gauge, a cedar, a globe, stairs,
 * a question mark, an arrow), and that vertebra's spinous process points at
 * it. The spine turns to bring the section in focus to the front.
 */
export type HelixScene = {
  /**
   * Draw a frame. Returns the object in focus (the one held, pointed at, or
   * passing the front) and its box on the canvas, in CSS pixels.
   */
  render: (
    time: number,
    pointer: { x: number; y: number },
  ) => { focus: number; x: number; y: number; w: number; h: number };
  /** Turn section `i` to the front and stop there (-1: keep turning). */
  setHeld: (i: number) => void;
  /** The object under the pointer, lit while the spine crawls past (-1: none). */
  setHover: (i: number) => void;
  /** How fast the spine turns: 1 on its own, slower while the visitor points at it. */
  setPace: (pace: number) => void;
  /**
   * Follow the page: where the reader is, in sections (2.5 is halfway through
   * the third), so the spine turns and the camera rides with the scroll. Null:
   * turn on its own again.
   */
  setTrack: (reading: number | null) => void;
  /** 0: the spine in the middle of the canvas; 1: moved aside (away from the copy) while the page is read. */
  setDock: (dock: number) => void;
  /** The section whose object (or vertebra) is under the point (CSS pixels), or -1. */
  hit: (x: number, y: number) => number;
  resize: () => void;
  dispose: () => void;
};

/** Vertical distance between two sections' objects. */
const GAP = 0.64;
/** How far round the spine each section is from the last: the spiral. */
const TURN = 0.92;
/** How far the objects hang from the spine. */
const REACH = 1.8;
/** Vertebrae per section. */
const PER = 2;
const STEP = GAP / PER;
/** Where the arch (and the nerve through it) sits behind the body. */
const ARCH_Z = -0.27;

function vertebraGeometry(): BufferGeometry {
  const profile = [
    [0, -0.13],
    [0.29, -0.13],
    [0.335, -0.115],
    [0.35, -0.08],
    [0.325, 0],
    [0.35, 0.08],
    [0.335, 0.115],
    [0.29, 0.13],
    [0, 0.13],
  ].map(([x, y]) => new Vector2(x, y));
  const body = new LatheGeometry(profile, 48);
  body.translate(0, 0, 0.17);
  const arch = new TorusGeometry(0.16, 0.05, 14, 40);
  arch.rotateX(Math.PI / 2);
  arch.translate(0, 0.02, ARCH_Z);
  const blade = new Shape();
  blade.moveTo(0.36, 0.06);
  blade.lineTo(0.76, -0.1);
  blade.quadraticCurveTo(0.86, -0.16, 0.8, -0.24);
  blade.lineTo(0.7, -0.24);
  blade.lineTo(0.36, -0.06);
  blade.closePath();
  const spinous = new ExtrudeGeometry(blade, { depth: 0.05, ...bevel, bevelThickness: 0.018, bevelSize: 0.018 });
  spinous.translate(0, 0, -0.025);
  spinous.rotateY(Math.PI / 2);
  spinous.translate(0, 0, ARCH_Z + 0.2);
  const wings = [-1, 1].map((side) => {
    const wing = new CapsuleGeometry(0.04, 0.34, 6, 12);
    wing.rotateZ(Math.PI / 2);
    wing.rotateY(side * 0.38);
    wing.translate(side * 0.3, 0.01, ARCH_Z - 0.06);
    return wing;
  });
  const merged = merge([body, arch, spinous, ...wings]);
  merged.scale(0.68, 0.68, 0.68);
  return merged;
}

function discGeometry(): BufferGeometry {
  const profile = [
    [0, -0.04],
    [0.24, -0.04],
    [0.26, -0.02],
    [0.265, 0],
    [0.26, 0.02],
    [0.24, 0.04],
    [0, 0.04],
  ].map(([x, y]) => new Vector2(x, y));
  const disc = new LatheGeometry(profile, 40);
  disc.translate(0, 0, 0.12);
  disc.scale(0.85, 1, 0.85);
  return disc;
}

/** One chrome object per section, in page order. */
const OBJECTS: ObjectKind[] = ["mark", "bubble", "pyramid", "gauge", "cedar", "globe", "stairs", "question", "arrow"];

const NERVE_VERTEX = /* glsl */ `
  varying float vY;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vY = position.y;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const NERVE_FRAGMENT = /* glsl */ `
  uniform float uHead;
  uniform float uTime;
  uniform float uLive;
  varying float vY;
  void main() {
    // Pulses climb the spine; the focused section's level burns brightest.
    float phase = fract(-vY * 0.6 + uTime * 0.5 * uLive);
    float pulse = smoothstep(0.88, 1.0, phase);
    float head = exp(-abs(vY - uHead) * 7.0);
    float c = 0.12 + pulse * 0.9 + head * 2.2;
    gl_FragColor = vec4(vec3(c), 1.0);
  }
`;

export function createHelixScene(
  canvas: HTMLCanvasElement,
  sections: number,
  options: { calm: boolean; bloom: boolean; rtl: boolean },
): HelixScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  const [r, g, b] = untoned("#161616");
  scene.background = new Color().setRGB(r, g, b, LinearSRGBColorSpace);
  const environment = createStudioEnvironment(renderer, { neutral: true });
  scene.environment = environment.texture;
  const camera = new PerspectiveCamera(28, 1, 0.1, 80);

  const spine = new Group();
  scene.add(spine);

  // Section i's level and bearing round the spine.
  const top = ((sections - 1) * GAP) / 2;
  const levelOf = (i: number) => top - i * GAP;
  const bearingOf = (i: number) => i * TURN;

  // The vertebrae, twisting with the spiral: each section's own vertebra
  // points its spinous process (local -z) straight at the section's object.
  const vertebra = vertebraGeometry();
  const disc = discGeometry();
  const plain = new MeshStandardMaterial({ color: "#ffffff", metalness: 1, roughness: 0.38, envMapIntensity: 0.18 });
  const cushion = new MeshStandardMaterial({ color: "#1d1d1d", metalness: 0.3, roughness: 0.55 });
  const bones: { mesh: Mesh; section: number }[] = [];
  const archPoints: Vector3[] = [];
  const first = -1;
  const last = (sections - 1) * PER + 1;
  for (let k = first; k <= last; k += 1) {
    const s = k / PER; // in sections, fractional between them
    const y = top - s * GAP;
    const twist = s * TURN + Math.PI;
    const mesh = new Mesh(vertebra, plain);
    mesh.position.y = y;
    mesh.rotation.y = twist;
    spine.add(mesh);
    bones.push({ mesh, section: MathUtils.clamp(Math.round(s), 0, sections - 1) });
    archPoints.push(new Vector3(Math.sin(twist) * ARCH_Z * 0.68, y, Math.cos(twist) * ARCH_Z * 0.68));
    if (k < last) {
      const pad = new Mesh(disc, cushion);
      pad.position.y = y - STEP / 2;
      pad.rotation.y = twist + TURN / PER / 2;
      spine.add(pad);
    }
  }

  // The nerve, spiralling up through every arch.
  const nervePath = new CatmullRomCurve3([
    archPoints[0].clone().setY(archPoints[0].y + 0.5),
    ...archPoints,
    archPoints[archPoints.length - 1].clone().setY(archPoints[archPoints.length - 1].y - 0.5),
  ]);
  const nerveGeometry = new TubeGeometry(nervePath, archPoints.length * 10, 0.026, 10, false);
  const nerveMaterial = new ShaderMaterial({
    vertexShader: NERVE_VERTEX,
    fragmentShader: NERVE_FRAGMENT,
    uniforms: { uHead: { value: top }, uTime: { value: 0 }, uLive: { value: options.calm ? 0 : 1 } },
    toneMapped: false,
  });
  spine.add(new Mesh(nerveGeometry, nerveMaterial));

  // The sections' objects, each on a rod from its vertebra.
  const rodGeometry = new CylinderGeometry(0.014, 0.014, 1, 10);
  rodGeometry.rotateX(Math.PI / 2);
  type Item = { holder: Group; mesh: Mesh; material: MeshStandardMaterial; geometry: BufferGeometry; on: number };
  const items: Item[] = [];
  for (let i = 0; i < sections; i += 1) {
    const make = OBJECTS[i % OBJECTS.length];
    const geometry = buildObject(make, 0.78);
    const material = new MeshStandardMaterial({ color: "#ffffff", metalness: 1, roughness: 0.12, envMapIntensity: 0.5 });
    const bearing = bearingOf(i);
    const arm = new Group();
    arm.position.y = levelOf(i);
    arm.rotation.y = bearing;
    spine.add(arm);
    // The rod runs out along the arm (+z), from the spinous process's tip.
    const rod = new Mesh(rodGeometry, plain);
    rod.scale.z = REACH - 0.6;
    rod.position.set(0, -0.12, 0.6 + (REACH - 0.6) / 2);
    arm.add(rod);
    const holder = new Group();
    holder.position.set(0, -0.12, REACH);
    arm.add(holder);
    const mesh = new Mesh(geometry, material);
    holder.add(mesh);
    items.push({ holder, mesh, material, geometry, on: i === 0 ? 1 : 0 });
  }

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  // Motion blur where the device can afford it (the same devices that get the glow).
  if (options.bloom) composer.addPass(new MotionBlurPass());
  if (options.bloom) composer.addPass(createGlow(0.26, 0.45, 1.4));
  composer.addPass(new OutputPass());

  let width = 1;
  let height = 1;
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    // A full-width canvas: keep the pixel count in hand.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();

  /** Radians a second: one section comes round every three seconds or so. */
  const DRIFT = 0.3;
  /** How much of the spine the camera frames at once, in world units (about five sections). */
  const FRAME = 3.3;
  let held = -1;
  let hover = -1;
  let pace = 1;
  let paceNow = 1;
  let focus = 0;
  let spin = 0;
  // Down the spine (1) or back up it (-1): the reading runs to the end and turns back.
  let way = 1;
  let track: number | null = null;
  let dock = 0;
  let lastTime = -1;
  let ride = 0;
  const orbit = { x: 0, y: 0 };
  const box = new Box3();
  const corner = new Vector3();

  const render = (time: number, pointer: { x: number; y: number }) => {
    const firstFrame = lastTime < 0;
    const dt = firstFrame ? 0 : MathUtils.clamp(time - lastTime, 0, 0.05);
    lastTime = time;
    const live = options.calm ? 0 : 1;

    // The front: facing the camera, just off the spine's line (towards the index), so the
    // object passing it crosses the clear middle of the screen. With the spine moved aside,
    // it swings round towards the page instead, into the space between the two.
    const side = (options.rtl ? -1 : 1) * (0.12 - dock * 0.57);
    // Where the turning has got to, in sections: section i faces the front at reading i.
    const readingOf = (s: number) => (side - s) / TURN;
    const spinFor = (r: number) => side - r * TURN;
    if (held >= 0 || track !== null || !live || firstFrame) {
      // Screw along to that object (or to where the reader is) until it faces the camera, and stay.
      const goal = spinFor(held >= 0 ? held : track !== null ? MathUtils.clamp(track, 0, sections - 1) : focus);
      const rate = held < 0 && track !== null ? 5 : 2.6;
      spin = firstFrame || !live ? goal : spin + (goal - spin) * (1 - Math.exp(-rate * dt));
      paceNow = 0;
    } else {
      // Always turning, the objects coming round one after another; slower while pointed at.
      paceNow += (pace - paceNow) * (1 - Math.exp(-2.5 * dt));
      const r = readingOf(spin);
      if (r > sections - 0.7) way = -1;
      else if (r < -0.3) way = 1;
      spin -= DRIFT * paceNow * dt * way;
    }
    spine.rotation.y = spin;
    const reading = MathUtils.clamp(readingOf(spin), 0, sections - 1);
    // The object nearest the front.
    const front = Math.round(reading);
    focus = held >= 0 ? held : hover >= 0 ? hover : front;

    orbit.x += (pointer.x * 0.25 * live - orbit.x) * (1 - Math.exp(-3 * dt));
    orbit.y += (pointer.y * 0.2 * live - orbit.y) * (1 - Math.exp(-3 * dt));
    // Close in: frame a few sections at a time, the spine running off the top and
    // bottom, and ride up and down it with the reading.
    const half = Math.tan(MathUtils.degToRad(camera.fov / 2));
    // On a narrow screen the objects may swing out past the edges: the spine is what has to read big.
    const wide = camera.aspect < 1 ? REACH * 1.15 + 0.8 : REACH * 2 + 0.8;
    const distance = Math.max(FRAME / 2 / half, wide / 2 / half / camera.aspect);
    // Where the whole spine fits anyway (narrow screens), hold it still in the middle.
    const reach = (sections - 1) * GAP + 1.6;
    const centre = MathUtils.lerp(levelOf(0), levelOf(sections - 1), 0.5);
    const seen = distance * half * 2;
    const slack = Math.max(0, (reach - seen) / 2 + 0.3);
    const goalY = MathUtils.clamp(levelOf(reading), centre - slack, centre + slack);
    ride = firstFrame || !live ? goalY : ride + (goalY - ride) * (1 - Math.exp(-2.2 * dt));
    camera.position.set(
      Math.sin(orbit.x) * distance,
      ride + 0.25 + orbit.y,
      Math.cos(orbit.x) * distance,
    );
    camera.lookAt(0, ride, 0);
    // Moved aside while the page is read: shift the picture, not the camera, so the spine keeps its angle.
    const shift = dock * 0.3 * (options.rtl ? -1 : 1);
    if (shift !== 0) camera.setViewOffset(width, height, -shift * width, 0, width, height);
    else if (camera.view?.enabled) camera.clearViewOffset();
    scene.environmentRotation.set(0.3, 0.6 + time * 0.04 * live, 0, "XYZ");

    items.forEach((item, i) => {
      const target = i === focus ? 1 : 0;
      item.on = live ? item.on + (target - item.on) * (1 - Math.exp(-5 * dt)) : target;
      item.holder.scale.setScalar(0.8 + item.on * 0.55);
      item.material.envMapIntensity = 0.35 + item.on * 1.25;
      // The focused object turns on its own axis; the rest sway a little.
      item.mesh.rotation.y += dt * (0.25 + item.on * 0.9) * live;
      item.mesh.rotation.x = Math.sin(time * 0.6 + i) * 0.08 * live;
    });

    nerveMaterial.uniforms.uHead.value = levelOf(focus);
    nerveMaterial.uniforms.uTime.value = time;
    composer.render();

    // The focused object's box on the canvas.
    box.setFromObject(items[focus].holder);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let k = 0; k < 8; k += 1) {
      corner.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z);
      corner.project(camera);
      const sx = (corner.x * 0.5 + 0.5) * width;
      const sy = (-corner.y * 0.5 + 0.5) * height;
      x0 = Math.min(x0, sx);
      y0 = Math.min(y0, sy);
      x1 = Math.max(x1, sx);
      y1 = Math.max(y1, sy);
    }
    return { focus, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };

  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const targets: Object3D[] = [...items.map((item) => item.mesh), ...bones.map((bone) => bone.mesh)];
  const hit = (x: number, y: number) => {
    ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const found = raycaster.intersectObjects(targets, false)[0];
    if (!found) return -1;
    const item = items.findIndex((it) => it.mesh === found.object);
    if (item >= 0) return item;
    return bones.find((bone) => bone.mesh === found.object)?.section ?? -1;
  };

  return {
    render,
    setHeld: (i: number) => {
      held = i < 0 ? -1 : MathUtils.clamp(i, 0, sections - 1);
    },
    setHover: (i: number) => {
      hover = i;
    },
    setTrack: (reading: number | null) => {
      track = reading;
    },
    setDock: (value: number) => {
      dock = MathUtils.clamp(value, 0, 1);
    },
    setPace: (value: number) => {
      pace = value;
    },
    hit,
    resize,
    dispose: () => {
      [vertebra, disc, nerveGeometry, rodGeometry, ...items.map((item) => item.geometry)].forEach((geometry) =>
        geometry.dispose(),
      );
      [plain, cushion, nerveMaterial, ...items.map((item) => item.material)].forEach((material) => material.dispose());
      environment.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
