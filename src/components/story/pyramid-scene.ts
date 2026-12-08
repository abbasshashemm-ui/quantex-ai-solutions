import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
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
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import type { Pass } from "three/addons/postprocessing/Pass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { MotionBlurPass } from "@/components/story/motion-blur";
import { createGlow } from "@/components/story/glow";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createStudioEnvironment } from "@/components/hero/chrome-environment";
import { POLISH, chromeMaterial, turnStudio } from "@/components/hero/chrome-material";
import { buildRingGeometry } from "@/components/hero/chrome-geometry";
import {
  LAYER_COUNT,
  RING_SPECS,
  clamp,
  ease,
  layerOf,
  layerRadius,
  layerY,
  lerp,
  meltAt,
  poseAt,
  ringY,
} from "./story-script";
import { createMeltRing, type MeltRing } from "./melt";
import { steadyResolution } from "./gpu";

/** The page background. The scene solves for it through the tone mapper. */
const CHARCOAL = "#161616";
const CHROME = new Color("#ffffff");
/** Dark, but still a mirror: the reflections stay sharp, only dimmer. */
const BLACK_CHROME = new Color("#4a4a4a");
/** The hero's lens. A long lens keeps the mark from distorting. */
const FOV = 24;
/** Story distances were set for a 30° lens; this keeps the framing. */
const LENS = Math.tan((30 * Math.PI) / 360) / Math.tan((FOV * Math.PI) / 360);
/** Where the hero's light streaks sit at rest (see hero/choreography.ts). */
const REFLECTION_OFFSET = 0.9;
/** Height of the site header, which lies over the top of the full-screen stage. */
const HEADER = 76;
/** Height of the flat mark seen from above, as a share of the stage's height before any fitting. */
const MARK_HEIGHT = 0.567;
/** Clear space kept between a layer's label and the edge of the stage (the rail sits there). */
const LABEL_INSET = 56;
/** How far the lock's brackets stand off what they enclose (the overlay's own padding). */
const LOCK_PAD = 14;
/** How far the drips' own turn of the studio leans it over. */
const MELT_STUDIO = Math.PI * 0.2;

export type LabelSlot = { x: number; y: number; opacity: number; blur: number; active: boolean };

/** What the tracking overlay locks on to, in CSS pixels on the canvas. */
export type LockTarget = {
  /** Which layer (0-5), or -1 for the whole mark. */
  id: number;
  corners: [number, number][];
  /** Every point the brackets must enclose (the corners, and the apex when risen). */
  bounds: [number, number][];
  center: [number, number];
};

export type SceneFrame = {
  labels: LabelSlot[];
  readout: string;
  lock: LockTarget;
};

/** One layer picked out of the parted stack, for a frame that shows all of it. */
export type Emphasis = {
  /** Which layer (0-5, base first); fractional while moving between two. */
  layer: number;
  /** Degrees added to the camera's turn round the stack. */
  turn: number;
};

export type PyramidScene = {
  /**
   * Draw the story at progress p. `time` drives the gentle idle sway. With
   * `emphasis`, one layer is lit and lifted while the rest go dark.
   */
  render: (p: number, time: number, emphasis?: Emphasis) => SceneFrame;
  /** The pointer, -1 to 1 on each axis: the sculpture leans towards it. */
  setPointer: (x: number, y: number) => void;
  /** Width of each layer's label in CSS pixels, so the labels can be kept on the stage. */
  setLabelWidths: (widths: number[]) => void;
  resize: () => void;
  dispose: () => void;
};

type Options = {
  /** Copy on the right (Arabic): the sculpture sits on the left. */
  rtl: boolean;
  /** Real depth of field. Off on low-power phones, which keep the rest. */
  depthOfField: boolean;
  calm: boolean;
  /**
   * "story": full screen, the sculpture moved aside for the copy.
   * "centred": the sculpture in the middle of its own frame (service pages).
   */
  framing?: "story" | "centred";
};

/**
 * Filmic tone mapping makes the chrome read as chrome, but it would also
 * darken the background. Find the linear colour that comes out of the tone
 * mapper as the page's charcoal, so the canvas and the page meet invisibly.
 */
export function untoned(css: string): [number, number, number] {
  const target = new Color(css);
  const aces = (c: number[]) => {
    const v = c.map((x) => x / 0.6);
    const i = [
      0.59719 * v[0] + 0.35458 * v[1] + 0.04823 * v[2],
      0.076 * v[0] + 0.90834 * v[1] + 0.01566 * v[2],
      0.0284 * v[0] + 0.13383 * v[1] + 0.83777 * v[2],
    ];
    const f = i.map(
      (x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081),
    );
    return [
      1.60475 * f[0] - 0.53108 * f[1] - 0.07367 * f[2],
      -0.10208 * f[0] + 1.10813 * f[1] - 0.00605 * f[2],
      -0.00327 * f[0] - 0.07276 * f[1] + 1.07602 * f[2],
    ];
  };
  const t = [target.r, target.g, target.b];
  let x = [...t];
  for (let n = 0; n < 60; n++) {
    const y = aces(x);
    x = x.map((v, j) => Math.max(0, v + (t[j] - y[j]) * 0.9));
  }
  return [x[0], x[1], x[2]];
}

function softDot() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

/** A four-point star with a soft core: the Y2K glint. */
function starSprite() {
  const size = 128;
  const c = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const core = ctx.createRadialGradient(c, c, 0, c, c, c * 0.22);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);
  // Two long thin rays and two short ones, so it reads as a star, not a cross.
  ctx.fillStyle = "#fff";
  const ray = (angle: number, length: number, waist: number) => {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, -length);
    ctx.quadraticCurveTo(waist * 0.15, 0, 0, length);
    ctx.quadraticCurveTo(-waist * 0.15, 0, 0, -length);
    ctx.fill();
    ctx.restore();
  };
  ray(0, c * 0.98, 16);
  ray(Math.PI / 2, c * 0.98, 16);
  ctx.globalAlpha = 0.5;
  ray(Math.PI / 4, c * 0.4, 12);
  ray(-Math.PI / 4, c * 0.4, 12);
  return new CanvasTexture(canvas);
}

/** The three corners of each layer's outer ring, in the ring's own plane. */
const STAR_CORNERS = Array.from({ length: LAYER_COUNT }, (_, k) => k * 3).flatMap((ring) =>
  [Math.PI / 2, -Math.PI / 6, (-5 * Math.PI) / 6].map((angle, corner) => {
    const spec = RING_SPECS[ring];
    const a = angle + spec.rotation;
    // The corners are rounded, so the tube's tip sits a little inside the vertex.
    const r = spec.scale * 0.955;
    return { ring, x: Math.cos(a) * r, z: -Math.sin(a) * r, phase: ring * 1.7 + corner * 2.3 };
  }),
);

function specks(count: number, seed: number) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const positions: number[] = [];
  for (let i = 0; i < count; i++) {
    const r = 2.2 + rnd() * 7;
    const a = rnd() * Math.PI * 2;
    positions.push(Math.cos(a) * r, (rnd() - 0.3) * 6, Math.sin(a) * r);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return geometry;
}

export function createPyramidScene(canvas: HTMLCanvasElement, options: Options): PyramidScene {
  const small = () => canvas.clientWidth <= 700;
  /** The sculpture above the copy, not beside it: phones, and any window taller than it is wide. */
  const stacked = () => small() || canvas.clientWidth / Math.max(1, canvas.clientHeight) < 1.05;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;

  const scene = new Scene();
  const [r, g, b] = untoned(CHARCOAL);
  scene.background = new Color().setRGB(r, g, b, LinearSRGBColorSpace);
  const environment = createStudioEnvironment(renderer);
  scene.environment = environment.texture;
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 120);

  const materials = Array.from({ length: LAYER_COUNT }, () => chromeMaterial(environment.texture));
  const geometries = RING_SPECS.map(buildRingGeometry);
  const pyramid = new Group();
  const rings = geometries.map((geometry, i) => {
    const mesh = new Mesh(geometry, materials[layerOf(i)]);
    // Lie flat: from straight above, the stack is the logo.
    mesh.rotation.x = -Math.PI / 2;
    mesh.frustumCulled = false;
    pyramid.add(mesh);
    return mesh;
  });
  scene.add(pyramid);

  // The melted chrome at the end of the story, built when the reader gets close to it.
  const FLOOR = -0.03;
  const topRingY = ringY(RING_SPECS.length - 1, 1, 0);
  const melting: (MeltRing | undefined)[] = RING_SPECS.map(() => undefined);
  const meltDetail = small();
  let meltBuilt = 0;
  let meltCompiled = false;
  /** Build the next ring of the melt; false once there is nothing left to build. */
  const buildMeltRing = () => {
    if (meltBuilt >= RING_SPECS.length) return false;
    melting[meltBuilt] = createMeltRing(RING_SPECS[meltBuilt], meltBuilt, meltDetail, environment.texture);
    meltBuilt++;
    return true;
  };
  const prepareMelt = () => {
    while (buildMeltRing());
  };

  const dot = softDot();
  const dust = new Points(
    specks(110, 11),
    new PointsMaterial({ size: 0.05, map: dot, transparent: true, depthWrite: false, opacity: 0.5, color: "#ebebeb" }),
  );
  const glints = new Points(
    specks(26, 29),
    new PointsMaterial({ size: 0.08, map: dot, transparent: true, depthWrite: false, opacity: 0.7, color: "#d9d9d6" }),
  );
  scene.add(dust, glints);

  // Star glints on the corners of each layer, flashing one at a time.
  const star = starSprite();
  const starPositions = new Float32Array(STAR_CORNERS.length * 3);
  const starColors = new Float32Array(STAR_CORNERS.length * 3);
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute("position", new Float32BufferAttribute(starPositions, 3));
  starGeometry.setAttribute("color", new Float32BufferAttribute(starColors, 3));
  const stars = new Points(
    starGeometry,
    new PointsMaterial({
      size: 0.9,
      map: star,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  stars.frustumCulled = false;
  pyramid.add(stars);

  // Post-processing renders off screen, where the canvas's own antialiasing
  // does not apply; a multisampled target keeps the tube edges clean.
  const composer = new EffectComposer(
    renderer,
    new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }),
  );
  const passes: Pass[] = [new RenderPass(scene, camera)];
  // Motion blur where the device can afford it (the same devices that get the glow).
  if (options.depthOfField) passes.push(new MotionBlurPass());
  // A soft glow on the brightest highlights only. It replaces depth of field,
  // whose blur smeared halos round the chrome and doubled the thin tubes.
  // Skipped on low-power devices (the depthOfField flag).
  if (options.depthOfField) passes.push(createGlow(0.32, 0.55));
  passes.push(new OutputPass());
  for (const pass of passes) composer.addPass(pass);

  let width = 1;
  let height = 1;
  /** Extra camera distance for the framing in use (see resize). */
  let frame = 1;
  // Fewer pixels when frames run slow: this only ever goes down.
  let quality = 1.75;
  const steady = steadyResolution();
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 1.75, quality));
    renderer.setSize(width, height, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
    camera.aspect = width / height;
    // Put the sculpture where the copy is not: beside it on wide screens, above it on phones.
    if (options.framing === "centred") {
      // In its own frame (the capability stack) the camera comes a little closer.
      camera.clearViewOffset();
      frame = 0.82;
    } else if (stacked()) {
      // Between the header and the copy, which takes the lower half. The camera
      // stands back a little, so the widest layers clear the screen's edges.
      frame = 1.14;
      // The flat mark's apex stands two thirds of its height above its centre:
      // on a wide stacked screen (a tablet) it is kept clear of the header.
      const mark = (MARK_HEIGHT * height) / (Math.max(1, 0.92 / camera.aspect) * frame);
      const lift = Math.min(height * 0.16, height / 2 - (HEADER + 28 + (mark * 2) / 3));
      camera.setViewOffset(width, height, 0, lift, width, height);
    } else {
      // Beside the copy, and below the header. A window that is only a little
      // wider than tall has less room beside the copy: the sculpture moves
      // less far over and the camera stands further back.
      const room = clamp((camera.aspect - 1.05) / 0.4, 0, 1);
      camera.setViewOffset(width, height, width * 0.16 * room * (options.rtl ? 1 : -1), -HEADER / 2, width, height);
      frame = lerp(1.12, 1, room) * (1 + HEADER / height);
    }
    camera.updateProjectionMatrix();
  };
  resize();

  const target = new Vector3();
  const point = new Vector3();
  const right = new Vector3();
  const pointer = { x: 0, y: 0 };
  let labelWidths: number[] = [];
  let lastFrame = 0;
  let slow = 0;
  const toScreen = (v: Vector3): [number, number] => {
    v.project(camera);
    return [(v.x * 0.5 + 0.5) * width, (-v.y * 0.5 + 0.5) * height];
  };

  /** How much of the emphasis falls on layer k: 1 on the chosen layer, 0 two layers away. */
  const chosen = (k: number, emphasis: Emphasis | undefined) =>
    emphasis ? clamp(1 - Math.abs(k - emphasis.layer), 0, 1) : 0;

  // The melt's shader, built ahead of the frame that first needs it. It is
  // compiled for the composer's target, which is where the scene is drawn.
  const compileMelt = () => {
    meltCompiled = true;
    const first = melting[0];
    if (!first) return;
    const probe = new Mesh(first.geometry, first.material);
    probe.frustumCulled = false;
    scene.add(probe);
    renderer.setRenderTarget(composer.writeBuffer);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    scene.remove(probe);
  };
  // The melt's rings are built one at a time while the page is idle, so the
  // reader never scrolls into the work.
  let cancelIdle: (() => void) | null = null;
  const idleBuild = () => {
    cancelIdle = null;
    if (buildMeltRing()) schedule();
  };
  const schedule = () => {
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(idleBuild, { timeout: 4000 });
      cancelIdle = () => window.cancelIdleCallback(id);
    } else {
      const id = globalThis.setTimeout(idleBuild, 200);
      cancelIdle = () => globalThis.clearTimeout(id);
    }
  };
  // Only the story reaches the melt: a frame that shows the stack alone never builds it.
  let scheduled = options.framing === "centred";

  const render = (p: number, time: number, emphasis?: Emphasis): SceneFrame => {
    if (!scheduled) {
      scheduled = true;
      schedule();
    }
    // Lower the resolution after a run of slow frames. A long gap is the loop
    // waking up, not a slow frame.
    const now = performance.now();
    const gap = now - lastFrame;
    lastFrame = now;
    if (gap < 250) {
      slow = gap > 24 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 30 && quality > 1 && !steady) {
        quality = Math.max(1, Math.min(quality, renderer.getPixelRatio()) - 0.375);
        slow = 0;
        resize();
      }
    }

    const pose = poseAt(p);
    const { open, split, mix, focus } = pose;
    const melt = meltAt(p);
    if (p > 0.8) prepareMelt();

    // Alive: each ring turns and floats a hair, out of step with its
    // neighbours, so the spiral breathes.
    const life = (options.calm ? 0 : 1) * (1 - melt);
    rings.forEach((mesh, i) => {
      mesh.position.y =
        ringY(i, open, split) +
        Math.sin(time * 0.9 + i * 0.5) * 0.012 * open * life +
        chosen(layerOf(i), emphasis) * 0.08;
      mesh.rotation.z = Math.sin(time * 0.55 + i * 0.37) * 0.02 * life;
      const m = melting[i];
      // The top has run furthest, down over the layers below.
      const delay = 0.42 * (1 - ringY(i, 1, 0) / topRingY);
      const own = clamp((melt - delay) / (1 - 0.42), 0, 1);
      // A ring changes to its melting form only once it starts to run.
      if (m && own > 0) {
        m.uniforms.uMelt.value = own;
        m.uniforms.uLift.value = mesh.position.y;
        m.uniforms.uFloor.value = FLOOR;
        m.material.color.copy(materials[layerOf(i)].color);
        mesh.geometry = m.geometry;
        mesh.material = m.material;
      } else {
        mesh.geometry = geometries[i];
        mesh.material = materials[layerOf(i)];
      }
    });
    // From straight above, a turn of the pyramid is a roll of the logo: the
    // mark stays close to upright until it has risen.
    const risen = 0.15 + 0.85 * open;
    pyramid.rotation.y = options.calm ? 0 : Math.sin(time * 0.35) * 0.05 * risen;

    const position = starGeometry.attributes.position;
    const color = starGeometry.attributes.color;
    STAR_CORNERS.forEach((c, n) => {
      position.setXYZ(n, c.x, ringY(c.ring, open, split) + 0.03, c.z);
      // A short sharp flash, then dark: sin^8 is near zero most of the cycle.
      const flash = options.calm ? 0.25 : Math.max(0, Math.sin(time * 0.8 + c.phase)) ** 8;
      const v = flash * (0.35 + 0.65 * (1 - mix * 0.6));
      color.setXYZ(n, v, v, v);
    });
    position.needsUpdate = true;
    color.needsUpdate = true;

    // The studio tips with the camera, a few degrees short of it: whatever the
    // angle of view, the crest of each tube looks at the bright sky just over
    // the studio's horizon line, with the black break beside it. From above
    // that lays the horizon across the flat rings; from the side the studio
    // stands upright. The streaks drift, as in the hero.
    const ambient = options.calm ? 0 : 1;
    turnStudio(
      scene,
      0.12 - MathUtils.degToRad(pose.elevation) + Math.sin(time * 0.17) * 0.07 * ambient,
      REFLECTION_OFFSET + time * 0.1 * ambient + p * 2.4,
    );
    // The drips are near vertical: they get their own turn of the studio, so
    // they catch the edge of its horizon (light against dark) as the flat
    // tops do from above, instead of one flat sheet of white. It eases over
    // from the scene's turn, so a ring does not change look as it starts to run.
    const lean = ease(clamp(melt / 0.35, 0, 1));
    for (const m of melting) {
      m?.material.envMapRotation.set(
        lerp(scene.environmentRotation.x, MELT_STUDIO + Math.sin(time * 0.17) * 0.1 * ambient, lean),
        scene.environmentRotation.y,
        0,
        "XYZ",
      );
    }

    target.set(0, pose.targetY, 0);

    // Tall screens need the camera further back to fit the width.
    const fit = Math.max(1, 0.92 / camera.aspect);
    const distance = pose.distance * fit * LENS * frame;
    // The sculpture leans a few degrees towards the pointer. While the mark
    // lies flat the camera moves over it instead, which tilts the mark without
    // rolling it.
    const flat = (1 - open) * life;
    const el = MathUtils.degToRad(Math.min(89.5, pose.elevation - pointer.y * 3 * life * open));
    const az = MathUtils.degToRad(pose.azimuth + pointer.x * 4 * life * risen + (emphasis?.turn ?? 0));
    camera.position
      .set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az))
      .multiplyScalar(distance);
    camera.position.x += pointer.x * 0.07 * distance * flat;
    camera.position.z += pointer.y * 0.07 * distance * flat;
    camera.position.add(target);
    // Looking straight down, "up" on screen is north: it must not come from
    // the few hundredths of a degree the camera is off the vertical.
    const upright = clamp((89.5 - pose.elevation) / 12, 0, 1);
    camera.up.set(0, upright, upright - 1).normalize();
    camera.lookAt(target);

    // The layer being talked about is mirror chrome; the rest darken to black chrome.
    materials.forEach((material, k) => {
      const on = clamp(1 - Math.abs(k - focus), 0, 1);
      const dim = emphasis ? 0.7 * (1 - chosen(k, emphasis)) : mix * (1 - on);
      material.color.copy(CHROME).lerp(BLACK_CHROME, dim);
      material.roughness = POLISH + dim * 0.03;
    });

    const focusDistance = camera.position.distanceTo(target);
    composer.render();
    if (!meltCompiled && meltBuilt === RING_SPECS.length) compileMelt();

    // The lock: the layer in focus, or the whole mark before the layers part.
    const lockId = mix > 0.5 ? Math.round(focus) : -1;
    const ring = lockId < 0 ? 0 : lockId * 3;
    camera.updateMatrixWorld();
    pyramid.updateMatrixWorld();
    const corners = STAR_CORNERS.filter((c) => c.ring === ring).map((c) =>
      toScreen(pyramid.localToWorld(point.set(c.x, ringY(c.ring, open, split), c.z))),
    );
    const bounds = [...corners];
    if (lockId >= 0) {
      // Every ring of the layer, not just its outer one.
      for (let r = ring + 1; r < Math.min(RING_SPECS.length, ring + 3); r++) {
        const spec = RING_SPECS[r];
        for (const a of [Math.PI / 2, -Math.PI / 6, (-5 * Math.PI) / 6]) {
          const angle = a + spec.rotation;
          bounds.push(
            toScreen(
              pyramid.localToWorld(
                point.set(Math.cos(angle) * spec.scale * 0.955, ringY(r, open, split), -Math.sin(angle) * spec.scale * 0.955),
              ),
            ),
          );
        }
      }
    }
    if (lockId < 0 && open > 0.02) {
      bounds.push(toScreen(pyramid.localToWorld(point.set(0, ringY(RING_SPECS.length - 1, open, split) + 0.1, 0))));
    }
    const center: [number, number] = [
      bounds.reduce((sum, b) => sum + b[0], 0) / bounds.length,
      bounds.reduce((sum, b) => sum + b[1], 0) / bounds.length,
    ];

    // Where each layer's label goes on screen. In the overview it stands off
    // the layer's outer tip. On the layer in focus it moves up to the outer
    // top corner of the lock's brackets, where a close layer leaves it room.
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    const side = options.rtl ? -1 : 1;
    const outer = side * Math.max(...bounds.map((b) => side * b[0]));
    const top = Math.min(...bounds.map((b) => b[1]));
    const labels: LabelSlot[] = [];
    for (let k = 0; k < LAYER_COUNT; k++) {
      point
        .set(0, layerY(k, open, split), 0)
        .addScaledVector(right, side * (layerRadius(k) * 0.98 + 0.06))
        .project(camera);
      const span = labelWidths[k] ?? 220;
      const d = Math.abs(k - focus);
      const tag = ease(clamp(mix * 2 - 1, 0, 1)) * clamp(1 - d * 2, 0, 1);
      // x is the label's inner end: it runs outwards from there.
      const free = lerp((point.x * 0.5 + 0.5) * width, outer + side * (LOCK_PAD - span), tag);
      const limit = options.rtl ? LABEL_INSET + span : width - LABEL_INSET - span;
      const x = options.rtl ? Math.max(free, limit) : Math.min(free, limit);
      const y = lerp((-point.y * 0.5 + 0.5) * height, top - LOCK_PAD - 16, tag);
      // A label pushed back over its own layer to stay on the stage is hidden instead.
      const fits = 1 - clamp((Math.abs(x - free) - 24) / 56, 0, 1);
      const opacity =
        clamp((split - 0.4) / 0.4, 0, 1) * (mix > 0.5 ? clamp(1.6 - d * 0.35, 0.25, 1) : 1) * lerp(fits, 1, tag);
      labels.push({ x, y, opacity, blur: 0, active: mix > 0.5 && d < 0.5 });
    }

    const sign = pose.azimuth >= 0 ? "+" : "−";
    const readout = `ELEV ${pose.elevation.toFixed(1).padStart(4, "0")}°  AZ ${sign}${Math.abs(pose.azimuth)
      .toFixed(0)
      .padStart(2, "0")}°  FOCUS ${focusDistance.toFixed(2)} M  ${
      melt > 0 ? `MELT ${String(Math.round(melt * 100)).padStart(3, "0")}%` : open < 0.02 ? "VIEW: TOP" : "VIEW: SIDE"
    }`;

    return { labels, readout, lock: { id: lockId, corners, bounds, center } };
  };

  return {
    render,
    setPointer: (x: number, y: number) => {
      pointer.x = x;
      pointer.y = y;
    },
    setLabelWidths: (widths: number[]) => {
      labelWidths = widths;
    },
    resize,
    dispose: () => {
      cancelIdle?.();
      geometries.forEach((geometry) => geometry.dispose());
      for (const m of melting) {
        m?.geometry.dispose();
        m?.material.dispose();
      }
      materials.forEach((material) => material.dispose());
      dust.geometry.dispose();
      glints.geometry.dispose();
      (dust.material as PointsMaterial).dispose();
      (glints.material as PointsMaterial).dispose();
      dot.dispose();
      starGeometry.dispose();
      (stars.material as PointsMaterial).dispose();
      star.dispose();
      environment.dispose();
      // The composer frees only its own two targets: each pass holds more.
      for (const pass of passes) pass.dispose();
      composer.dispose();
      // The context is left alone: the same canvas can be given a new scene.
      renderer.dispose();
    },
  };
}
