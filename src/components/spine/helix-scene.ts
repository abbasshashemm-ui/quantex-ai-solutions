import { warmUp } from "@/components/story/warm";
import {
  ACESFilmicToneMapping,
  Box3,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Fog,
  Group,
  HalfFloatType,
  LatheGeometry,
  LinearSRGBColorSpace,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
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
import { createFarMarks, createFloor, createHaze, type FarMarks } from "@/components/hero/depth";
import {
  SHINE,
  chromeMaterial,
  gunmetalMaterial,
  inkMaterial,
  smokedGlassMaterial,
  turnStudio,
} from "@/components/hero/chrome-material";
import { MotionBlurPass } from "@/components/story/motion-blur";
import { steadyResolution } from "@/components/story/gpu";
import { createGlow } from "@/components/story/glow";
import { untoned } from "@/components/story/pyramid-scene";
import { bevel, buildObject, merge, type ObjectKind } from "@/components/stage/objects";

/**
 * The AI solutions page's index: a chrome spine standing in the middle of
 * the stage, twisting as it rises. Each section of the page hangs off its own
 * vertebra on a thin rod, a chrome object that says what the section is
 * (the mark, a speech bubble, the pyramid, a gauge, a cedar, a globe, stairs,
 * a question mark, an arrow), and that vertebra's spinous process points at
 * it. Each object stands before a smoked-glass panel in a chrome frame, with
 * the section's number and name on the glass; the vertebrae are smoked glass
 * too, the nerve glowing through them. The spine turns to bring the section
 * in focus to the front. An arm is out only while it points into clear space:
 * as it turns towards the copy or the edge of the screen it draws back into
 * the spine.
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
  /** Where across the canvas the spine stands, in CSS pixels from its left edge (null: the middle). */
  setAxis: (x: number | null) => void;
  /**
   * The part of the canvas the page leaves clear, from `left` to `right` in CSS
   * pixels: the arms are out only where they fit inside it.
   */
  setClear: (left: number, right: number) => void;
  /** Leave section `i`'s object off its panel (-1: none), while the same object flies in to it. */
  setAway: (i: number) => void;
  /** The section whose object (or vertebra) is under the point (CSS pixels), or -1. */
  hit: (x: number, y: number) => number;
  /** Compiles the shaders before the first frame, without blocking the page where the driver allows. */
  warm: () => Promise<void>;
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
/** Where a section's rod leaves its vertebra, along the arm. */
const ROD_FROM = 0.6;
/** The width of the scene a narrow screen frames, in world units. */
const NARROW = 2.1;
/** Half the width an object in focus and its panel take up, in world units. */
const HALF_OBJECT = 0.5;
/**
 * The turn of the spine for a place among the sections: it waits with each
 * section's object at the front for most of that section's share, then moves
 * on quickly, so an object is rarely caught half-way out.
 */
const dwell = (t: number) => {
  const i = Math.round(t);
  const f = t - i;
  return i + Math.sign(f) * 0.5 * (Math.abs(f) * 2) ** 3;
};
/** How far an object swings to either side of facing out along its arm, in radians. */
const SWAY = 0.55;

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

/** A rounded rectangle, centred. */
function roundedRect(w: number, h: number, r: number): Shape {
  const shape = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

/** The panels behind the objects: size, and where the panel sits on the object's holder. */
const PANEL = { w: 0.92, h: 1.18, r: 0.09, y: -0.1, z: -0.42 };

function panelGeometries(): { glass: BufferGeometry; rim: BufferGeometry; face: BufferGeometry } {
  const glass = new ExtrudeGeometry(roundedRect(PANEL.w - 0.03, PANEL.h - 0.03, PANEL.r - 0.015), {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 10,
  });
  glass.translate(0, 0, -0.018);
  const frame = roundedRect(PANEL.w, PANEL.h, PANEL.r);
  frame.holes.push(roundedRect(PANEL.w - 0.036, PANEL.h - 0.036, PANEL.r - 0.018));
  const rim = new ExtrudeGeometry(frame, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 10,
  });
  rim.translate(0, 0, -0.025);
  const face = new PlaneGeometry(PANEL.w - 0.04, PANEL.h - 0.04);
  face.translate(0, 0, 0.03);
  return { glass, rim, face };
}

/** The number and name on a panel's glass, drawn in the page's own type. */
function panelLabel(n: number, label: string, rtl: boolean, from: Element): CanvasTexture {
  const W = 512;
  const H = Math.round((W * (PANEL.h - 0.04)) / (PANEL.w - 0.04));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const style = getComputedStyle(from);
  const serif = style.getPropertyValue("--font-serif").trim() || "serif";
  const arabic = style.getPropertyValue("--font-arabic").trim() || "sans-serif";
  const mono = style.getPropertyValue("--font-mono").trim() || "monospace";
  const draw = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    const pad = 34;
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = rtl ? "right" : "left";
    const edge = rtl ? W - pad : pad;
    ctx.fillStyle = "rgba(235,235,235,0.7)";
    ctx.font = `500 22px ${mono}`;
    ctx.textBaseline = "top";
    ctx.fillText(String(n + 1).padStart(2, "0"), edge, pad);
    // A hairline under the number, as on the page.
    ctx.fillStyle = "rgba(235,235,235,0.28)";
    ctx.fillRect(rtl ? W - pad - 60 : pad, pad + 34, 60, 1.5);
    ctx.fillStyle = "#f2f2f2";
    ctx.font = rtl ? `700 40px ${arabic}` : `italic 400 50px ${serif}`;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(label, edge, H - pad - 4, W - pad * 2);
    texture.needsUpdate = true;
  };
  draw();
  // Draw again once the page's fonts are in.
  document.fonts?.ready.then(draw).catch(() => {});
  return texture;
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
  options: { calm: boolean; bloom: boolean; rtl: boolean; labels?: string[] },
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
  const studio = environment.texture;
  const plain = gunmetalMaterial(studio);
  // Smoked glass: real transmission where the device can afford it (the background and
  // the nerve seen darkened through it); elsewhere a dark see-through stand-in.
  const glass = smokedGlassMaterial(studio, { transmission: options.bloom });
  const frameChrome = chromeMaterial(studio);
  // The transmission pass at half size: the glass is frosted anyway.
  renderer.transmissionResolutionScale = 0.5;
  const cushion = inkMaterial(studio);
  const bones: { mesh: Mesh; section: number }[] = [];
  const archPoints: Vector3[] = [];
  const first = -1;
  const last = (sections - 1) * PER + 1;
  for (let k = first; k <= last; k += 1) {
    const s = k / PER; // in sections, fractional between them
    const y = top - s * GAP;
    const twist = s * TURN + Math.PI;
    const mesh = new Mesh(vertebra, glass);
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
  type Item = {
    arm: Group;
    rod: Mesh;
    /** Where the object is in its sway. */
    phase: number;
    holder: Group;
    mesh: Mesh;
    material: MeshStandardMaterial;
    geometry: BufferGeometry;
    face: MeshBasicMaterial;
    board: Group;
    on: number;
  };
  const items: Item[] = [];
  const panel = panelGeometries();
  for (let i = 0; i < sections; i += 1) {
    const make = OBJECTS[i % OBJECTS.length];
    const geometry = buildObject(make, 0.78);
    const material = chromeMaterial(studio, { shine: SHINE.dim });
    const bearing = bearingOf(i);
    const arm = new Group();
    arm.position.y = levelOf(i);
    arm.rotation.y = bearing;
    spine.add(arm);
    // The rod runs out along the arm (+z), from the spinous process's tip to
    // the panel (its length is set each frame, as the panel moves with the focus).
    const rod = new Mesh(rodGeometry, plain);
    rod.position.y = -0.12;
    arm.add(rod);
    const holder = new Group();
    holder.position.set(0, -0.12, REACH);
    arm.add(holder);
    const mesh = new Mesh(geometry, material);
    holder.add(mesh);
    // The panel the object stands before, the rod running into it.
    const board = new Group();
    board.position.set(0, PANEL.y, PANEL.z);
    board.add(new Mesh(panel.glass, glass), new Mesh(panel.rim, frameChrome));
    const face = new MeshBasicMaterial({
      map: panelLabel(i, options.labels?.[i] ?? "", options.rtl, canvas),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.4,
    });
    board.add(new Mesh(panel.face, face));
    holder.add(board);
    items.push({ arm, rod, phase: i * 1.3, holder, mesh, material, geometry, face, board, on: i === 0 ? 1 : 0 });
  }

  // Depth behind the spine: dust at every distance, and the mark at the size of a
  // building, standing far back at its own heights, so that it moves against the
  // spine as the camera rides up and down.
  const background = scene.background as Color;
  const bottom = levelOf(sections - 1);
  const haze = createHaze({
    count: window.innerWidth <= 700 ? 180 : 340,
    centre: new Vector3(0, 0, 0),
    inner: 2.6,
    outer: 15,
    low: bottom - 3,
    high: top + 3,
    seed: 5,
    background,
  });
  scene.add(haze.points);
  const farMarks: FarMarks[] = [
    { step: 12, opacity: 0.14, at: [-2.6, top - 0.5, -9], turn: 0.4 },
    { step: 16, opacity: 0.1, at: [3.4, (top + bottom) / 2, -15], turn: -0.25 },
    { step: 13, opacity: 0.12, at: [-1.8, bottom + 0.4, -11], turn: 1.1 },
  ].map(({ step, opacity, at, turn }) => {
    const marks = createFarMarks([{ step, opacity }], { fog: false });
    marks.group.position.set(at[0], at[1], at[2]);
    marks.group.rotation.set(0, 0, turn);
    scene.add(marks.group);
    return marks;
  });
  // A light far behind the spine, beyond the marks: it rides at half the camera's pace.
  const backlight = createFloor({
    y: 0,
    radius: 26,
    shadow: { kind: "oval", x: 1, z: 1 },
    shade: 0,
    pool: 0.8,
    poolRadius: 10,
    background,
    reveal: 0,
  });
  backlight.mesh.rotation.set(0, 0, 0);
  backlight.mesh.position.set(0, 0, -24);
  backlight.mesh.renderOrder = -1;
  (backlight.mesh.material as ShaderMaterial).fog = false;
  scene.add(backlight.mesh);
  scene.fog = new Fog(background.clone(), 9, 30);

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  // Motion blur where the device can afford it (the same devices that get the glow).
  if (options.bloom) composer.addPass(new MotionBlurPass());
  if (options.bloom) composer.addPass(createGlow(0.26, 0.45));
  composer.addPass(new OutputPass());

  let width = 1;
  let height = 1;
  // The sharpest it draws; lowered (never below 1) if frames run slow.
  let ratioCap = 1.5;
  const steady = steadyResolution();
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    // A full-width canvas: keep the pixel count in hand.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratioCap));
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
  // How far the spine has turned, in sections, and the bearing its front is at.
  let turn = 0;
  let front = 0;
  // Down the spine (1) or back up it (-1): the reading runs to the end and turns back.
  let way = 1;
  let track: number | null = null;
  let axisAt: number | null = null;
  let lastTime = -1;
  let ride = 0;
  // Frame time, smoothed, and frames since the last change of sharpness.
  let pace60 = 1 / 60;
  let since = 0;
  const orbit = { x: 0, y: 0 };
  const clear = { left: 0, right: Infinity };
  const box = new Box3();
  const corner = new Vector3();

  const render = (time: number, pointer: { x: number; y: number }) => {
    const firstFrame = lastTime < 0;
    const dt = firstFrame ? 0 : MathUtils.clamp(time - lastTime, 0, 0.05);
    lastTime = time;
    const live = options.calm ? 0 : 1;
    // Slow frames for a second and a half or so: draw fewer pixels.
    if (dt > 0) {
      pace60 += (dt - pace60) * 0.05;
      since += 1;
      if (!steady && since > 90 && pace60 > 1 / 45 && ratioCap > 1 && (window.devicePixelRatio || 1) > 1) {
        ratioCap = Math.max(1, ratioCap - 0.25);
        since = 0;
        resize();
      }
    }

    const half = Math.tan(MathUtils.degToRad(camera.fov / 2));
    // On a narrow screen the spine fills the width and the object in front of it reads big:
    // the arms to either side stay drawn in.
    const wide = camera.aspect < 1 ? NARROW : REACH * 2 + 0.8;
    const distance = Math.max(FRAME / 2 / half, wide / 2 / half / camera.aspect);
    const mirror = options.rtl ? -1 : 1;
    // The clear space to either side of the spine, in world units at its depth.
    const unit = height / (2 * half * distance);
    const axis = axisAt ?? width / 2;
    const roomLeft = (axis - Math.max(0, clear.left)) / unit;
    const roomRight = (Math.min(width, clear.right) - axis) / unit;
    // Which edge of the clear space an object crosses on an arm at `angle` from
    // the camera, `out` of the way along its reach: -1 left, 1 right, 0 neither.
    // An arm that points at the camera brings its object closer, and so larger.
    const crowds = (angle: number, out: number) => {
      const near = distance / (distance - REACH * out * Math.cos(angle));
      const x = REACH * out * Math.sin(angle) * near;
      const h = HALF_OBJECT * out * near;
      return x - h < -roomLeft ? -1 : x + h > roomRight ? 1 : 0;
    };
    /** How far out (0 to 1) an arm at `angle` can be with its object still in the clear. */
    const fit = (angle: number) => {
      if (!crowds(angle, 1)) return 1;
      let lo = 0;
      let hi = 1;
      for (let n = 0; n < 7; n += 1) {
        const mid = (lo + hi) / 2;
        if (crowds(angle, mid)) hi = mid;
        else lo = mid;
      }
      return lo;
    };
    // The camera leans towards the pointer.
    orbit.x += (pointer.x * 0.25 * live - orbit.x) * (1 - Math.exp(-3 * dt));
    orbit.y += (pointer.y * 0.2 * live - orbit.y) * (1 - Math.exp(-3 * dt));
    // The front: facing the camera, just off the spine's line (towards the index). From
    // there it turns back as far as it must for the object to stay in the clear, seen
    // from where the camera has leant to.
    let side = mirror * 0.12;
    for (let n = 0; n < 40; n += 1) {
      const crowded = crowds(side - orbit.x, 1);
      if (!crowded) break;
      side -= crowded * 0.02;
    }
    front = firstFrame || !live ? side : front + (side - front) * (1 - Math.exp(-8 * dt));
    if (held >= 0 || track !== null || !live || firstFrame) {
      // Screw along to that object (or to where the reader is) until it faces the camera, and stay.
      const goal = held >= 0 ? held : track !== null ? MathUtils.clamp(track, 0, sections - 1) : focus;
      const rate = held < 0 && track !== null ? 5 : 2.6;
      turn = firstFrame || !live ? goal : turn + (goal - turn) * (1 - Math.exp(-rate * dt));
      paceNow = 0;
    } else {
      // Always turning, the objects coming round one after another; slower while pointed at.
      paceNow += (pace - paceNow) * (1 - Math.exp(-2.5 * dt));
      if (turn > sections - 0.7) way = -1;
      else if (turn < -0.3) way = 1;
      turn += (DRIFT / TURN) * paceNow * dt * way;
    }
    // Section i faces the front at turn i.
    const spin = front - dwell(turn) * TURN;
    spine.rotation.y = spin;
    const reading = MathUtils.clamp(turn, 0, sections - 1);
    // The object nearest the front.
    focus = held >= 0 ? held : hover >= 0 ? hover : Math.round(reading);

    // Close in: frame a few sections at a time, the spine running off the top and
    // bottom, and ride up and down it with the reading.
    // Where the whole spine fits anyway (narrow screens), hold it still in the middle.
    const reach = (sections - 1) * GAP + 1.6;
    const centre = MathUtils.lerp(levelOf(0), levelOf(sections - 1), 0.5);
    const seen = distance * half * 2;
    const slack = Math.max(0, (reach - seen) / 2 + 0.3);
    // The last sections ride higher than the first ride low: their objects hang towards the
    // camera and below its eye, and would otherwise run off the foot of the screen. On a
    // narrow screen they ride all the way: there the page slides up over the spine from below.
    const low = camera.aspect < 1 ? Infinity : slack + 0.35;
    const goalY = MathUtils.clamp(levelOf(reading), centre - low, centre + slack);
    ride = firstFrame || !live ? goalY : ride + (goalY - ride) * (1 - Math.exp(-2.2 * dt));
    camera.position.set(
      Math.sin(orbit.x) * distance,
      ride + 0.25 + orbit.y,
      Math.cos(orbit.x) * distance,
    );
    camera.lookAt(0, ride, 0);
    // Off the middle of the canvas: shift the picture, not the camera, so the spine keeps its angle.
    const shift = Math.round(width / 2 - axis);
    if (shift !== 0) camera.setViewOffset(width, height, shift, 0, width, height);
    else if (camera.view?.enabled) camera.clearViewOffset();

    items.forEach((item, i) => {
      const target = i === focus ? 1 : 0;
      item.on = live ? item.on + (target - item.on) * (1 - Math.exp(-5 * dt)) : target;
      // An arm is out while its object fits in the clear space. Past that it
      // draws back faster than it has to, so the object leaves the edge behind.
      const room = fit(bearingOf(i) + spin - orbit.x);
      const out = room * room;
      item.arm.visible = out > 0.02;
      item.arm.scale.setScalar(Math.max(out, 0.02));
      // The object grows in focus; its panel only a little, so the spine is never buried.
      const grow = 0.8 + item.on * 0.35;
      item.holder.scale.setScalar(grow);
      item.board.scale.setScalar((0.8 + item.on * 0.16) / grow);
      // The rod stops at the back of the panel: the object stands free before the glass.
      const reach = REACH + PANEL.z * grow - ROD_FROM;
      item.rod.scale.z = reach;
      item.rod.position.z = ROD_FROM + reach / 2;
      // Out of focus the objects sit back; in focus one comes up to full chrome, no brighter.
      item.material.envMapIntensity = MathUtils.lerp(SHINE.dim, SHINE.rest, item.on);
      item.face.opacity = 0.4 + item.on * 0.6;
      // Each object swings from side to side, the one in focus faster. It never
      // turns right round: half of them are flat, and would show edge on.
      item.phase += dt * (0.5 + item.on * 0.7) * live;
      item.mesh.rotation.y = Math.sin(item.phase) * SWAY * live;
      item.mesh.rotation.x = Math.sin(time * 0.6 + i) * 0.08 * live;
    });

    nerveMaterial.uniforms.uHead.value = levelOf(focus);
    nerveMaterial.uniforms.uTime.value = time;
    turnStudio(scene, 0.3, 0.6 + time * 0.04 * live);
    backlight.mesh.position.y = ride * 0.5;
    const fog = scene.fog as Fog;
    fog.near = distance + 2.6;
    fog.far = distance + 20;
    haze.update(time, distance, height * renderer.getPixelRatio(), camera.fov, !live);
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
  const targets: Object3D[] = [...items.map((item) => item.holder), ...bones.map((bone) => bone.mesh)];
  const hit = (x: number, y: number) => {
    ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    // An object or its panel: either is the section.
    const found = raycaster.intersectObjects(targets, true)[0];
    if (!found) return -1;
    const item = items.findIndex((it) => {
      let o: Object3D | null = found.object;
      while (o && o !== it.holder) o = o.parent;
      return o === it.holder;
    });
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
    setClear: (left: number, right: number) => {
      clear.left = left;
      clear.right = right;
    },
    setAway: (i: number) => {
      items.forEach((item, k) => {
        item.mesh.visible = k !== i;
      });
    },
    setTrack: (reading: number | null) => {
      track = reading;
    },
    setAxis: (x: number | null) => {
      axisAt = x;
    },
    setPace: (value: number) => {
      pace = value;
    },
    hit,
    warm: () => warmUp(renderer, scene, camera),
    resize,
    dispose: () => {
      [vertebra, disc, nerveGeometry, rodGeometry, panel.glass, panel.rim, panel.face, ...items.map((item) => item.geometry)].forEach(
        (geometry) => geometry.dispose(),
      );
      items.forEach((item) => item.face.map?.dispose());
      [plain, cushion, glass, frameChrome, nerveMaterial, ...items.flatMap((item) => [item.material, item.face])].forEach(
        (material) => material.dispose(),
      );
      haze.dispose();
      backlight.dispose();
      farMarks.forEach((marks) => marks.dispose());
      environment.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
