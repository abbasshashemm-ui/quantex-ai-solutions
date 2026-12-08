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
  layerOf,
  layerRadius,
  layerY,
  lerp,
  meltAt,
  poseAt,
  ringY,
} from "./story-script";
import { createMeltRings, type MeltRing } from "./melt";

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

export type PyramidScene = {
  /** Draw the story at progress p. `time` drives the gentle idle sway. */
  render: (p: number, time: number) => SceneFrame;
  /** The pointer, -1 to 1 on each axis: the sculpture leans towards it. */
  setPointer: (x: number, y: number) => void;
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
  let melting: MeltRing[] | null = null;
  const prepareMelt = () => {
    if (melting) return;
    melting = createMeltRings(RING_SPECS, small(), environment.texture);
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
  composer.addPass(new RenderPass(scene, camera));
  // Motion blur where the device can afford it (the same devices that get the glow).
  if (options.depthOfField) composer.addPass(new MotionBlurPass());
  // A soft glow on the brightest highlights only. It replaces depth of field,
  // whose blur smeared halos round the chrome and doubled the thin tubes.
  // Skipped on low-power devices (the depthOfField flag).
  if (options.depthOfField) composer.addPass(createGlow(0.32, 0.55));
  composer.addPass(new OutputPass());

  let width = 1;
  let height = 1;
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 1.75));
    renderer.setSize(width, height, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
    camera.aspect = width / height;
    // Put the sculpture where the copy is not: beside it on wide screens, above it on phones.
    if (options.framing === "centred") camera.clearViewOffset();
    // On phones, between the header and the copy (the copy takes the lower half).
    else if (small()) camera.setViewOffset(width, height, 0, height * 0.16, width, height);
    else camera.setViewOffset(width, height, width * (options.rtl ? 0.16 : -0.16), 0, width, height);
    camera.updateProjectionMatrix();
  };
  resize();

  const target = new Vector3();
  const point = new Vector3();
  const right = new Vector3();
  const pointer = { x: 0, y: 0 };
  const toScreen = (v: Vector3): [number, number] => {
    v.project(camera);
    return [(v.x * 0.5 + 0.5) * width, (-v.y * 0.5 + 0.5) * height];
  };

  const render = (p: number, time: number): SceneFrame => {
    const pose = poseAt(p);
    const { open, split, mix, focus } = pose;
    const melt = meltAt(p);
    if (p > 0.8) prepareMelt();

    // Alive: each ring turns and floats a hair, out of step with its
    // neighbours, so the spiral breathes.
    const life = (options.calm ? 0 : 1) * (1 - melt);
    rings.forEach((mesh, i) => {
      mesh.position.y = ringY(i, open, split) + Math.sin(time * 0.9 + i * 0.5) * 0.012 * open * life;
      mesh.rotation.z = Math.sin(time * 0.55 + i * 0.37) * 0.02 * life;
      const m = melting?.[i];
      if (m && melt > 0) {
        // The top has run furthest, down over the layers below.
        const delay = 0.42 * (1 - ringY(i, 1, 0) / topRingY);
        m.uniforms.uMelt.value = clamp((melt - delay) / (1 - 0.42), 0, 1);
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
    pyramid.rotation.y = options.calm ? 0 : Math.sin(time * 0.35) * 0.05;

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
    // tops do from above, instead of one flat sheet of white.
    melting?.forEach((m) =>
      m.material.envMapRotation.set(
        Math.PI * 0.2 + Math.sin(time * 0.17) * 0.1 * ambient,
        scene.environmentRotation.y,
        0,
        "XYZ",
      ),
    );

    const k0 = Math.floor(focus);
    const k1 = Math.min(LAYER_COUNT - 1, k0 + 1);
    const f = focus - k0;
    const focusY = lerp(layerY(k0, open, split), layerY(k1, open, split), f);
    target.set(0, lerp(pose.targetY, focusY, mix), 0);

    // Each layer is framed to its size; tall phone screens need the camera further back.
    const layerDistance = 2.2 + 2.9 * lerp(layerRadius(k0), layerRadius(k1), f);
    const fit = Math.max(1, 0.92 / camera.aspect);
    // In its own frame (service pages) the camera comes a little closer.
    // Phones stand back a little, so the widest layers clear the screen's edges.
    const frame = options.framing === "centred" ? 0.82 : small() ? 1.14 : 1;
    const distance = lerp(pose.distance, layerDistance, mix) * fit * LENS * frame;
    // The sculpture leans a few degrees towards the pointer.
    const el = MathUtils.degToRad(Math.min(89.5, pose.elevation - pointer.y * 3 * life));
    const az = MathUtils.degToRad(pose.azimuth + pointer.x * 4 * life);
    camera.position
      .set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az))
      .multiplyScalar(distance)
      .add(target);
    camera.lookAt(target);

    // The layer being talked about is mirror chrome; the rest darken to black chrome.
    materials.forEach((material, k) => {
      const on = clamp(1 - Math.abs(k - focus), 0, 1);
      const dim = mix * (1 - on);
      material.color.copy(CHROME).lerp(BLACK_CHROME, dim);
      material.roughness = POLISH + dim * 0.03;
    });

    const focusDistance = camera.position.distanceTo(target);
    composer.render();

    // Where each layer's label goes on screen, and how sharp it is.
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    const side = options.rtl ? -1 : 1;
    const labels: LabelSlot[] = [];
    for (let k = 0; k < LAYER_COUNT; k++) {
      point
        .set(0, layerY(k, open, split), 0)
        .addScaledVector(right, side * (layerRadius(k) * 0.98 + 0.06))
        .project(camera);
      const x = (point.x * 0.5 + 0.5) * width;
      const y = (-point.y * 0.5 + 0.5) * height;
      const d = Math.abs(k - focus);
      const opacity =
        clamp((split - 0.4) / 0.4, 0, 1) * (mix > 0.5 ? clamp(1.6 - d * 0.35, 0.25, 1) : 1);
      labels.push({
        x: options.rtl ? Math.max(x, 240) : Math.min(x, width - 240),
        y,
        opacity,
        blur: 0,
        active: mix > 0.5 && d < 0.5,
      });
    }

    const sign = pose.azimuth >= 0 ? "+" : "−";
    const readout = `ELEV ${pose.elevation.toFixed(1).padStart(4, "0")}°  AZ ${sign}${Math.abs(pose.azimuth)
      .toFixed(0)
      .padStart(2, "0")}°  FOCUS ${focusDistance.toFixed(2)} M  ${
      melt > 0 ? `MELT ${String(Math.round(melt * 100)).padStart(3, "0")}%` : open < 0.02 ? "VIEW: TOP" : "VIEW: SIDE"
    }`;

    // The lock: the layer in focus, or the whole mark before the layers part.
    const lockId = mix > 0.5 ? Math.round(focus) : -1;
    const ring = lockId < 0 ? 0 : lockId * 3;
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

    return { labels, readout, lock: { id: lockId, corners, bounds, center } };
  };

  return {
    render,
    setPointer: (x: number, y: number) => {
      pointer.x = x;
      pointer.y = y;
    },
    resize,
    dispose: () => {
      geometries.forEach((geometry) => geometry.dispose());
      melting?.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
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
      composer.dispose();
      renderer.dispose();
    },
  };
}
