import { warmUp } from "@/components/story/warm";
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Fog,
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
import { createFarMarks, createFloor, createHaze, createReflection } from "@/components/hero/depth";
import {
  HEADER,
  LAYER_COUNT,
  RING_SPECS,
  type Room,
  clamp,
  ease,
  fitWidth,
  layerOf,
  layerRadius,
  layerY,
  lerp,
  placeIn,
  poseAt,
  ringY,
} from "./story-script";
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
/** Clear space kept between a layer's label and the edge of the stage (the rail sits there). */
const LABEL_INSET = 56;
/** How far the lock's brackets stand off what they enclose (the overlay's own padding). */
const LOCK_PAD = 14;
/** The floor, just under the outer ring's tube. */
const FLOOR_Y = -0.032;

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
  /** A turn the visitor gives it by hand, in degrees: round the stack (yaw) and over it (pitch). */
  setSpin: (yaw: number, pitch: number) => void;
  /** Width of each layer's label in CSS pixels, so the labels can be kept on the stage. */
  setLabelWidths: (widths: number[]) => void;
  /**
   * The part of the stage the copy leaves free, and whether the sculpture
   * stands above the copy (`stacked`) or beside it. The story framing only.
   */
  setRoom: (room: Room, stacked: boolean) => void;
  /** Compiles the shaders before the first frame, without blocking the page where the driver allows. */
  warm: () => Promise<void>;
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

export function createPyramidScene(canvas: HTMLCanvasElement, options: Options): PyramidScene {
  const small = () => canvas.clientWidth <= 700;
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

  // The floor the mark stands on: its shadow, its reflection, and the light on it.
  const background = scene.background as Color;
  const reflection = createReflection(rings, FLOOR_Y, { fade: 0.9, strength: 0.3 });
  scene.add(reflection.group);
  const floor = createFloor({
    y: FLOOR_Y,
    radius: 16,
    shadow: { kind: "triangle", radius: RING_SPECS[0].scale * 0.955, rotation: RING_SPECS[0].rotation },
    shade: 0.75,
    pool: 1.1,
    poolRadius: 2.6,
    background,
    reveal: 0.75,
  });
  scene.add(floor.mesh);
  // The spiral carried on outwards across the floor, and once more standing far behind.
  const floorMarks = createFarMarks([
    { step: 9, opacity: 0.2 },
    { step: 14, opacity: 0.14 },
    { step: 19, opacity: 0.09 },
  ]);
  floorMarks.group.rotation.x = -Math.PI / 2;
  floorMarks.group.position.y = FLOOR_Y + 0.002;
  scene.add(floorMarks.group);
  const backMark = createFarMarks([{ step: 15, opacity: 0.05 }], { fog: false });
  backMark.group.position.set(0, 3.2, -18);
  scene.add(backMark.group);
  // Dust at every distance: sharp where the camera is focused, soft discs nearer and further.
  const haze = createHaze({
    count: small() ? 170 : 320,
    centre: new Vector3(0, 0, 0),
    inner: 1.4,
    outer: 13,
    low: 0.05,
    high: 5.5,
    seed: 11,
    background,
  });
  scene.add(haze.points);
  // Far dust and the far reaches of the floor's lines sink into the charcoal.
  scene.fog = new Fog(background.clone(), 12, 30);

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
  /** Extra camera distance for the framing in use (see place). */
  let frame = 1;
  let room: Room | null = null;
  let stacked = false;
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
    place();
  };
  /** Aim the camera's picture for the framing in use. */
  const place = () => {
    if (options.framing === "centred") {
      // In its own frame (the capability stack) the camera comes a little closer.
      camera.clearViewOffset();
      frame = 0.82;
    } else {
      // Put the sculpture where the copy is not. Until the page says where
      // that is, it has the whole stage under the header.
      const free = room ?? { left: 0, top: HEADER, right: width, bottom: height };
      const at = placeIn(width, height, free, stacked, options.rtl);
      camera.setViewOffset(width, height, width / 2 - at.cx, height / 2 - at.cy, width, height);
      frame = at.frame;
    }
    camera.updateProjectionMatrix();
  };
  resize();

  const target = new Vector3();
  const point = new Vector3();
  const right = new Vector3();
  const pointer = { x: 0, y: 0 };
  const spin = { yaw: 0, pitch: 0 };
  let labelWidths: number[] = [];
  let lastFrame = 0;
  let slow = 0;
  const toScreen = (v: Vector3): [number, number] => {
    v.project(camera);
    return [(v.x * 0.5 + 0.5) * width, (-v.y * 0.5 + 0.5) * height];
  };

  /** How much of the emphasis falls on layer k: 1 on the chosen layer, 0 a layer away. */
  const chosen = (k: number, emphasis: Emphasis | undefined) =>
    emphasis ? clamp(1 - Math.abs(k - emphasis.layer), 0, 1) : 0;

  const render = (p: number, time: number, emphasis?: Emphasis): SceneFrame => {
    // Lower the resolution after a run of frames slower than 25 a second (a
    // display held to 30 is not slow). A gap of a second is the loop waking
    // up. Where there is one device pixel to a CSS pixel there is nothing to give.
    const now = performance.now();
    const gap = now - lastFrame;
    lastFrame = now;
    if (gap < 1000) {
      slow = gap > 40 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 30 && renderer.getPixelRatio() > 1 && !steady) {
        quality = Math.max(1, renderer.getPixelRatio() - 0.375);
        slow = 0;
        resize();
      }
    }

    const pose = poseAt(p);
    const { open, split, mix, focus } = pose;

    // Alive: each ring turns and floats a hair, out of step with its
    // neighbours, so the spiral breathes.
    const life = options.calm ? 0 : 1;
    rings.forEach((mesh, i) => {
      mesh.position.y =
        ringY(i, open, split) +
        Math.sin(time * 0.9 + i * 0.5) * 0.012 * open * life +
        chosen(layerOf(i), emphasis) * 0.08;
      mesh.rotation.z = Math.sin(time * 0.55 + i * 0.37) * 0.02 * life;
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

    target.set(0, pose.targetY, 0);

    const distance = pose.distance * fitWidth(camera.aspect) * LENS * frame;
    // The sculpture leans a few degrees towards the pointer. While the mark
    // lies flat the camera moves over it instead, which tilts the mark without
    // rolling it.
    const flat = (1 - open) * life;
    const el = MathUtils.degToRad(clamp(pose.elevation - pointer.y * 3 * life * open - spin.pitch, 2, 89.5));
    const az = MathUtils.degToRad(pose.azimuth + pointer.x * 4 * life * risen + (emphasis?.turn ?? 0) + spin.yaw);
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
    reflection.sync();
    // From straight above the floor is no floor yet: its lines come in as the camera comes down.
    floorMarks.setFade(clamp((80 - pose.elevation) / 40, 0, 1));
    const fog = scene.fog as Fog;
    fog.near = focusDistance + 2;
    fog.far = focusDistance + 18;
    haze.update(time, focusDistance, height * renderer.getPixelRatio(), camera.fov, !!options.calm);
    composer.render();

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

    // The turn given by hand shows in the readout, folded into -180..180.
    const bearing = ((((pose.azimuth + (emphasis?.turn ?? 0) + spin.yaw + 180) % 360) + 360) % 360) - 180;
    const sign = bearing >= 0 ? "+" : "−";
    const readout = `ELEV ${pose.elevation.toFixed(1).padStart(4, "0")}°  AZ ${sign}${Math.abs(bearing)
      .toFixed(0)
      .padStart(2, "0")}°  FOCUS ${focusDistance.toFixed(2)} M  ${
      open < 0.02 ? "VIEW: TOP" : "VIEW: SIDE"
    }`;

    return { labels, readout, lock: { id: lockId, corners, bounds, center } };
  };

  return {
    render,
    setPointer: (x: number, y: number) => {
      pointer.x = x;
      pointer.y = y;
    },
    setSpin: (yaw: number, pitch: number) => {
      spin.yaw = yaw;
      spin.pitch = pitch;
    },
    setLabelWidths: (widths: number[]) => {
      labelWidths = widths;
    },
    setRoom: (free: Room, above: boolean) => {
      room = free;
      stacked = above;
      place();
    },
    warm: () => warmUp(renderer, scene, camera),
    resize,
    dispose: () => {
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      reflection.dispose();
      floor.dispose();
      floorMarks.dispose();
      backMark.dispose();
      haze.dispose();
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
