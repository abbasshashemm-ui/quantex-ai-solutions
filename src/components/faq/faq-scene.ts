import {
  ACESFilmicToneMapping,
  Color,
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
  Scene,
  Vector2,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createStudioEnvironment } from "@/components/hero/chrome-environment";
import { SHINE, chromeMaterial, inkMaterial, turnStudio } from "@/components/hero/chrome-material";
import { MotionBlurPass } from "@/components/story/motion-blur";
import { createGlow } from "@/components/story/glow";
import { untoned } from "@/components/story/pyramid-scene";
import {
  FINISHES,
  LABEL,
  PAPER_LIGHT,
  TOP,
  WINDOW_Y,
  bodyGeometry,
  detailGeometry,
  floorGeometry,
  hardwareGeometry,
  labelTexture,
  onTop,
  rotorGeometry,
  serialTexture,
  type TabletSpec,
} from "@/components/guides/tower-scene";

/**
 * The FAQ's cartridge: one of the guide cartridges, loaded with a question.
 * Opening a question ejects the cartridge in the slot (towards the viewer
 * and down, out of frame) and slides the question's own in from behind; its
 * rotor spins up, then settles. Between questions it floats, turns slowly
 * and leans towards the pointer.
 */
export type FaqScene = {
  /** Load cartridge `i` (no-op if it is already loaded). */
  load: (i: number) => void;
  render: (time: number, pointer: { x: number; y: number }) => void;
  /** True if the point (CSS pixels on the canvas) is on the loaded cartridge. */
  hit: (x: number, y: number) => boolean;
  /** Light and lift the cartridge while the pointer is on it. */
  setHover: (on: boolean) => void;
  resize: () => void;
  dispose: () => void;
};

const SWAP = 0.85;

export function createFaqScene(
  canvas: HTMLCanvasElement,
  specs: TabletSpec[],
  options: { rtl: boolean; calm: boolean; bloom: boolean },
): FaqScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  const [r, g, b] = untoned("#161616");
  scene.background = new Color().setRGB(r, g, b, LinearSRGBColorSpace);
  const environment = createStudioEnvironment(renderer, { neutral: true });
  scene.environment = environment.texture;
  const camera = new PerspectiveCamera(26, 1, 0.1, 60);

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
  const well = inkMaterial(studio, { color: "#262626" });
  const finish = FINISHES[0];
  const edge = chromeMaterial(studio, { color: finish.edge, roughness: finish.edgeRough });
  const top = chromeMaterial(studio, { color: finish.top, roughness: finish.topRough });

  const carts = specs.map((spec) => {
    const labelMap = labelTexture(spec, options.rtl);
    const serialMap = serialTexture(spec, options.rtl);
    const paper = new MeshStandardMaterial({
      map: labelMap,
      metalness: 0,
      roughness: 0.82,
      alphaTest: 0.5,
      envMap: studio,
      // Under this scene's turning studio the full paper light crosses the glow's threshold.
      envMapIntensity: PAPER_LIGHT * 0.75,
    });
    const stamp = new MeshBasicMaterial({ map: serialMap, transparent: true, depthWrite: false, toneMapped: false });
    const group = new Group();
    const shell = new Mesh(body, [top, edge]);
    const spinner = new Mesh(rotor, chrome);
    spinner.position.set(0, -TOP + 0.03, -WINDOW_Y);
    const label = new Mesh(labelPlane, paper);
    label.position.copy(onTop(0, LABEL.y, 0.002));
    const serial = new Mesh(serialPlane, stamp);
    serial.position.copy(onTop(0, -0.035, 0.002));
    group.add(shell, new Mesh(floor, well), spinner, new Mesh(hardware, chrome), new Mesh(details, dark), label, serial);
    group.visible = false;
    scene.add(group);
    return { group, shell, spinner, paper, stamp, labelMap, serialMap, spin: 0, angle: 0 };
  });

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }));
  // Motion blur where the device can afford it (the same devices that get the glow),
  // and only while things move: a still picture is drawn once, with no frame before it to blend.
  const passes = [
    new RenderPass(scene, camera),
    ...(options.bloom && !options.calm ? [new MotionBlurPass()] : []),
    ...(options.bloom ? [createGlow(0.3, 0.55)] : []),
    new OutputPass(),
  ];
  for (const pass of passes) composer.addPass(pass);

  let width = 1;
  let height = 1;
  // With motion reduced the picture only changes when something is done to it: draw then, not every frame.
  let stale = true;
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    stale = true;
  };
  resize();
  // The labels are drawn again when their fonts arrive.
  document.fonts?.ready.then(() => {
    stale = true;
  }).catch(() => {});

  let current = 0;
  let previous = -1;
  let swapAt = Number.NaN;
  let lastTime = -1;
  const tilt = { x: 0, y: 0 };
  // Lit and lifted under the pointer: 0 at rest, 1 pointed at.
  let hot = 0;
  let hotTarget = 0;

  const load = (i: number) => {
    const next = MathUtils.clamp(i, 0, carts.length - 1);
    if (next === current) return;
    // A cartridge nobody saw is not ejected.
    previous = lastTime < 0 ? -1 : current;
    current = next;
    stale = true;
    swapAt = lastTime < 0 ? Number.NaN : lastTime;
    if (!options.calm) carts[current].spin = 8;
  };

  const raycaster = new Raycaster();
  const ndc = new Vector2();

  const render = (time: number, pointer: { x: number; y: number }) => {
    const dt = lastTime < 0 ? 0 : MathUtils.clamp(time - lastTime, 0, 0.05);
    lastTime = time;
    // The first cartridge slides in when the scene starts.
    if (Number.isNaN(swapAt)) {
      swapAt = time;
      if (!options.calm) carts[current].spin = 8;
    }
    const live = options.calm ? 0 : 1;

    // A three-quarter view from above.
    // Further back on narrow stages, so the turning cartridge stays inside.
    const fit = Math.max(1, 0.9 / camera.aspect) * (width < 600 ? 1.3 : 1);
    camera.position.set(0, 2.5 * fit, 2.75 * fit);
    camera.lookAt(0, -0.05, 0);

    tilt.x += (pointer.y * 0.25 * live - tilt.x) * (1 - Math.exp(-4 * dt));
    tilt.y += (pointer.x * 0.4 * live - tilt.y) * (1 - Math.exp(-4 * dt));
    const t = options.calm ? 1 : MathUtils.clamp((time - swapAt) / SWAP, 0, 1);
    const inEase = 1 - Math.pow(1 - t, 3);
    const outEase = t * t;
    hot = options.calm ? hotTarget : hot + (hotTarget - hot) * (1 - Math.exp(-10 * dt));
    top.envMapIntensity = edge.envMapIntensity = chrome.envMapIntensity = MathUtils.lerp(SHINE.rest, SHINE.lit, hot);

    carts.forEach((cart, i) => {
      const loaded = i === current;
      const leaving = i === previous && t < 1;
      cart.group.visible = loaded || leaving;
      if (!cart.group.visible) return;
      const float = Math.sin(time * 1.1 + i) * 0.05 * live;
      if (loaded) {
        // In from behind and above, turning as it lands.
        cart.group.position.set(0, float + hot * 0.04 + (1 - inEase) * 0.9, -(1 - inEase) * 4.5);
        cart.group.rotation.set(
          tilt.x - (1 - inEase) * 0.5,
          Math.sin(time * 0.35) * 0.35 * live + tilt.y + (1 - inEase) * 1.4,
          Math.sin(time * 0.6) * 0.03 * live,
        );
      } else {
        // Ejected towards the viewer and down, out of frame.
        cart.group.position.set(0, float - outEase * 2.4, outEase * 3.2);
        cart.group.rotation.x = tilt.x + outEase * 0.9;
      }
      cart.spin += ((loaded && !options.calm ? 0.9 : 0) - cart.spin) * (1 - Math.exp(-1.3 * dt));
      cart.angle += cart.spin * dt;
      cart.spinner.rotation.y = cart.angle;
    });

    turnStudio(scene, Math.PI / 2 + Math.sin(time * 0.17) * 0.1 * live, 0.6 + time * 0.1 * live);
    if (options.calm && !stale) return;
    stale = false;
    composer.render();
  };

  const hit = (x: number, y: number) => {
    ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObject(carts[current].shell, false).length > 0;
  };

  return {
    load,
    render,
    hit,
    setHover: (on: boolean) => {
      hotTarget = on ? 1 : 0;
      stale = true;
    },
    resize,
    dispose: () => {
      [body, floor, rotor, hardware, details, labelPlane, serialPlane].forEach((geometry) => geometry.dispose());
      [chrome, dark, well, edge, top].forEach((material) => material.dispose());
      carts.forEach((c) => {
        c.paper.dispose();
        c.stamp.dispose();
        c.labelMap.dispose();
        c.serialMap.dispose();
      });
      environment.dispose();
      for (const pass of passes) pass.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
