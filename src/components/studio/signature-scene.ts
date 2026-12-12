import { warmUp } from "@/components/story/warm";
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  LinearSRGBColorSpace,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createStudioEnvironment } from "@/components/hero/chrome-environment";
import { SHINE, chromeMaterial, turnStudio } from "@/components/hero/chrome-material";
import { MotionBlurPass } from "@/components/story/motion-blur";
import { createGlow } from "@/components/story/glow";
import { untoned } from "@/components/story/pyramid-scene";
import { SIGNATURE } from "@/lib/site/signature";

/**
 * The founder's signature as a chrome wire. Each pen stroke is a polished
 * tube that draws itself on in writing order, a star glint riding the pen
 * tip; then it hangs, floats and turns towards the pointer, with a glint
 * running along the wire now and then. Underlined with a single flourish.
 */
export type SignatureScene = {
  /** Draw it from scratch (when it comes into view). */
  restart: () => void;
  render: (time: number, pointer: { x: number; y: number }) => void;
  /** Compiles the shaders before the first frame, without blocking the page where the driver allows. */
  warm: () => Promise<void>;
  resize: () => void;
  dispose: () => void;
};

/** Seconds to write the whole signature. */
const WRITE = 3.4;
/** Seconds between glints running along the finished wire. */
const RUN_EVERY = 5.5;
const RADIUS = 0.024;
const RADIAL = 10;

/** A four-point star with a soft core. */
function starSprite() {
  const size = 128;
  const c = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const core = ctx.createRadialGradient(c, c, 0, c, c, c * 0.24);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#ffffff";
  for (const [angle, length] of [
    [0, 1],
    [Math.PI / 2, 1],
    [Math.PI / 4, 0.4],
    [-Math.PI / 4, 0.4],
  ] as const) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-c * length, 0);
    ctx.quadraticCurveTo(0, -3, c * length, 0);
    ctx.quadraticCurveTo(0, 3, -c * length, 0);
    ctx.fill();
    ctx.restore();
  }
  return new CanvasTexture(canvas);
}

export function createSignatureScene(
  canvas: HTMLCanvasElement,
  options: { calm: boolean; bloom: boolean },
): SignatureScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  const [r, g, b] = untoned("#161616");
  scene.background = new Color().setRGB(r, g, b, LinearSRGBColorSpace);
  const environment = createStudioEnvironment(renderer, { neutral: true });
  scene.environment = environment.texture;
  const camera = new PerspectiveCamera(22, 1, 0.1, 60);

  const chrome = chromeMaterial(environment.texture, { shine: SHINE.lit });
  const wire = new Group();
  scene.add(wire);

  // The strokes, plus a flourish underneath. A little depth, so the wire
  // catches the light differently along its length as it turns.
  const xs = SIGNATURE.flat().map(([x]) => x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const flourish: [number, number][] = Array.from({ length: 24 }, (_, i) => {
    const t = i / 23;
    const x = MathUtils.lerp(minX + 0.6, maxX + 0.15, t);
    return [x, -0.62 + Math.sin(t * Math.PI) * -0.07 + t * 0.14];
  });
  const strokes = [...SIGNATURE, flourish];
  const depth = (x: number) => Math.sin(x * 0.9) * 0.12;

  // Each stroke ends in a rounded tip, like bent rod, not a sawn-off cut.
  const cap = new SphereGeometry(RADIUS, RADIAL, 8);
  let total = 0;
  const parts = strokes.map((points) => {
    const curve = new CatmullRomCurve3(
      points.map(([x, y]) => new Vector3(x, y, depth(x))),
      false,
      "centripetal",
    );
    const length = curve.getLength();
    const segments = Math.max(8, Math.round(length * 60));
    const geometry = new TubeGeometry(curve, segments, RADIUS, RADIAL, false);
    const mesh = new Mesh(geometry, chrome);
    const head = new Mesh(cap, chrome);
    head.position.copy(curve.getPointAt(0));
    const tail = new Mesh(cap, chrome);
    tail.position.copy(curve.getPointAt(1));
    wire.add(mesh, head, tail);
    const start = total;
    total += length;
    return { curve, geometry, mesh, head, tail, start, length, segments };
  });

  // The pen-tip glint and the glint that runs along the finished wire.
  const star = starSprite();
  const glintGeo = new BufferGeometry();
  glintGeo.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
  const glintColor = new Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3);
  glintGeo.setAttribute("color", glintColor);
  const glints = new Points(
    glintGeo,
    new PointsMaterial({ map: star, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending }),
  );
  glints.frustumCulled = false;
  wire.add(glints);

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  // Motion blur where the device can afford it (the same devices that get the glow), and only while things move.
  if (options.bloom && !options.calm) composer.addPass(new MotionBlurPass());
  if (options.bloom) composer.addPass(createGlow(0.5, 0.5));
  composer.addPass(new OutputPass());

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    // A budget of about 1.8 megapixels (the widest stage at 1.75), so a phone's
    // small stage is drawn at its screen's own density and the thin wire stays sharp.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3, Math.max(1, Math.sqrt(1.8e6 / (width * height)))));
    renderer.setSize(width, height, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
    camera.aspect = width / height;
    // Fit the signature's width (about 6.5 units) with a margin.
    const fov = MathUtils.degToRad(camera.fov / 2);
    const distance = Math.max(1.4 / Math.tan(fov), 3.8 / (Math.tan(fov) * camera.aspect));
    camera.position.set(0, 0, distance);
    camera.lookAt(0, -0.08, 0);
    camera.updateProjectionMatrix();
    // Points are sized against the distance, not the lens: a star a tenth of the stage's height.
    (glints.material as PointsMaterial).size = distance * 0.2;
  };
  resize();

  let startAt = Number.NaN;
  let lastTime = -1;
  const tilt = { x: 0, y: 0 };
  const point = new Vector3();

  /** The point `along` (0..total) the whole signature, in wire space. */
  const pointAt = (along: number) => {
    const part = parts.find((p) => along <= p.start + p.length) ?? parts[parts.length - 1];
    return part.curve.getPointAt(MathUtils.clamp((along - part.start) / part.length, 0, 1), point);
  };

  const setGlint = (n: number, at: Vector3 | null, v: number) => {
    const pos = glintGeo.getAttribute("position") as Float32BufferAttribute;
    if (at) pos.setXYZ(n, at.x, at.y, at.z + RADIUS);
    pos.needsUpdate = true;
    glintColor.setXYZ(n, v, v, v);
    glintColor.needsUpdate = true;
  };

  const render = (time: number, pointer: { x: number; y: number }) => {
    const dt = lastTime < 0 ? 0 : MathUtils.clamp(time - lastTime, 0, 0.05);
    lastTime = time;
    if (Number.isNaN(startAt)) startAt = time;
    const live = options.calm ? 0 : 1;

    // Writing: each stroke shows up to the pen's position along the whole.
    const written = options.calm ? total : MathUtils.clamp((time - startAt) / WRITE, 0, 1) * total;
    for (const part of parts) {
      const local = MathUtils.clamp((written - part.start) / part.length, 0, 1);
      const count = part.geometry.index!.count;
      const shown = Math.round(local * part.segments) * RADIAL * 6;
      part.geometry.setDrawRange(0, Math.min(count, shown));
      part.mesh.visible = shown > 0;
      part.head.visible = shown > 0;
      part.tail.visible = local >= 1;
    }
    const writing = written < total;
    setGlint(0, writing ? pointAt(written) : null, writing ? 1 : 0);

    // Done: a glint runs along the wire every few seconds.
    const since = time - startAt - WRITE;
    if (!writing && live && since > 0) {
      const run = (since % RUN_EVERY) / 1.6;
      setGlint(1, run < 1 ? pointAt(run * total) : null, run < 1 ? Math.sin(run * Math.PI) : 0);
    } else setGlint(1, null, 0);

    tilt.x += (pointer.y * 0.18 * live - tilt.x) * (1 - Math.exp(-4 * dt));
    tilt.y += (pointer.x * 0.35 * live - tilt.y) * (1 - Math.exp(-4 * dt));
    wire.rotation.set(tilt.x + Math.sin(time * 0.5) * 0.04 * live, tilt.y + Math.sin(time * 0.3) * 0.12 * live, 0);
    wire.position.y = Math.sin(time * 0.9) * 0.04 * live;
    // The wire faces the viewer, so its crest reflects the studio at the tilt's
    // own elevation: kept a few degrees over the horizon line, where the sky is
    // brightest, with the black under the line on the wire's lower flank.
    turnStudio(scene, 0.12 + Math.sin(time * 0.2) * 0.03 * live, 0.4 + tilt.y * 1.5 + time * 0.15 * live);

    composer.render();
  };

  return {
    restart: () => {
      startAt = lastTime < 0 ? Number.NaN : lastTime;
    },
    render,
    warm: () => warmUp(renderer, scene, camera),
    resize,
    dispose: () => {
      parts.forEach((p) => p.geometry.dispose());
      cap.dispose();
      chrome.dispose();
      glintGeo.dispose();
      (glints.material as PointsMaterial).dispose();
      star.dispose();
      environment.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
