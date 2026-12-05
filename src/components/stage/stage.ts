import {
  ACESFilmicToneMapping,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  type Texture,
  WebGLRenderer,
} from "three";
import { createStudioEnvironment } from "@/components/hero/chrome-environment";
import { buildObject, type ObjectKind } from "./objects";
import { setIncoming } from "./travel";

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
};

export type ViewFactory = (tools: StageTools) => View;

export type StageTools = {
  /** The studio reflections, shared by every view. */
  environment: Texture;
  /** A chrome material lit by that environment. */
  chrome: (options?: { roughness?: number; shine?: number; color?: string }) => MeshStandardMaterial;
};

export type Stage = {
  add: (el: HTMLElement, factory: ViewFactory, calm: boolean) => { view: View; remove: () => void };
  fly: (kind: ObjectKind, from: DOMRect) => void;
  onFail: (fn: () => void) => () => void;
};

type Entry = { el: HTMLElement; view: View; calm: boolean; visible: boolean };

type Flight = {
  kind: ObjectKind;
  mesh: Mesh;
  from: { x: number; y: number; size: number };
  start: number;
  /** When the object leaves for the target. */
  leave: number;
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
    chrome: ({ roughness = 0.14, shine = 1, color = "#ffffff" } = {}) =>
      new MeshStandardMaterial({ color, metalness: 1, roughness, envMapIntensity: shine }),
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

  // Size: the canvas covers the viewport. Fewer pixels when frames run slow.
  let width = 1;
  let height = 1;
  let quality = Math.min(window.devicePixelRatio || 1, 1.75);
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(quality);
    renderer.setSize(width, height, false);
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
  const begun = performance.now();

  const frame = (now: number) => {
    raf = 0;
    const time = (now - begun) / 1000;
    const dt = last < 0 ? 0 : Math.min((now - last) / 1000, 0.05);
    if (last >= 0) {
      // Over 30 slow frames in a row: draw at a lower resolution.
      slow = now - last > 24 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 30 && quality > 0.75) {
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

    renderer.setScissorTest(false);
    renderer.clear();
    // A dialog over the page: draw nothing under it.
    const modal = document.querySelector('[aria-modal="true"]');

    let live = false;
    if (!modal) {
      renderer.setScissorTest(true);
      for (const entry of entries) {
        if (!entry.visible) continue;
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
        view.camera.aspect = rect.width / rect.height;
        view.camera.updateProjectionMatrix();
        const y = height - rect.bottom;
        renderer.setViewport(rect.left, y, rect.width, rect.height);
        const sx = Math.max(0, rect.left);
        const sy = Math.max(0, y);
        renderer.setScissor(sx, sy, Math.min(width, rect.right) - sx, Math.min(height, height - rect.top) - sy);
        renderer.render(view.scene, view.camera);
      }
    }

    if (flights.length) {
      live = true;
      flyFrame(now);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, width, height);
      flightCamera.aspect = width / height;
      flightCamera.updateProjectionMatrix();
      renderer.render(flightScene, flightCamera);
    }

    if (live) wake();
    else last = -1;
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
      if (!f.target) {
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
        const to = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, size: Math.min(rect.width, rect.height) * 0.62 };
        const t = Math.min(1, (now - f.leave) / TRAVEL);
        const e = ease(t);
        x = MathUtils.lerp(f.from.x, to.x, e);
        y = MathUtils.lerp(f.from.y, to.y, e) - Math.sin(Math.PI * e) * height * 0.08;
        size = MathUtils.lerp(f.from.size, to.size, e);
        spin = e * Math.PI * 2;
        scale = 1;
        if (t >= 1) {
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
      const entry: Entry = { el, view, calm, visible: false };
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
      };
    },
    fly: (kind, from) => {
      flights.splice(0).forEach((f) => {
        flightScene.remove(f.mesh);
        f.mesh.geometry.dispose();
      });
      const mesh = new Mesh(buildObject(kind), tools.chrome({ shine: 1.4 }));
      flightScene.add(mesh);
      const size = Math.max(36, Math.min(from.width, from.height, 120));
      flights.push({
        kind,
        mesh,
        from: { x: from.left + from.width / 2, y: from.top + from.height / 2, size },
        start: performance.now(),
        leave: Infinity,
        target: null,
      });
      setIncoming(kind);
      wake();
    },
    onFail: (fn) => {
      failures.add(fn);
      return () => failures.delete(fn);
    },
  };
}
