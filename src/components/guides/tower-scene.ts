import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  Group,
  HalfFloatType,
  LinearSRGBColorSpace,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  SRGBColorSpace,
  Scene,
  Shape,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createStudioEnvironment } from "@/components/hero/chrome-environment";
import { getUnitLoopPoints } from "@/components/hero/ring-math";
import { untoned } from "@/components/story/pyramid-scene";

/** One tablet per guide: its number and its group's short name are engraved on it. */
export type TabletSpec = { number: string; group: string; groupIndex: number };

export type LockFrame = {
  /** The locked tablet's three top corners on screen, in CSS pixels. */
  corners: [number, number][];
  center: [number, number];
  readout: string;
};

export type TowerScene = {
  /** Draw with the camera at fractional tablet `focus`, locked on tablet `lock`. */
  render: (focus: number, time: number, lock: number) => LockFrame;
  /** The tablet under a point in CSS pixels on the canvas, or -1. */
  pick: (x: number, y: number) => number;
  resize: () => void;
  dispose: () => void;
};

type Options = { rtl: boolean; calm: boolean; depthOfField: boolean };

const FOV = 24;
const CHROME = new Color("#ffffff");
const BLACK_CHROME = new Color("#4a4a4a");
/** The tops: dark polished chrome, so the chrome engraving reads on them. */
const GLASS = new Color("#5a5a5a");
/** Slab thickness, gap between slabs, and extra gap between groups of guides. */
const DEPTH = 0.16;
const STEP = 0.5;
const GROUP_GAP = 0.45;
/** Each tablet turns a little further than the one above, like the logo's spiral. */
const TWIST = 0.42;
const BEVEL = 0.03;
const TOP = DEPTH / 2 + BEVEL;
const CORNER_ANGLES = [Math.PI / 2, -Math.PI / 6, (-5 * Math.PI) / 6];

function tabletGeometry() {
  const points = getUnitLoopPoints();
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  const geometry = new ExtrudeGeometry(shape, {
    depth: DEPTH,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 5,
    curveSegments: 4,
  });
  geometry.translate(0, 0, -DEPTH / 2);
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/** The engraving: dark cut letters with a thin lit lower edge, on a transparent ground. */
function engraving(spec: TabletSpec, rtl: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const root = getComputedStyle(document.documentElement);
  const sans = root.getPropertyValue("--font-outfit").trim() || "system-ui";
  const mono = root.getPropertyValue("--font-plex-mono").trim() || "monospace";
  const arabic = root.getPropertyValue("--font-arabic").trim() || "system-ui";
  const draw = () => {
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 1024, 512);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    // Cut letters: a dark lip above, chrome inside (bright top, dark horizon, bright base).
    const cut = (text: string, font: string, y: number, size: number, spacing: string) => {
      ctx.font = font;
      ctx.letterSpacing = spacing;
      ctx.fillStyle = "rgba(0,0,0,0.85)";
      ctx.fillText(text, 512, y - 4);
      const chrome = ctx.createLinearGradient(0, y - size * 0.75, 0, y);
      chrome.addColorStop(0, "#ffffff");
      chrome.addColorStop(0.45, "#cfcfcc");
      chrome.addColorStop(0.52, "#5a5a58");
      chrome.addColorStop(0.62, "#9a9a97");
      chrome.addColorStop(1, "#f4f4f2");
      ctx.fillStyle = chrome;
      ctx.fillText(text, 512, y);
    };
    cut(spec.number, `600 260px ${sans}`, 300, 260, "-6px");
    cut(
      `✦  ${rtl ? spec.group : spec.group.toUpperCase()}`,
      rtl ? `700 58px ${arabic}` : `500 46px ${mono}`,
      420,
      50,
      rtl ? "0px" : "6px",
    );
    texture.needsUpdate = true;
  };
  draw();
  // Webfonts may not be ready yet; draw again once they are.
  document.fonts?.ready.then(draw).catch(() => {});
  return texture;
}

export function createTowerScene(canvas: HTMLCanvasElement, specs: TabletSpec[], options: Options): TowerScene {
  const small = () => canvas.clientWidth <= 700;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;

  const scene = new Scene();
  const [r, g, b] = untoned("#161616");
  scene.background = new Color().setRGB(r, g, b, LinearSRGBColorSpace);
  const environment = createStudioEnvironment(renderer, { neutral: true });
  scene.environment = environment.texture;
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 120);

  const geometry = tabletGeometry();
  const plane = new PlaneGeometry(1.04, 0.52);
  plane.rotateX(-Math.PI / 2);

  let y = 0;
  const tablets = specs.map((spec, i) => {
    if (i > 0) y -= STEP + (spec.groupIndex !== specs[i - 1].groupIndex ? GROUP_GAP : 0);
    const material = new MeshStandardMaterial({ color: CHROME.clone(), metalness: 1, roughness: 0.09, envMapIntensity: 1.1 });
    const glass = new MeshStandardMaterial({ color: GLASS, metalness: 1, roughness: 0.14, envMapIntensity: 1 });
    const texture = engraving(spec, options.rtl);
    const ink = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
    const group = new Group();
    // ExtrudeGeometry's first group is the two flat faces, the second the edges.
    const body = new Mesh(geometry, [glass, material]);
    body.userData.index = i;
    const label = new Mesh(plane, ink);
    // The text sits in the wide lower part of the triangle, just above the top face.
    label.position.set(0, TOP + 0.002, 0.2);
    group.add(body, label);
    group.position.y = y;
    group.rotation.y = i * TWIST;
    scene.add(group);
    return { group, body, material, glass, ink, texture };
  });

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  const bokeh = options.depthOfField ? new BokehPass(scene, camera, { focus: 5, aperture: 0.002, maxblur: 0.008 }) : null;
  if (bokeh) composer.addPass(bokeh);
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
    // The tower sits beside the guide card on wide screens, above it on phones.
    if (small()) camera.setViewOffset(width, height, 0, height * 0.14, width, height);
    else camera.setViewOffset(width, height, width * (options.rtl ? 0.12 : -0.12), 0, width, height);
    camera.updateProjectionMatrix();
  };
  resize();

  const target = new Vector3();
  const point = new Vector3();
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const bodies = tablets.map((t) => t.body);
  const last = specs.length - 1;

  const render = (focus: number, time: number, lock: number): LockFrame => {
    const f = MathUtils.clamp(focus, 0, last);
    const k0 = Math.floor(f);
    const k1 = Math.min(last, k0 + 1);
    const t = f - k0;
    const sway = options.calm ? 0 : 1;
    target.set(0, MathUtils.lerp(tablets[k0].group.position.y, tablets[k1].group.position.y, t), 0);

    // A three-quarter view from above that turns with the spiral, so each
    // tablet is met at the same angle.
    const fit = Math.max(1, 0.95 / camera.aspect);
    const distance = 7.2 * fit;
    const el = MathUtils.degToRad(27 + Math.sin(time * 0.3) * 1.2 * sway);
    const az = f * TWIST - 0.38 + Math.sin(time * 0.21) * 0.04 * sway;
    camera.position
      .set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az))
      .multiplyScalar(distance)
      .add(target);
    camera.lookAt(target);

    // Lit the same way as the pyramid: the studio turned to meet the flat faces.
    scene.environmentRotation.set(
      Math.PI / 2 + Math.sin(time * 0.17) * 0.1 * sway,
      0.9 + az + time * 0.08 * sway,
      0,
      "XYZ",
    );

    tablets.forEach((tablet, i) => {
      const on = MathUtils.clamp(1 - Math.abs(i - f), 0, 1);
      const locked = i === lock ? 1 : 0;
      const dim = 1 - Math.max(on, locked * 0.7);
      tablet.material.color.copy(CHROME).lerp(BLACK_CHROME, dim);
      tablet.ink.opacity = 0.35 + 0.65 * (1 - dim);
    });

    if (bokeh) {
      const u = bokeh.uniforms as Record<string, { value: number }>;
      u.focus.value = camera.position.distanceTo(target);
      u.aperture.value = 0.0022 / fit;
      u.maxblur.value = 0.009;
    }
    composer.render();

    // Where the locked tablet's corners are on screen, for the tracking overlay.
    const locked = tablets[MathUtils.clamp(lock, 0, last)].group;
    locked.updateMatrixWorld();
    camera.updateMatrixWorld();
    const corners: [number, number][] = CORNER_ANGLES.map((a) => {
      point.set(Math.cos(a) * 0.96, TOP, -Math.sin(a) * 0.96);
      locked.localToWorld(point).project(camera);
      return [(point.x * 0.5 + 0.5) * width, (-point.y * 0.5 + 0.5) * height];
    });
    point.set(0, TOP, 0);
    locked.localToWorld(point).project(camera);
    const center: [number, number] = [(point.x * 0.5 + 0.5) * width, (-point.y * 0.5 + 0.5) * height];

    const readout = `GUIDE ${String(lock + 1).padStart(2, "0")} / ${String(specs.length).padStart(2, "0")}  ELEV ${MathUtils.radToDeg(el)
      .toFixed(1)
      .padStart(4, "0")}°  AZ ${MathUtils.radToDeg(az).toFixed(0).padStart(3, "0")}°  FOCUS ${camera.position
      .distanceTo(target)
      .toFixed(2)} M`;
    return { corners, center, readout };
  };

  const pick = (x: number, y: number) => {
    ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(bodies, false)[0];
    return hit ? (hit.object.userData.index as number) : -1;
  };

  return {
    render,
    pick,
    resize,
    dispose: () => {
      geometry.dispose();
      plane.dispose();
      tablets.forEach((t) => {
        t.material.dispose();
        t.glass.dispose();
        t.ink.dispose();
        t.texture.dispose();
      });
      environment.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
