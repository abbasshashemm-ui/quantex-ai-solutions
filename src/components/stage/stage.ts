import {
  ACESFilmicToneMapping,
  HalfFloatType,
  WebGLRenderTarget,
  MathUtils,
  Mesh,
  type MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  type Texture,
  WebGLRenderer,
} from "three";
import { createStudioEnvironment } from "@/components/hero/chrome-environment";
import { chromeMaterial, turnStudio, type Finish } from "@/components/hero/chrome-material";
import { buildObject, type ObjectKind } from "./objects";
import { prefersCalm, setIncoming } from "./travel";
import { canAffordDepthOfField, steadyResolution } from "@/components/story/gpu";
import { MotionBlender } from "@/components/story/motion-blur";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { cue } from "@/components/sound/sound";

/**
 * One WebGL renderer for the whole site. A single fixed canvas over the page
 * draws every 3D view into the box of the element that holds it, so a page
 * can have many scenes for the cost of one context, and an object can leave
 * one page and land on the next while the canvas stays.
 */

export type Frame = {
  time: number;
  dt: number;
  /** The view's size in CSS pixels. */
  width: number;
  height: number;
  /** The pointer over the view, -1..1 across it (beyond when outside), smoothed by the view. */
  pointer: { x: number; y: number };
  /** The element's box on screen. */
  rect: DOMRect;
  calm: boolean;
};

export type View = {
  scene: Scene;
  camera: PerspectiveCamera;
  update: (frame: Frame) => void;
  dispose: () => void;
  /**
   * Where the studio rests for this view, in radians about x then y. The
   * stage adds its own slow drift and the pointer's lean to it.
   */
  studio?: [number, number];
  /**
   * Whether the view moved its own camera a long way this frame. Motion blur
   * blends each frame with the last, which is right for an object moving in a
   * still picture; when the whole picture moves it leaves an echo of every
   * edge, so such a frame is drawn sharp.
   */
  travelling?: () => boolean;
};

export type ViewFactory = (tools: StageTools) => View;

export type StageTools = {
  /** The studio reflections, shared by every view. */
  environment: Texture;
  /**
   * The site's polished chrome, lit by that environment. `shine` is how
   * brightly it reflects the studio: 1 at rest, about 0.6 dimmed, at most
   * about 1.25 in focus (see SHINE in hero/chrome-material).
   */
  chrome: (options?: Finish) => MeshStandardMaterial;
};

export type Stage = {
  add: (
    el: HTMLElement,
    factory: ViewFactory,
    calm: boolean,
  ) => { view: View; remove: () => void; setHidden: (hidden: boolean) => void };
  /** Lift an object off `from` and fly it to its place on the next page; `path` is the page being left. */
  fly: (kind: ObjectKind, from: DOMRect, path?: string) => void;
  onFail: (fn: () => void) => () => void;
};

type Entry = { el: HTMLElement; view: View; calm: boolean; visible: boolean; hidden: boolean; phase: number };

type Flight = {
  kind: ObjectKind;
  mesh: Mesh;
  from: { x: number; y: number; size: number };
  start: number;
  /** When the object leaves for the target. */
  leave: number;
  /** The page it left from. */
  path: string;
  target: HTMLElement | null;
};

let stage: Stage | null = null;
let failed = false;

/** The site's stage, created on first use; null where WebGL cannot run. */
export function getStage(): Stage | null {
  if (failed) return null;
  if (stage) return stage;
  try {
    stage = createStage();
  } catch {
    failed = true;
  }
  return stage;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function createStage(): Stage {
  const canvas = document.createElement("canvas");
  canvas.className = "stage-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const environment = createStudioEnvironment(renderer, { neutral: true });

  const tools: StageTools = {
    environment: environment.texture,
    chrome: (options) => chromeMaterial(environment.texture, options),
  };

  const failures = new Set<() => void>();
  const entries = new Set<Entry>();
  const flights: Flight[] = [];

  const watcher = new IntersectionObserver(
    (records) => {
      for (const record of records) {
        for (const entry of entries) if (entry.el === record.target) entry.visible = record.isIntersecting;
      }
      wake();
    },
    { rootMargin: "15% 0px" },
  );

  // The pointer, in viewport pixels.
  const pointer = { x: -1e4, y: -1e4 };
  const onPointer = (event: PointerEvent) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerdown", onPointer, { passive: true });
  // The pointer across the viewport, -1..1 and smoothed: the studio leans with it.
  const lean = { x: 0, y: 0 };

  // Size: the canvas covers the viewport. Fewer pixels when frames run slow.
  let width = 1;
  let height = 1;
  let quality = Math.min(window.devicePixelRatio || 1, 1.75);
  const steady = steadyResolution();
  // Motion blur, where the device can afford it: the views are drawn into a
  // texture, blended with the last frame, then tone mapped onto the canvas.
  const blur = canAffordDepthOfField() && !prefersCalm();
  const target = blur ? new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }) : null;
  const blender = blur ? new MotionBlender() : null;
  const output = blur ? new OutputPass() : null;
  if (output) output.renderToScreen = true;

  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(quality);
    renderer.setSize(width, height, false);
    target?.setSize(Math.round(width * quality), Math.round(height * quality));
    blender?.setSize(Math.round(width * quality), Math.round(height * quality));
  };
  /** Draw into this box of the canvas (CSS pixels, from the bottom left), clipped to `clip`. */
  const box = (x: number, y: number, w: number, h: number, clip?: [number, number, number, number]) => {
    if (target) {
      target.viewport.set(x * quality, y * quality, w * quality, h * quality);
      if (clip) target.scissor.set(clip[0] * quality, clip[1] * quality, clip[2] * quality, clip[3] * quality);
      target.scissorTest = !!clip;
      renderer.setRenderTarget(target);
    } else {
      renderer.setViewport(x, y, w, h);
      if (clip) renderer.setScissor(...clip);
      renderer.setScissorTest(!!clip);
    }
  };
  let sized = false;
  const sizer = new ResizeObserver(() => {
    sized = false;
    wake();
  });
  sizer.observe(canvas);

  // The flight scene covers the whole viewport.
  const flightScene = new Scene();
  flightScene.environment = environment.texture;
  const flightCamera = new PerspectiveCamera(30, 1, 0.1, 50);
  flightCamera.position.set(0, 0, 10);
  const worldPerPixel = () => (2 * 10 * Math.tan(MathUtils.degToRad(15))) / height;

  let raf = 0;
  let last = -1;
  let slow = 0;
  const scrolled = { x: 0, y: 0 };
  const begun = performance.now();

  const frame = (now: number) => {
    raf = 0;
    const time = (now - begun) / 1000;
    const dt = last < 0 ? 0 : Math.min((now - last) / 1000, 0.05);
    if (last >= 0) {
      // Over 30 slow frames in a row: draw at a lower resolution.
      slow = now - last > 24 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 30 && quality > 0.75 && !steady) {
        quality = Math.max(0.75, quality - 0.5);
        slow = 0;
        sized = false;
      }
    }
    last = now;
    if (!sized) {
      resize();
      sized = true;
    }

    if (target) {
      target.scissorTest = false;
      renderer.setRenderTarget(target);
    } else {
      renderer.setRenderTarget(null);
      renderer.setScissorTest(false);
    }
    renderer.clear();
    const settle = 1 - Math.exp(-3 * dt);
    const away = pointer.x < -9000;
    lean.x += ((away ? 0 : MathUtils.clamp((pointer.x / width) * 2 - 1, -1, 1)) - lean.x) * settle;
    lean.y += ((away ? 0 : MathUtils.clamp((pointer.y / height) * 2 - 1, -1, 1)) - lean.y) * settle;
    // A dialog over the page: draw nothing under it.
    const modal = document.querySelector('[aria-modal="true"]');

    // While an object flies the canvas is raised over the header: the views stay under it.
    const roof = flights.length ? Math.max(0, document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0) : 0;

    let live = false;
    let travelling = false;
    if (!modal) {
      for (const entry of entries) {
        if (!entry.visible || entry.hidden) continue;
        live = true;
        const rect = entry.el.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > height || rect.width < 2 || rect.height < 2) continue;
        const { view } = entry;
        view.update({
          time,
          dt,
          width: rect.width,
          height: rect.height,
          rect,
          calm: entry.calm,
          pointer: {
            x: ((pointer.x - rect.left) / rect.width) * 2 - 1,
            y: -(((pointer.y - rect.top) / rect.height) * 2 - 1),
          },
        });
        travelling ||= !!view.travelling?.();
        // The studio drifts a little and leans with the pointer, so its horizon
        // line and strips travel across flat faces. Still where motion is reduced.
        const drift = entry.calm ? 0 : 1;
        const [restX, restY] = view.studio ?? [0, 0];
        turnStudio(
          view.scene,
          restX + (Math.sin(time * 0.17 + entry.phase) * 0.05 + lean.y * 0.07) * drift,
          restY + (Math.sin(time * 0.11 + entry.phase) * 0.16 + lean.x * 0.22) * drift,
        );
        view.camera.aspect = rect.width / rect.height;
        view.camera.updateProjectionMatrix();
        const y = height - rect.bottom;
        const sx = Math.max(0, rect.left);
        const sy = Math.max(0, y);
        const sh = Math.min(height, height - Math.max(rect.top, roof)) - sy;
        if (sh <= 0) continue;
        box(rect.left, y, rect.width, rect.height, [sx, sy, Math.min(width, rect.right) - sx, sh]);
        renderer.render(view.scene, view.camera);
      }
    }

    if (flights.length) {
      live = true;
      flyFrame(now);
    }
    // Drawn last and unclipped even when nothing is flying: a multisampled target is
    // resolved into its texture only inside the clip of the draw that ends on it, so
    // without this the parts of the texture no view covers keep what they last held.
    if (flights.length || target) {
      box(0, 0, width, height);
      flightCamera.aspect = width / height;
      flightCamera.updateProjectionMatrix();
      renderer.render(flightScene, flightCamera);
    }

    if (target && blender && output) {
      // The canvas is fixed and the views ride the page, so while the page scrolls the
      // last frame holds every object where it was: blending it in would leave an echo.
      // The same goes for the frame that empties the stage: it is the last one drawn, and must be clean.
      // A view whose camera is travelling moves everything in it the same way.
      if (!live || travelling || window.scrollX !== scrolled.x || window.scrollY !== scrolled.y) {
        scrolled.x = window.scrollX;
        scrolled.y = window.scrollY;
        blender.reset();
      }
      // Blend with the last frame, then tone map onto the (cleared) canvas.
      const blurred = blender.blend(renderer, target.texture, dt);
      renderer.setRenderTarget(null);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, width, height);
      renderer.clear();
      output.render(renderer, null as never, blurred, dt, false);
    }

    if (live) wake();
    else {
      last = -1;
      blender?.reset();
    }
  };

  function wake() {
    if (!raf && !failed) raf = requestAnimationFrame(frame);
  }

  // Flights: lift off the link, then travel to the element waiting for this kind.
  const LIFT = 380;
  const TRAVEL = 950;
  const flyFrame = (now: number) => {
    const k = worldPerPixel();
    for (let i = flights.length - 1; i >= 0; i -= 1) {
      const f = flights[i];
      // Its landing place has gone (the visitor moved on again): so does the object.
      if (f.target && !f.target.isConnected) {
        land(i);
        continue;
      }
      // Look for the landing place only once the next page is in (the one being left may have its own).
      if (!f.target && window.location.pathname !== f.path) {
        f.target = document.querySelector<HTMLElement>(`[data-land="${f.kind}"]`);
        if (f.target) f.leave = Math.max(now, f.start + LIFT);
      }
      let x = f.from.x;
      let y = f.from.y;
      let size = f.from.size;
      let scale = Math.min(1, (now - f.start) / LIFT);
      let spin = 0;
      if (f.target && now >= f.leave) {
        const rect = f.target.getBoundingClientRect();
        // The landing place says how much of its short side its own object fills, so the two match at the hand-over.
        const fill = Number(f.target.dataset.landFill) || 0.62;
        const to = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, size: Math.min(rect.width, rect.height) * fill };
        const t = Math.min(1, (now - f.leave) / TRAVEL);
        const e = ease(t);
        x = MathUtils.lerp(f.from.x, to.x, e);
        y = MathUtils.lerp(f.from.y, to.y, e) - Math.sin(Math.PI * e) * height * 0.08;
        size = MathUtils.lerp(f.from.size, to.size, e);
        spin = e * Math.PI * 2;
        scale = 1;
        if (t >= 1) {
          cue("land");
          f.target.dispatchEvent(new CustomEvent("stage:land", { bubbles: true, detail: f.kind }));
          land(i);
          continue;
        }
      } else if (now - f.start > 2400) {
        // The page never asked for it: let it go.
        scale = Math.max(0, 1 - (now - f.start - 2400) / 200);
        if (scale <= 0) {
          land(i);
          continue;
        }
      }
      f.mesh.position.set((x - width / 2) * k, -(y - height / 2) * k, 0);
      f.mesh.scale.setScalar(size * k * ease(scale));
      f.mesh.rotation.set(Math.sin(now / 300) * 0.1 * (1 - spin / (Math.PI * 2)), spin, 0);
    }
  };
  const land = (i: number) => {
    const [f] = flights.splice(i, 1);
    flightScene.remove(f.mesh);
    f.mesh.geometry.dispose();
    (f.mesh.material as MeshStandardMaterial).dispose();
    canvas.toggleAttribute("data-flying", flights.length > 0);
    if (!flights.length) setIncoming(null);
  };

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    failed = true;
    stage = null;
    canvas.remove();
    failures.forEach((fn) => fn());
  });

  return {
    add: (el, factory, calm) => {
      const view = factory(tools);
      view.scene.environment = environment.texture;
      const entry: Entry = { el, view, calm, visible: false, hidden: false, phase: entries.size * 1.9 };
      entries.add(entry);
      watcher.observe(el);
      wake();
      return {
        view,
        remove: () => {
          entries.delete(entry);
          watcher.unobserve(el);
          view.dispose();
          wake();
        },
        setHidden: (hidden: boolean) => {
          entry.hidden = hidden;
          wake();
        },
      };
    },
    fly: (kind, from, path = window.location.pathname) => {
      while (flights.length) land(flights.length - 1);
      // The same finish as the view it lands in.
      const mesh = new Mesh(buildObject(kind), tools.chrome());
      flightScene.add(mesh);
      const size = Math.max(36, Math.min(from.width, from.height, 120));
      flights.push({
        kind,
        mesh,
        from: { x: from.left + from.width / 2, y: from.top + from.height / 2, size },
        start: performance.now(),
        path,
        leave: Infinity,
        target: null,
      });
      setIncoming(kind);
      // Over the header while it flies: most flights lift off a link in it.
      canvas.toggleAttribute("data-flying", true);
      cue("lift");
      wake();
    },
    onFail: (fn) => {
      failures.add(fn);
      return () => failures.delete(fn);
    },
  };
}
