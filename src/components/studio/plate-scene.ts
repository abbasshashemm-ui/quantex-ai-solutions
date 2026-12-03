import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  Float32BufferAttribute,
  Points,
  PointsMaterial,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  Group,
  HalfFloatType,
  LinearSRGBColorSpace,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Path,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  Shape,
  SphereGeometry,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { createGlow } from "@/components/story/glow";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createPlateEnvironment } from "@/components/studio/plate-environment";
import { buildRingSpecs, getUnitLoopPoints } from "@/components/hero/ring-math";
import { untoned } from "@/components/story/pyramid-scene";
import { PLATE } from "@/lib/site/plate";

/**
 * The studio's rating plate, in 3D: mirror chrome with the specs cut into
 * it, a rolled Y2K edge, the title in horizon-line chrome, domed screws that
 * flash star glints, and the logo's spiral raised in polished chrome. The
 * plate tilts to the pointer, sways, and turns with the scroll; the studio's
 * light sweeps across it.
 */

export type PlateFrame = {
  /** The locked line's corners on screen (CSS pixels): three for the coordinates, four for the box. */
  corners: [number, number][];
  bounds: [number, number][];
  center: [number, number];
};

export type PlateScene = {
  /**
   * Draw. `turn` is the scroll's say in the plate's angle (-1 to 1); `pointer`
   * is the pointer from the canvas centre (-1 to 1 each way); `lock` is the
   * line the overlay is on.
   */
  render: (time: number, turn: number, pointer: { x: number; y: number }, lock: number) => PlateFrame;
  resize: () => void;
  dispose: () => void;
};

/** How many lines the overlay can lock on to (the rows, then the signature). */
export const PLATE_LINES = PLATE.rows.length + 1;

type Options = { calm: boolean; bloom: boolean };

const W = 3.2;
const H = 2;
const DEPTH = 0.08;
/** A thick rolled edge and round corners: the plate looks pressed, not cut. */
const BEVEL = 0.05;
const RADIUS = 0.24;
const FACE = DEPTH / 2 + BEVEL;
/** The face texture, in pixels, and where things sit on it. */
const TW = 2048;
const TH = 1280;
const M = 120;
const COL2 = 1060;
const EMBLEM = { x: 270, y: 250, r: 0.2 };

/** A texture pixel to the plate's local frame, on its face. */
const toLocal = (px: number, py: number, lift = 0) =>
  new Vector3((px / TW - 0.5) * W, (0.5 - py / TH) * H, FACE + lift);

/** Where each line of the plate is on the texture: [x0, y0, x1, y1]. */
function lineRects(): [number, number, number, number][] {
  const rects: [number, number, number, number][] = [];
  PLATE.rows.forEach((row, i) => {
    if (i < 6) {
      const r = Math.floor(i / 2);
      const x = i % 2 === 0 ? M : COL2;
      rects.push([x - 16, 450 + r * 140, x + 880, 450 + r * 140 + 124]);
    } else if ("wide" in row && row.wide) {
      rects.push([M - 16, 870, TW - M + 16, 994]);
    } else {
      rects.push([M - 16, 1040, M + 760, 1170]);
    }
  });
  rects.push([COL2 - 16, 1030, TW - M - 40, 1180]);
  return rects;
}

function fontsOf() {
  const root = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => root.getPropertyValue(name).trim() || fallback;
  return { sans: v("--font-text", "system-ui"), serif: v("--font-serif", "Georgia"), mono: v("--font-plex-mono", "monospace") };
}

/**
 * Paints the face: `albedo` is the metal's colour (mirror chrome, the cuts
 * dark), `rough` its roughness (a mirror, the cuts matte). The roughness also
 * serves as the bump map, inverted, so the cuts sit below the surface.
 */
function paintFace(ctx: CanvasRenderingContext2D, mode: "albedo" | "rough") {
  const albedo = mode === "albedo";
  const f = fontsOf();
  ctx.clearRect(0, 0, TW, TH);
  ctx.fillStyle = albedo ? "#f4f4f2" : "#0e0e0e";
  ctx.fillRect(0, 0, TW, TH);
  // A mirror, with only the faintest polishing marks.
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Albedo only: in the roughness (the bump map) they would ripple the mirror.
  for (let i = 0; albedo && i < 500; i++) {
    const v = 228 + rnd() * 20;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.3 + rnd() * 0.3})`;
    ctx.fillRect(rnd() * TW - 200, rnd() * TH, 200 + rnd() * 700, 1);
  }
  const cut = albedo ? "#1f1f1f" : "#d8d8d8";
  const mute = albedo ? "#5c5c5a" : "#b0b0b0";
  ctx.fillStyle = cut;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  // The emblem's seat: a cut ring the raised spiral sits in.
  ctx.strokeStyle = cut;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(EMBLEM.x, EMBLEM.y, 150, 0, Math.PI * 2);
  ctx.stroke();

  // The title in Y2K chrome: bright top, a hard dark horizon below the
  // middle, bright base, with a cut outline. Smooth, so it mirrors.
  ctx.font = `600 132px ${f.sans}`;
  ctx.letterSpacing = "26px";
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.strokeStyle = cut;
  ctx.strokeText(PLATE.title, 480, 238);
  if (albedo) {
    const chrome = ctx.createLinearGradient(0, 238 - 100, 0, 238);
    chrome.addColorStop(0, "#ffffff");
    chrome.addColorStop(0.42, "#d8d8d4");
    chrome.addColorStop(0.5, "#2e2e2c");
    chrome.addColorStop(0.62, "#7d7d7a");
    chrome.addColorStop(1, "#f6f6f4");
    ctx.fillStyle = chrome;
  } else {
    ctx.fillStyle = "#0e0e0e";
  }
  ctx.fillText(PLATE.title, 480, 238);
  ctx.fillStyle = cut;
  ctx.font = `500 44px ${f.mono}`;
  ctx.letterSpacing = "10px";
  ctx.fillStyle = mute;
  ctx.fillText(PLATE.subtitle, 486, 322);

  ctx.fillStyle = cut;
  ctx.fillRect(M, 420, TW - 2 * M, 5);
  ctx.fillRect(M, 1012, TW - 2 * M, 5);

  const rects = lineRects();
  PLATE.rows.forEach((row, i) => {
    const [x0, y0] = rects[i];
    ctx.font = `500 32px ${f.mono}`;
    ctx.letterSpacing = "8px";
    ctx.fillStyle = mute;
    ctx.fillText(row.label, x0 + 16, y0 + 44);
    ctx.font = `500 56px ${f.mono}`;
    ctx.letterSpacing = "4px";
    ctx.fillStyle = cut;
    ctx.fillText(row.value, x0 + 16, y0 + 108);
  });

  // The signature.
  const [sx, sy] = rects[rects.length - 1];
  ctx.font = `500 32px ${f.mono}`;
  ctx.letterSpacing = "8px";
  ctx.fillStyle = mute;
  ctx.fillText(PLATE.signedLabel, sx + 16, sy + 54);
  ctx.font = `italic 400 112px ${f.serif}`;
  ctx.letterSpacing = "0px";
  ctx.fillStyle = cut;
  ctx.fillText(PLATE.signature, sx + 16, sy + 150);
  ctx.fillRect(sx + 16, sy + 166, 720, 4);
}

function faceTexture(mode: "albedo" | "rough") {
  const canvas = document.createElement("canvas");
  canvas.width = TW;
  canvas.height = TH;
  const texture = new CanvasTexture(canvas);
  if (mode === "albedo") texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  // ExtrudeGeometry's face UVs are the shape's own coordinates: map them to 0..1.
  texture.repeat.set(1 / W, 1 / H);
  texture.offset.set(0.5, 0.5);
  const paint = () => {
    paintFace(canvas.getContext("2d")!, mode);
    texture.needsUpdate = true;
  };
  paint();
  document.fonts?.ready.then(paint).catch(() => {});
  return texture;
}

function plateGeometry() {
  const x = W / 2 - RADIUS;
  const y = H / 2 - RADIUS;
  const shape = new Shape();
  shape.moveTo(-x, -H / 2);
  shape.lineTo(x, -H / 2);
  shape.absarc(x, -y, RADIUS, -Math.PI / 2, 0, false);
  shape.lineTo(W / 2, y);
  shape.absarc(x, y, RADIUS, 0, Math.PI / 2, false);
  shape.lineTo(-x, H / 2);
  shape.absarc(-x, y, RADIUS, Math.PI / 2, Math.PI, false);
  shape.lineTo(-W / 2, -y);
  shape.absarc(-x, -y, RADIUS, Math.PI, Math.PI * 1.5, false);
  const geometry = new ExtrudeGeometry(shape, {
    depth: DEPTH,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 12,
    curveSegments: 10,
  });
  geometry.translate(0, 0, -DEPTH / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/** The logo's spiral, raised: nested triangle bands, centred on the origin, facing +z. */
function emblemGeometry() {
  const loop = getUnitLoopPoints();
  const specs = buildRingSpecs();
  const band = 0.02;
  const parts: BufferGeometry[] = [];
  for (let k = 0; k < specs.length; k += 2) {
    const spec = specs[k];
    const r = EMBLEM.r * spec.scale;
    if (r < band * 2.2) break;
    const c = Math.cos(spec.rotation);
    const s = Math.sin(spec.rotation);
    const at = (px: number, py: number, scale: number) => new Vector2((px * c - py * s) * scale, (px * s + py * c) * scale);
    const shape = new Shape(loop.map(([px, py]) => at(px, py, r)));
    shape.holes.push(new Path(loop.map(([px, py]) => at(px, py, r - band))));
    const ring = new ExtrudeGeometry(shape, {
      depth: 0.02 + 0.012 * (k / specs.length),
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.004,
      bevelSegments: 2,
      curveSegments: 4,
    });
    ring.deleteAttribute("uv");
    parts.push(ring);
  }
  const geometry = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  geometry.computeVertexNormals();
  return geometry;
}

/** A four-point star with a soft core, drawn once. */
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
    [Math.PI / 4, 0.42],
    [-Math.PI / 4, 0.42],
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

const SCREWS: [number, number][] = [
  [-1, 1],
  [1, 1],
  [1, -1],
  [-1, -1],
].map(([sx, sy]) => [sx * (W / 2 - 0.13), sy * (H / 2 - 0.13)]);

function screwGeometry() {
  const parts = SCREWS.map(([x, y]) => {
    const head = new SphereGeometry(0.055, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    head.scale(1, 0.4, 1);
    head.rotateX(Math.PI / 2);
    head.translate(x, y, FACE);
    return head;
  });
  const geometry = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return geometry;
}

function slotGeometry() {
  const parts = SCREWS.map(([x, y], i) => {
    const slot = new BoxGeometry(0.08, 0.012, 0.01);
    slot.rotateZ(0.5 + i * 1.1);
    slot.translate(x, y, FACE + 0.055 * 0.4 - 0.002);
    return slot;
  });
  const geometry = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return geometry;
}

export function createPlateScene(canvas: HTMLCanvasElement, options: Options): PlateScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  const [r, g, b] = untoned("#161616");
  scene.background = new Color().setRGB(r, g, b, LinearSRGBColorSpace);
  const environment = createPlateEnvironment(renderer);
  scene.environment = environment.texture;
  const camera = new PerspectiveCamera(24, 1, 0.1, 60);

  const albedo = faceTexture("albedo");
  const rough = faceTexture("rough");
  const face = new MeshStandardMaterial({
    color: "#ffffff",
    metalness: 1,
    roughness: 1,
    map: albedo,
    roughnessMap: rough,
    bumpMap: rough,
    bumpScale: -1.4,
    envMapIntensity: 1.15,
  });
  const edge = new MeshStandardMaterial({ color: "#ffffff", metalness: 1, roughness: 0.04, envMapIntensity: 1.3 });
  const polished = new MeshStandardMaterial({ color: "#ffffff", metalness: 1, roughness: 0.06, envMapIntensity: 1.3 });
  const dark = new MeshStandardMaterial({ color: "#0b0b0b", metalness: 0.4, roughness: 0.55 });

  const plateGeo = plateGeometry();
  const emblemGeo = emblemGeometry();
  const screwGeo = screwGeometry();
  const slotGeo = slotGeometry();

  const plate = new Group();
  // ExtrudeGeometry's first group is the two flat faces, the second the edges.
  plate.add(new Mesh(plateGeo, [face, edge]), new Mesh(screwGeo, polished), new Mesh(slotGeo, dark));
  const emblem = new Mesh(emblemGeo, polished);
  emblem.position.copy(toLocal(EMBLEM.x, EMBLEM.y));
  plate.add(emblem);
  scene.add(plate);

  // Four-point star glints on the screws and the title, flashing one at a time.
  const star = starSprite();
  const glintSpots = [...SCREWS.map(([x, y]) => new Vector3(x, y, FACE + 0.03)), toLocal(1930, 150, 0.02)];
  const glintGeo = new BufferGeometry();
  glintGeo.setAttribute("position", new Float32BufferAttribute(glintSpots.flatMap((v) => [v.x, v.y, v.z]), 3));
  const glintColors = new Float32BufferAttribute(new Float32Array(glintSpots.length * 3), 3);
  glintGeo.setAttribute("color", glintColors);
  const glints = new Points(
    glintGeo,
    new PointsMaterial({ size: 0.55, map: star, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending }),
  );
  glints.frustumCulled = false;
  plate.add(glints);

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  if (options.bloom) composer.addPass(createGlow(0.3, 0.5, 1.3));
  composer.addPass(new OutputPass());

  let width = 1;
  let height = 1;
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width <= 700 ? 1.5 : 1.75));
    renderer.setSize(width, height, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
    camera.aspect = width / height;
    // Fit the plate, with room round it to tilt.
    const t = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max((H * 0.66) / t, (W * 0.62) / (t * camera.aspect));
    camera.position.set(0, 0, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  resize();

  const rects = lineRects();
  const point = new Vector3();
  const tilt = { x: 0, y: 0 };
  let lastTime = -1;
  const screen = (v: Vector3): [number, number] => {
    plate.localToWorld(v).project(camera);
    return [(v.x * 0.5 + 0.5) * width, (-v.y * 0.5 + 0.5) * height];
  };

  const render = (time: number, turn: number, pointer: { x: number; y: number }, lock: number): PlateFrame => {
    const dt = lastTime < 0 ? 1 : MathUtils.clamp(time - lastTime, 0, 0.05);
    lastTime = time;
    const live = options.calm ? 0 : 1;
    // Where the plate wants to face: a three-quarter turn that the scroll
    // brings round to face-on, plus the pointer, plus a slow sway.
    const goalY = -0.42 + turn * 0.5 + pointer.x * 0.28 * live + Math.sin(time * 0.4) * 0.05 * live;
    // Kept small: tipped further, the horizon leaves the face and the mirror
    // goes all sky (white) or all floor (black).
    const goalX = 0.1 - pointer.y * 0.07 * live + Math.sin(time * 0.31 + 1) * 0.03 * live;
    const k = options.calm ? 1 : 1 - Math.exp(-4 * dt);
    tilt.y += (goalY - tilt.y) * k;
    tilt.x += (goalX - tilt.x) * k;
    plate.rotation.set(tilt.x, tilt.y, Math.sin(time * 0.23) * 0.012 * live);
    plate.position.y = Math.sin(time * 0.7) * 0.03 * live;
    emblem.rotation.z = -time * 0.35 * live;
    glintSpots.forEach((_, n) => {
      // A short sharp flash, then dark: sin^10 is near zero most of the cycle.
      const v = options.calm ? 0.2 : Math.max(0, Math.sin(time * 0.9 + n * 1.9)) ** 10;
      glintColors.setXYZ(n, v, v, v);
    });
    glintColors.needsUpdate = true;

    // The light sweeps across the plate as it turns.
    // Face-on, the plate mirrors the horizon: a hard line across it. A flat
    // mirror shows only a thin slice of the world, so the reflection is
    // turned against the tilt (x 3) to keep the line on the face; otherwise
    // the plate goes all sky (white) or all floor (black) as it tips.
    scene.environmentRotation.set(0.17 + (tilt.x - 0.1) * 3 + Math.sin(time * 0.17) * 0.06 * live, 0.6 + tilt.y * 1.6 + time * 0.12 * live, 0, "XYZ");

    composer.render();

    plate.updateMatrixWorld();
    camera.updateMatrixWorld();
    const [x0, y0, x1, y1] = rects[MathUtils.clamp(lock, 0, rects.length - 1)];
    const bounds = [
      screen(point.copy(toLocal(x0, y0))),
      screen(point.copy(toLocal(x1, y0))),
      screen(point.copy(toLocal(x1, y1))),
      screen(point.copy(toLocal(x0, y1))),
    ];
    const center = screen(point.copy(toLocal((x0 + x1) / 2, (y0 + y1) / 2)));
    return { corners: [bounds[0], bounds[1], bounds[3]], bounds, center };
  };

  return {
    render,
    resize,
    dispose: () => {
      [plateGeo, emblemGeo, screwGeo, slotGeo, glintGeo].forEach((geometry) => geometry.dispose());
      (glints.material as PointsMaterial).dispose();
      star.dispose();
      [face, edge, polished, dark].forEach((material) => material.dispose());
      ([albedo, rough] as Texture[]).forEach((texture) => texture.dispose());
      environment.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
