import {
  ACESFilmicToneMapping,
  Color,
  FogExp2,
  Group,
  HalfFloatType,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  Scene,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { buildRingGeometry, buildRingSpecs } from "@/components/hero/chrome-geometry";
import { createLiquidEnvironment } from "./liquid-environment";
import { LIQUID_PULSE_EVENT } from "./liquid-events";

// Named imports only, so the bundler can leave out the parts of three.js the
// scene never uses.

/** Live inputs the page writes and the frame loop reads. */
export type LiquidInput = {
  /** Story position: 0 = first chapter, 1 = second, and so on. */
  chapter: number;
  /** Reduced motion: no waves, no ripples, no idle drift. */
  calm: boolean;
};

export type LiquidScene = {
  start: () => void;
  stop: () => void;
  dispose: () => void;
};

const RIPPLES = 12;
const RIPPLE_LIFETIME = 7;
const FOV = 30;
const CAMERA_HEIGHT = 1.35;
const CAMERA_DISTANCE = 8;
const LOOK_HEIGHT = 0.85;
/** Where the mark sits when it is fully out of the liquid. */
const REST_Y = 0.85;
const SUNK_Y = -2.1;
const INTRO_SECONDS = 3.2;

/** The mark's pose at each chapter of the story. */
type Pose = {
  x: number;
  y: number;
  turn: number;
  spread: number;
  wet: number;
};

const CHAPTERS: Pose[] = [
  // 1 · The illusion: facing you, it reads as one endless triangle.
  { x: 0, y: REST_Y, turn: 0, spread: 0, wet: 1 },
  // 2 · The trick: it turns, and comes apart into 17 separate triangles.
  { x: 1, y: REST_Y + 0.1, turn: 1.15, spread: 1, wet: 0 },
  // 3 · The fight: it goes back under while the cards surface.
  { x: 0, y: SUNK_Y, turn: 0.5, spread: 0.25, wet: 0.6 },
  // 4 · Your business: it rises again beside the question.
  { x: 1.05, y: REST_Y, turn: 0, spread: 0, wet: 1 },
];

function poseAt(chapter: number): Pose {
  const last = CHAPTERS.length - 1;
  const at = MathUtils.clamp(chapter, 0, last);
  const index = Math.min(Math.floor(at), last - 1);
  const amount = MathUtils.smootherstep(at - index, 0, 1);
  const from = CHAPTERS[index];
  const to = CHAPTERS[index + 1];
  return {
    x: MathUtils.lerp(from.x, to.x, amount),
    y: MathUtils.lerp(from.y, to.y, amount),
    turn: MathUtils.lerp(from.turn, to.turn, amount),
    spread: MathUtils.lerp(from.spread, to.spread, amount),
    wet: MathUtils.lerp(from.wet, to.wet, amount),
  };
}

/**
 * The height of the liquid at a point on its surface (plane coordinates).
 * Shared by both shaders: the vertex shader moves the surface, the fragment
 * shader rebuilds the normal per pixel, so ripples stay sharp up close.
 */
const HEIGHT_GLSL = /* glsl */ `
  uniform float uTime;
  uniform float uWaves;
  uniform vec4 uRipples[${RIPPLES}];

  float lqHeight(vec2 p) {
    float t = uTime;
    float h = 0.0;
    h += sin(p.x * 0.55 + t * 0.6) * 0.07;
    h += sin(p.y * 0.8 - t * 0.75 + p.x * 0.35) * 0.05;
    h += sin((p.x * 0.7 - p.y) * 1.6 + t * 1.15) * 0.011;
    h += sin((p.x + p.y * 0.4) * 3.3 - t * 1.7) * 0.003;
    h *= uWaves;
    for (int i = 0; i < ${RIPPLES}; i++) {
      vec4 r = uRipples[i];
      float age = t - r.z;
      if (r.w <= 0.0 || age < 0.0 || age > ${RIPPLE_LIFETIME.toFixed(1)}) continue;
      float dist = length(p - r.xy);
      float x = dist - age * 1.9;
      float envelope = exp(-x * x * 2.2) * exp(-age * 0.85) * r.w;
      h += sin(x * 7.0) * envelope * 0.16 / (1.0 + dist * 0.6);
    }
    return h;
  }
`;

function createMercuryMaterial(uniforms: Record<string, { value: unknown }>) {
  const material = new MeshPhysicalMaterial({
    color: new Color("#c9d2de"),
    metalness: 1,
    roughness: 0.07,
    iridescence: 0.6,
    iridescenceIOR: 1.45,
    iridescenceThicknessRange: [220, 520],
    envMapIntensity: 1,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\n${HEIGHT_GLSL}\nvarying vec2 vLqPos;`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
          vec3 transformed = vec3(position);
          transformed.z += lqHeight(position.xy);
          vLqPos = position.xy;
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
          ${HEIGHT_GLSL}
          varying vec2 vLqPos;
          uniform mat3 normalMatrix;
          uniform sampler2D uReflection;
          uniform vec2 uViewport;
          uniform float uReflectionOn;
        `,
      )
      .replace(
        "#include <normal_fragment_begin>",
        /* glsl */ `
          float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
          const float lqStep = 0.03;
          float lqH = lqHeight(vLqPos);
          vec2 lqSlope = vec2(
            lqHeight(vLqPos + vec2(lqStep, 0.0)) - lqH,
            lqHeight(vLqPos + vec2(0.0, lqStep)) - lqH
          ) / lqStep;
          vec3 normal = normalize(normalMatrix * normalize(vec3(-lqSlope, 1.0)));
          vec3 nonPerturbedNormal = normal;
        `,
      )
      .replace(
        "#include <lights_physical_fragment>",
        /* glsl */ `#include <lights_physical_fragment>
          // A film of colour that drifts across the swell, like oil on mercury.
          // The range is kept where thin film reads cyan to gold, never purple.
          material.iridescenceThickness = 430.0 + 140.0 * (0.5 + 0.5 * sin(
            vLqPos.x * 0.21 + vLqPos.y * 0.13 + lqH * 9.0 + uTime * 0.12));
        `,
      )
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `
          // The mark's mirror image, bent by the ripples under it.
          vec2 lqUv = gl_FragCoord.xy / uViewport + lqSlope * vec2(0.05, -0.08);
          vec4 lqMirror = texture2D(uReflection, lqUv) * uReflectionOn;
          outgoingLight = mix(outgoingLight, lqMirror.rgb * vec3(0.9, 0.94, 1.0), lqMirror.a * 0.9);
          #include <opaque_fragment>
        `,
      );
  };
  return material;
}

function createMarkMaterial(uniforms: Record<string, { value: unknown }>) {
  const material = new MeshPhysicalMaterial({
    color: new Color("#ffffff"),
    metalness: 1,
    roughness: 0.06,
    iridescence: 1,
    iridescenceIOR: 2.1,
    iridescenceThicknessRange: [160, 640],
    envMapIntensity: 1.35,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTime;\nuniform float uWet;\nvarying vec3 vMarkPos;",
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
          vec3 transformed = vec3(position);
          vMarkPos = position;
          // While the mark is "magic" it moves like liquid; once it has been
          // turned and shown for what it is, it holds still and exact.
          float lqWobble = sin(position.y * 9.0 + uTime * 3.2) * sin(position.x * 7.0 - uTime * 2.1);
          transformed += objectNormal * lqWobble * 0.012 * uWet;
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTime;\nvarying vec3 vMarkPos;",
      )
      .replace(
        "#include <lights_physical_fragment>",
        /* glsl */ `#include <lights_physical_fragment>
          // Bands of film thickness flowing over the metal: the Y2K rainbow.
          material.iridescenceThickness = 430.0 + 140.0 * (0.5 + 0.5 * sin(
            vMarkPos.x * 2.6 + vMarkPos.y * 3.4 + vMarkPos.z * 6.0 + uTime * 0.7));
        `,
      );
  };
  return material;
}

export function createLiquidScene(
  canvas: HTMLCanvasElement,
  input: { current: LiquidInput },
  onReady: () => void,
): LiquidScene {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const maxPixelRatio = coarse ? 1.25 : 1.5;

  const renderer = new WebGLRenderer({
    canvas,
    antialias: !coarse,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  scene.fog = new FogExp2("#030405", 0.03);
  const environment = createLiquidEnvironment(renderer);
  scene.environment = environment.texture;

  const camera = new PerspectiveCamera(FOV, 1, 0.1, 120);

  // Shared by both materials.
  const ripples = Array.from({ length: RIPPLES }, () => new Vector4(0, 0, -99, 0));
  // Half float keeps the reflection's highlights bright; fall back where the
  // device cannot draw into it.
  const halfFloat =
    renderer.extensions.has("EXT_color_buffer_half_float") ||
    renderer.extensions.has("EXT_color_buffer_float");
  const reflectionTarget = new WebGLRenderTarget(1, 1, {
    type: halfFloat ? HalfFloatType : UnsignedByteType,
  });
  const uniforms = {
    uTime: { value: 0 },
    uWaves: { value: 1 },
    uWet: { value: 1 },
    uRipples: { value: ripples },
    uReflection: { value: reflectionTarget.texture },
    uViewport: { value: new Vector2(1, 1) },
    uReflectionOn: { value: 1 },
  };

  // The liquid: a plane that reaches the horizon, finer on larger screens.
  const segments = coarse ? 140 : 220;
  const mercuryGeometry = new PlaneGeometry(90, 90, segments, segments);
  const mercuryMaterial = createMercuryMaterial(uniforms);
  const mercury = new Mesh(mercuryGeometry, mercuryMaterial);
  mercury.rotation.x = -Math.PI / 2;
  mercury.position.z = -30;
  mercury.updateMatrixWorld();
  scene.add(mercury);

  // The mark: the same 17 rings as the home page hero.
  const ringGeometries = buildRingSpecs().map(buildRingGeometry);
  const markMaterial = createMarkMaterial(uniforms);
  const mark = new Group();
  const rings = ringGeometries.map((geometry) => {
    const ring = new Mesh(geometry, markMaterial);
    ring.frustumCulled = false;
    mark.add(ring);
    return ring;
  });
  // Flipping this group draws the mark's mirror image for the reflection.
  const mirror = new Group();
  mirror.add(mark);
  scene.add(mirror);
  const mid = (rings.length - 1) / 2;

  // Only what is above the surface is reflected.
  const keepBelowSurface = [new Plane(new Vector3(0, -1, 0), 0)];

  let width = 1;
  let height = 1;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.aspect = aspect;
    // Pull back on narrow screens so the whole mark stays in frame.
    const halfTan = Math.tan(MathUtils.degToRad(FOV / 2));
    const distance = Math.max(CAMERA_DISTANCE, 1.25 / (halfTan * aspect));
    const lift = distance / CAMERA_DISTANCE;
    camera.position.set(0, CAMERA_HEIGHT * lift, distance);
    camera.lookAt(0, LOOK_HEIGHT * (0.6 + 0.4 * lift), 0);
    camera.updateProjectionMatrix();
    const bufferWidth = Math.round(width * pixelRatio);
    const bufferHeight = Math.round(height * pixelRatio);
    uniforms.uViewport.value.set(bufferWidth, bufferHeight);
    reflectionTarget.setSize(
      Math.max(1, Math.round(bufferWidth / 2)),
      Math.max(1, Math.round(bufferHeight / 2)),
    );
  };

  // Ripples: from the cursor, from taps, and wherever the mark breaks the surface.
  let rippleCursor = 0;
  let time = 0;
  const addRipple = (x: number, z: number, strength: number) => {
    // Plane coordinates: the plane is turned flat and moved back.
    ripples[rippleCursor].set(x, -(z - mercury.position.z), time, strength);
    rippleCursor = (rippleCursor + 1) % RIPPLES;
  };

  const raycaster = new Raycaster();
  const surface = new Plane(new Vector3(0, 1, 0), 0);
  const pointer = new Vector2();
  const hit = new Vector3();
  const lastHit = new Vector3(999, 0, 999);
  let lastRippleAt = 0;
  const surfacePoint = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    return raycaster.ray.intersectPlane(surface, hit);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (input.current.calm || event.pointerType !== "mouse") return;
    if (!surfacePoint(event)) return;
    if (time - lastRippleAt < 0.07 || hit.distanceTo(lastHit) < 0.35) return;
    lastHit.copy(hit);
    lastRippleAt = time;
    addRipple(hit.x, hit.z, 0.4);
  };
  const onPointerDown = (event: PointerEvent) => {
    // Clicks on the page's own controls are for the controls, not the sea.
    const target = event.target as Element | null;
    if (target?.closest("a, button, input, label, textarea, select")) return;
    if (input.current.calm || !surfacePoint(event)) return;
    addRipple(hit.x, hit.z, 1.1);
  };
  // An answer lands like a drop: a strong ring out from the mark.
  const onPulse = () => {
    if (input.current.calm) return;
    addRipple(mark.position.x, 0.35, 1.4);
  };
  window.addEventListener(LIQUID_PULSE_EVENT, onPulse);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });

  // The mark's state, eased toward the story's pose every frame.
  const current: Pose = { x: 0, y: SUNK_Y, turn: 0, spread: 0, wet: 1 };
  let previousBottom = SUNK_Y - 0.5;
  let previousTop = SUNK_Y + 1;

  let frame = 0;
  let last = 0;
  let disposed = false;
  let framesDrawn = 0;
  let slowFrames = 0;
  let sampledFrames = 0;

  const draw = (now: number) => {
    const dt = last === 0 ? 0 : Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;

    // Keep the promise about slow phones: if frames run long, draw fewer pixels.
    if (dt > 0) {
      sampledFrames += 1;
      if (dt > 1 / 40) slowFrames += 1;
      if (sampledFrames === 90) {
        if (slowFrames > 45 && pixelRatio > 0.75) {
          pixelRatio = Math.max(0.75, pixelRatio - 0.25);
          resize();
        }
        sampledFrames = 0;
        slowFrames = 0;
      }
    }

    const calm = input.current.calm;
    const ambient = calm ? 0 : 1;
    uniforms.uTime.value = time;
    uniforms.uWaves.value = MathUtils.damp(uniforms.uWaves.value, ambient, 2, dt);

    // On first load the mark rises out of the liquid.
    const intro = calm ? 1 : MathUtils.smootherstep(time / INTRO_SECONDS, 0, 1);
    const target = poseAt(input.current.chapter);
    const narrow = camera.aspect < 0.9;
    const lambda = calm ? 60 : 3.2;
    current.x = MathUtils.damp(current.x, narrow ? 0 : target.x, lambda, dt);
    current.y = MathUtils.damp(current.y, target.y, lambda, dt);
    current.turn = MathUtils.damp(current.turn, target.turn, lambda, dt);
    current.spread = MathUtils.damp(current.spread, target.spread * (narrow ? 0.7 : 1), lambda, dt);
    current.wet = MathUtils.damp(current.wet, target.wet * ambient, lambda, dt);

    const bob = Math.sin(time * 0.8) * 0.04 * ambient;
    const y = MathUtils.lerp(SUNK_Y, current.y, intro) + bob;
    mark.position.set(current.x, y, 0);
    mark.rotation.set(
      -0.08 * current.turn,
      current.turn,
      Math.sin(time * 0.4) * 0.04 * ambient,
    );
    for (let index = 0; index < rings.length; index += 1) {
      rings[index].position.z = -(index - mid) * 0.12 * current.spread;
    }
    uniforms.uWet.value = current.wet;

    // Where the triangle's base and apex break the surface, the liquid rings.
    const bottom = y - 0.5;
    const top = y + 1;
    if (!calm && Math.sign(bottom) !== Math.sign(previousBottom)) {
      addRipple(current.x, 0, MathUtils.clamp(Math.abs(bottom - previousBottom) * 40, 0.4, 1.2));
    }
    if (!calm && Math.sign(top) !== Math.sign(previousTop)) {
      addRipple(current.x, 0, 0.7);
    }
    previousBottom = bottom;
    previousTop = top;

    // Light streaks slide across the metal.
    scene.environmentRotation.y = time * 0.025 * ambient + current.turn * 0.6;

    // Pass 1: the mark's mirror image, into a texture the liquid samples.
    const markVisible = top > -0.05;
    uniforms.uReflectionOn.value = markVisible ? 1 : 0;
    if (markVisible) {
      mercury.visible = false;
      mirror.scale.y = -1;
      renderer.clippingPlanes = keepBelowSurface;
      renderer.setRenderTarget(reflectionTarget);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.clippingPlanes = [];
      mirror.scale.y = 1;
      mercury.visible = true;
    }

    // Pass 2: the world.
    mark.visible = markVisible;
    renderer.render(scene, camera);
    mark.visible = true;

    framesDrawn += 1;
    if (framesDrawn === 2) onReady();
  };

  const tick = (now: number) => {
    draw(now);
    frame = requestAnimationFrame(tick);
  };
  const start = () => {
    if (disposed || frame !== 0) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  resize();
  const observer = new ResizeObserver(() => {
    resize();
    draw(performance.now());
  });
  observer.observe(canvas);

  return {
    start,
    stop,
    dispose: () => {
      disposed = true;
      stop();
      observer.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener(LIQUID_PULSE_EVENT, onPulse);
      environment.dispose();
      reflectionTarget.dispose();
      mercuryGeometry.dispose();
      mercuryMaterial.dispose();
      ringGeometries.forEach((geometry) => geometry.dispose());
      markMaterial.dispose();
      renderer.dispose();
    },
  };
}
