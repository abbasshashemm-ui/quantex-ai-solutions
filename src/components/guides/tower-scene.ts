import { warmUp } from "@/components/story/warm";
import {
  ACESFilmicToneMapping,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  HalfFloatType,
  LinearSRGBColorSpace,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  SRGBColorSpace,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { MotionBlurPass } from "@/components/story/motion-blur";
import { createGlow } from "@/components/story/glow";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createStudioEnvironment } from "@/components/hero/chrome-environment";
import { POLISH, chromeMaterial, inkMaterial, turnStudio } from "@/components/hero/chrome-material";
import { buildRingSpecs, getUnitLoopPoints } from "@/components/hero/ring-math";
import { untoned } from "@/components/story/pyramid-scene";

/**
 * One cartridge per guide. Its label carries the guide's number, title, group
 * and reading time; `finish` is the metal of its group (0 polished chrome,
 * 1 brushed steel, 2 black chrome).
 */
export type TabletSpec = {
  number: string;
  title: string;
  readingTime: string;
  group: string;
  groupIndex: number;
  finish: number;
};

export type LockFrame = {
  /** The locked cartridge's three top corners on screen, in CSS pixels. */
  corners: [number, number][];
  /** For each corner, whether another cartridge is not in front of it. */
  seen: boolean[];
  center: [number, number];
  readout: string;
};

export type TowerScene = {
  /** Draw with the camera at fractional cartridge `focus`, locked on cartridge `lock`. */
  render: (focus: number, time: number, lock: number) => LockFrame;
  /** The cartridge under a point in CSS pixels on the canvas, or -1. */
  pick: (x: number, y: number) => number;
  /** Compiles the shaders before the first frame, without blocking the page where the driver allows. */
  warm: () => Promise<void>;
  resize: () => void;
  dispose: () => void;
};

type Options = { rtl: boolean; calm: boolean; depthOfField: boolean };

export const FOV = 24;
const BLACK_CHROME = new Color("#4a4a4a");
/** Edge and top metal for each finish. */
export const FINISHES = [
  { edge: "#ffffff", edgeRough: POLISH, top: "#6e6e6e", topRough: 0.16 }, // polished chrome, gunmetal top
  { edge: "#d0d0d0", edgeRough: 0.34, top: "#505050", topRough: 0.42 }, // brushed steel
  { edge: "#7a7a7a", edgeRough: 0.08, top: "#3a3a3a", topRough: 0.1 }, // black chrome
];
/** How brightly the paper label takes the studio's light: the room is dark, the label must read. */
export const PAPER_LIGHT = 2.4;
/** Slab thickness, gap between slabs, and extra gap between groups of guides. */
export const DEPTH = 0.09;
const STEP = 0.4;
const GROUP_GAP = 0.38;
/** Each cartridge turns a little further than the one above, like the logo's spiral. */
const TWIST = 0.42;
export const BEVEL = 0.02;
export const TOP = DEPTH / 2 + BEVEL;
export const CORNER_ANGLES = [Math.PI / 2, -Math.PI / 6, (-5 * Math.PI) / 6];
/** The window: a rounded triangle cut through the cartridge, in the triangle's own units. */
export const WINDOW_Y = 0.24;
const WINDOW_R = 0.34;
/** The label strip, centred low on the top face. */
export const LABEL = { y: -0.27, w: 1.04, h: 0.28 };
/** How far the locked cartridge slides out of the stack. */
export const EJECT = 0.42;

const loop = () => getUnitLoopPoints();
/** Triangle-space (x, y) on the top face to the cartridge's local 3D frame. */
export const onTop = (x: number, y: number, lift = 0) => new Vector3(x, TOP + lift, -y);

/** The body: the rounded triangle with its window cut through. */
export function bodyGeometry() {
  const shape = new Shape(loop().map(([x, y]) => new Vector2(x, y)));
  shape.holes.push(new Path(loop().map(([x, y]) => new Vector2(x * WINDOW_R, y * WINDOW_R + WINDOW_Y))));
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

/** The dark floor seen through the window. */
export function floorGeometry() {
  const geometry = new ShapeGeometry(new Shape(loop().map(([x, y]) => new Vector2(x * WINDOW_R, y * WINDOW_R + WINDOW_Y))));
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -TOP + 0.006, 0);
  return geometry;
}

/** The rotor in the window: the logo's spiral in miniature, on a hub. Spins about its centre. */
export function rotorGeometry() {
  const radius = WINDOW_R * 0.46;
  const band = 0.024;
  const specs = buildRingSpecs();
  const parts: BufferGeometry[] = [];
  for (const k of [0, 3, 6, 9, 12]) {
    const spec = specs[k];
    const r = radius * spec.scale;
    const turn = (x: number, y: number, s: number) => {
      const c = Math.cos(spec.rotation);
      const n = Math.sin(spec.rotation);
      return new Vector2((x * c - y * n) * s, (x * n + y * c) * s);
    };
    const shape = new Shape(loop().map(([x, y]) => turn(x, y, r)));
    shape.holes.push(new Path(loop().map(([x, y]) => turn(x, y, r - band))));
    const ring = new ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: false, curveSegments: 4 });
    ring.deleteAttribute("uv");
    parts.push(ring);
  }
  const hub = new CylinderGeometry(0.03, 0.03, 0.03, 24).toNonIndexed();
  hub.deleteAttribute("uv");
  hub.rotateX(Math.PI / 2);
  hub.translate(0, 0, 0.007);
  parts.push(hub);
  const geometry = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/** Chrome hardware: domed screws in the corners and a ridged grip along one edge. */
export function hardwareGeometry() {
  const parts: BufferGeometry[] = [];
  for (const a of CORNER_ANGLES) {
    const head = new SphereGeometry(0.042, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    head.scale(1, 0.38, 1);
    const p = onTop(Math.cos(a) * 0.74, Math.sin(a) * 0.74);
    head.translate(p.x, p.y, p.z);
    parts.push(head);
  }
  // Along the right-hand edge, from the apex down: short ridges square to it.
  const apex = new Vector2(0, 1);
  const along = new Vector2(0.866, -1.5).normalize();
  const inward = new Vector2(-1.5, -0.866).normalize();
  for (let t = 0.6; t <= 0.98; t += 0.045) {
    const ridge = new BoxGeometry(0.1, 0.012, 0.014);
    ridge.rotateY(Math.atan2(inward.y, inward.x));
    const c = apex.clone().addScaledVector(along, t).addScaledVector(inward, 0.1);
    const p = onTop(c.x, c.y, 0.006);
    ridge.translate(p.x, p.y, p.z);
    parts.push(ridge);
  }
  const geometry = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return geometry;
}

/** Dark details: the screw slots and the notch in the front edge. */
export function detailGeometry() {
  const parts: BufferGeometry[] = [];
  CORNER_ANGLES.forEach((a, i) => {
    const slot = new BoxGeometry(0.062, 0.008, 0.01);
    slot.rotateY(0.6 + i * 1.3);
    const p = onTop(Math.cos(a) * 0.74, Math.sin(a) * 0.74, 0.042 * 0.38 - 0.002);
    slot.translate(p.x, p.y, p.z);
    parts.push(slot);
  });
  const notch = new BoxGeometry(0.15, 0.05, 0.02);
  notch.translate(0.42, 0, 0.5 + BEVEL - 0.006);
  parts.push(notch);
  const geometry = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return geometry;
}

type Fonts = { sans: string; serif: string; mono: string; arabic: string };

function fonts(): Fonts {
  const root = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => root.getPropertyValue(name).trim() || fallback;
  return {
    sans: v("--font-text", "system-ui"),
    serif: v("--font-serif", "Georgia"),
    mono: v("--font-plex-mono", "monospace"),
    arabic: v("--font-arabic", "system-ui"),
  };
}

/** Wraps `text` to at most `lines` lines of `width` pixels, ending with an ellipsis if cut. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, lines: number) {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(next).width <= width || !line) {
      line = next;
      continue;
    }
    out.push(line);
    line = words[i];
    if (out.length === lines - 1) {
      let rest = words.slice(i).join(" ");
      while (ctx.measureText(`${rest}…`).width > width && rest.length > 1) rest = rest.slice(0, -1);
      out.push(rest.length < words.slice(i).join(" ").length ? `${rest.trimEnd()}…` : rest);
      return out;
    }
  }
  if (line) out.push(line);
  return out;
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const paint = () => {
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, width, height);
    draw(ctx);
    texture.needsUpdate = true;
  };
  paint();
  // Webfonts may not be ready yet; paint again once they are.
  document.fonts?.ready.then(paint).catch(() => {});
  return texture;
}

/** The paper label: number, title, group and reading time. */
export function labelTexture(spec: TabletSpec, rtl: boolean) {
  const W = 1024;
  const H = Math.round((W * LABEL.h) / LABEL.w);
  return canvasTexture(W, H, (ctx) => {
    const f = fonts();
    // Paper, with rounded corners (cut by the material's alpha test) and a little tooth.
    ctx.fillStyle = "#e8e7e2";
    ctx.beginPath();
    ctx.roundRect(4, 4, W - 8, H - 8, 22);
    ctx.fill();
    let seed = spec.number.charCodeAt(1) * 97 + 13;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.025 + rnd() * 0.04})`;
      ctx.fillRect(rnd() * W, rnd() * H, 1.5, 1.5);
    }
    const ink = "#161616";
    const x = (px: number) => (rtl ? W - px : px);
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = "left";
    if (rtl) ctx.textAlign = "right";

    // The number, large, then a rule.
    ctx.fillStyle = ink;
    ctx.font = `600 150px ${f.sans}`;
    ctx.letterSpacing = "-4px";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(spec.number, x(40), 172);
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(rtl ? W - 252 : 250, 40, 2, H - 80);

    // The title, in the serif (Cairo in Arabic).
    const left = 284;
    const width = W - left - 44;
    ctx.fillStyle = ink;
    ctx.letterSpacing = "0px";
    ctx.font = rtl ? `700 50px ${f.arabic}` : `400 60px ${f.serif}`;
    const lines = wrap(ctx, spec.title, width, 2);
    lines.forEach((line, i) => ctx.fillText(line, x(left), (lines.length === 1 ? 118 : 92) + i * 62));

    // Group and reading time, in the mono.
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.font = rtl ? `600 28px ${f.arabic}` : `500 24px ${f.mono}`;
    ctx.letterSpacing = rtl ? "0px" : "4px";
    const meta = rtl ? `${spec.group}  ·  ${spec.readingTime}` : `${spec.group}  ·  ${spec.readingTime}`.toUpperCase();
    ctx.fillText(meta, x(left), H - 40);
  });
}

/** The serial stamped into the metal between the window and the label. */
export function serialTexture(spec: TabletSpec, rtl: boolean) {
  return canvasTexture(1024, 128, (ctx) => {
    const f = fonts();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = `500 54px ${f.mono}`;
    ctx.letterSpacing = "14px";
    // The group's first letters, Latin only: the Arabic serial is the number alone.
    const code = rtl ? "" : spec.group.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
    const text = code ? `QX-${spec.number}  ✦  ${code}` : `QX-${spec.number}`;
    // Stamped: a dark lip above, chrome inside.
    ctx.fillStyle = "rgba(0,0,0,0.85)";
    ctx.fillText(text, 512, 86);
    const chrome = ctx.createLinearGradient(0, 40, 0, 90);
    chrome.addColorStop(0, "#ffffff");
    chrome.addColorStop(0.45, "#cfcfcc");
    chrome.addColorStop(0.52, "#5a5a58");
    chrome.addColorStop(1, "#f4f4f2");
    ctx.fillStyle = chrome;
    ctx.fillText(text, 512, 90);
  });
}

export function createTowerScene(canvas: HTMLCanvasElement, specs: TabletSpec[], options: Options): TowerScene {
  /** Stacked: the card under the tower, on phones and on any window no wider than it is tall. */
  const small = () => canvas.clientWidth <= 700 || canvas.clientWidth / Math.max(1, canvas.clientHeight) <= 1;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;

  const scene = new Scene();
  const [r, g, b] = untoned("#161616");
  scene.background = new Color().setRGB(r, g, b, LinearSRGBColorSpace);
  const environment = createStudioEnvironment(renderer, { neutral: true });
  scene.environment = environment.texture;
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 120);

  // Shared by every cartridge.
  const body = bodyGeometry();
  const floor = floorGeometry();
  const rotor = rotorGeometry();
  const hardware = hardwareGeometry();
  const details = detailGeometry();
  const labelPlane = new PlaneGeometry(LABEL.w, LABEL.h);
  labelPlane.rotateX(-Math.PI / 2);
  const serialPlane = new PlaneGeometry(0.72, 0.09);
  serialPlane.rotateX(-Math.PI / 2);
  const studio = environment.texture;
  const chrome = chromeMaterial(studio);
  const dark = inkMaterial(studio);
  // The window's floor: dark, but not so dark the rotor disappears against it.
  const well = inkMaterial(studio, { color: "#262626" });

  let y = 0;
  const tablets = specs.map((spec, i) => {
    if (i > 0) y -= STEP + (spec.groupIndex !== specs[i - 1].groupIndex ? GROUP_GAP : 0);
    const finish = FINISHES[spec.finish % FINISHES.length];
    const base = new Color(finish.edge);
    const edge = chromeMaterial(studio, { color: base.clone(), roughness: finish.edgeRough });
    const top = chromeMaterial(studio, { color: finish.top, roughness: finish.topRough });
    const labelMap = labelTexture(spec, options.rtl);
    const paper = new MeshStandardMaterial({
      map: labelMap,
      metalness: 0,
      roughness: 0.82,
      alphaTest: 0.5,
      envMap: studio,
      envMapIntensity: PAPER_LIGHT,
    });
    const serialMap = serialTexture(spec, options.rtl);
    const stamp = new MeshBasicMaterial({ map: serialMap, transparent: true, depthWrite: false, toneMapped: false });

    const group = new Group();
    const slab = new Group();
    // ExtrudeGeometry's first group is the two flat faces, the second the edges (window walls included).
    const shell = new Mesh(body, [top, edge]);
    shell.userData.index = i;
    const spinner = new Mesh(rotor, chrome);
    spinner.position.set(0, -TOP + 0.03, -WINDOW_Y);
    const label = new Mesh(labelPlane, paper);
    label.position.copy(onTop(0, LABEL.y, 0.002));
    const serial = new Mesh(serialPlane, stamp);
    serial.position.copy(onTop(0, -0.035, 0.002));
    slab.add(shell, new Mesh(floor, well), spinner, new Mesh(hardware, chrome), new Mesh(details, dark), label, serial);
    group.add(slab);
    group.position.y = y;
    group.rotation.y = i * TWIST;
    scene.add(group);
    return { group, slab, shell, spinner, edge, top, base, paper, stamp, labelMap, serialMap, eject: 0, spin: 0, angle: i * 1.7 };
  });

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  // Motion blur where the device can afford it (the same devices that get the
  // glow), and only while things move: it blends each frame with the one before.
  if (options.depthOfField && !options.calm) composer.addPass(new MotionBlurPass());
  // A soft glow on the brightest highlights (low-power devices skip it).
  if (options.depthOfField) composer.addPass(createGlow(0.3, 0.55));
  composer.addPass(new OutputPass());

  // With motion reduced the picture only changes when the scroll, the lock,
  // the size or a label does: the last frame is kept until then.
  let dirty = true;
  let lastF = -1;
  let lastOut: LockFrame | null = null;
  // The label textures are painted again when the webfonts arrive.
  document.fonts?.ready
    .then(() => {
      dirty = true;
    })
    .catch(() => {});

  let width = 1;
  let height = 1;
  const resize = () => {
    dirty = true;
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
  const shells = tablets.map((t) => t.shell);
  const last = specs.length - 1;
  let lastTime = -1;
  let lastLock = -1;

  const render = (focus: number, time: number, lock: number): LockFrame => {
    const dt = lastTime < 0 ? 0 : MathUtils.clamp(time - lastTime, 0, 0.05);
    lastTime = time;
    const f = MathUtils.clamp(focus, 0, last);
    if (options.calm && !dirty && lastOut && f === lastF && lock === lastLock) return lastOut;
    const k0 = Math.floor(f);
    const k1 = Math.min(last, k0 + 1);
    const t = f - k0;
    const sway = options.calm ? 0 : 1;
    target.set(0, MathUtils.lerp(tablets[k0].group.position.y, tablets[k1].group.position.y, t), 0);

    // A three-quarter view from above that turns with the spiral, so each
    // cartridge is met at the same angle.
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
    const studioTurn: [number, number] = [Math.PI / 2 + Math.sin(time * 0.17) * 0.1 * sway, 0.9 + az + time * 0.08 * sway];

    // The locked cartridge slides out towards the camera, and its rotor
    // spins up, then settles to a slow turn; the others wind down.
    const outX = Math.sin(az);
    const outZ = Math.cos(az);
    const ease = options.calm ? 1 : 1 - Math.exp(-7 * dt);
    tablets.forEach((tablet, i) => {
      const locked = i === lock;
      if (locked && lock !== lastLock && !options.calm) tablet.spin = 7;
      tablet.eject += ((locked ? 1 : 0) - tablet.eject) * ease;
      // The slab moves in world terms, so undo the group's own turn.
      const c = Math.cos(-tablet.group.rotation.y);
      const s = Math.sin(-tablet.group.rotation.y);
      const ox = outX * EJECT * tablet.eject;
      const oz = outZ * EJECT * tablet.eject;
      tablet.slab.position.set(ox * c + oz * s, 0, -ox * s + oz * c);
      tablet.spin += ((locked && !options.calm ? 0.9 : 0) - tablet.spin) * (1 - Math.exp(-1.4 * dt));
      tablet.angle += tablet.spin * dt;
      tablet.spinner.rotation.y = tablet.angle;

      const on = MathUtils.clamp(1 - Math.abs(i - f), 0, 1);
      const dim = 1 - Math.max(on, locked ? 0.7 : 0);
      tablet.edge.color.copy(tablet.base).lerp(BLACK_CHROME, dim);
      tablet.paper.color.setScalar(0.86 - 0.45 * dim);
      tablet.stamp.opacity = 0.35 + 0.65 * (1 - dim);
    });
    lastLock = lock;

    turnStudio(scene, ...studioTurn);
    composer.render();

    // Where the locked cartridge's corners are on screen, for the tracking overlay.
    const locked = tablets[MathUtils.clamp(lock, 0, last)].slab;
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
    // A corner behind the cartridge above is not marked: its figure would be printed on that label.
    const lockedShell = tablets[MathUtils.clamp(lock, 0, last)].shell;
    const seen = CORNER_ANGLES.map((a) => {
      point.set(Math.cos(a) * 0.96, TOP, -Math.sin(a) * 0.96);
      locked.localToWorld(point);
      const reach = point.distanceTo(camera.position);
      raycaster.set(camera.position, point.sub(camera.position).normalize());
      raycaster.far = reach - 0.05;
      const hit = raycaster.intersectObjects(shells, false)[0];
      return !hit || hit.object === lockedShell;
    });
    raycaster.far = Infinity;

    const readout = `GUIDE ${String(lock + 1).padStart(2, "0")} / ${String(specs.length).padStart(2, "0")}  ELEV ${MathUtils.radToDeg(el)
      .toFixed(1)
      .padStart(4, "0")}°  AZ ${MathUtils.radToDeg(az).toFixed(0).padStart(3, "0")}°  FOCUS ${camera.position
      .distanceTo(target)
      .toFixed(2)} M`;
    dirty = false;
    lastF = f;
    lastOut = { corners, seen, center, readout };
    return lastOut;
  };

  const pick = (x: number, y: number) => {
    ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(shells, false)[0];
    return hit ? (hit.object.userData.index as number) : -1;
  };

  return {
    render,
    pick,
    warm: () => warmUp(renderer, scene, camera),
    resize,
    dispose: () => {
      [body, floor, rotor, hardware, details, labelPlane, serialPlane].forEach((geometry) => geometry.dispose());
      chrome.dispose();
      dark.dispose();
      well.dispose();
      tablets.forEach((t) => {
        t.edge.dispose();
        t.top.dispose();
        t.paper.dispose();
        t.stamp.dispose();
        t.labelMap.dispose();
        t.serialMap.dispose();
      });
      environment.dispose();
      composer.passes.forEach((pass) => pass.dispose());
      composer.dispose();
      renderer.dispose();
    },
  };
}
