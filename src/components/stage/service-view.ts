import {
  Box3,
  type Camera,
  Color,
  CustomBlending,
  Group,
  HalfFloatType,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  Scene,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { SHINE } from "@/components/hero/chrome-material";
import { createFloor, createReflection } from "@/components/hero/depth";
import { canAffordDepthOfField } from "@/components/story/gpu";
import { buildParts, type ObjectKind, partTravel } from "./objects";
import { GEAR_RATIOS } from "./objects/service";
import type { View, ViewFactory } from "./stage";

/**
 * A service's chrome object. In the hero it is whole and turns to the
 * pointer. Beside "How it works" it comes apart as the visitor reads: each
 * part is one step of the delivery, and the step being read stands out.
 */
export type ServiceView = View & {
  /** 0 = whole, 1 = fully apart. */
  setApart: (amount: number) => void;
  /** The step in focus (-1 for none). */
  setStep: (step: number) => void;
  /** Hidden until an object flying in from the last page lands. */
  setHidden: (hidden: boolean) => void;
};

/** How much of the view's height the whole object fills. */
const FILL = 0.62;
const FOV = 28;
/** How far the part that travels furthest moves when the object is fully apart, and how much further the step in focus. */
const TRAVEL = 0.34;
const FOCUS = 0.2;
/** Radians a second the driving gear turns at. */
const GEAR_SPEED = 0.5;

/** How brightly glass mirrors the studio (far more than chrome's 1: it mirrors a few percent of it), and how much it darkens what is behind. */
const GLASS_SHINE = 2.2;
const GLASS_SMOKE = 0.08;
/** How far a lens moves what is seen through it towards its middle, per unit its surface leans: about a quarter larger. */
const GLASS_BEND = 0.3;
/** The longest side, in pixels, of the picture of what is behind the glass. */
const BEHIND_MAX = 640;

type Glass = {
  material: MeshPhysicalMaterial;
  /** Has `mesh` drawn as this glass. */
  wear: (mesh: Mesh) => void;
  dispose: () => void;
};

/**
 * Clear glass for the parts marked as glass. Where the device can afford a second
 * pass over the object, what is behind the glass is drawn into a picture first and
 * the glass shows that picture bent by its own curve, so a lens enlarges what it is
 * held over. Elsewhere it is a thin see-through pane that only mirrors the studio.
 *
 * (Three's own transmission is not used: on a canvas that is see-through it paints
 * the glass over a white backdrop, and the picture it keeps cannot be let go with the view.)
 */
function createGlass(studio: Texture, scene: Scene, refract: boolean): Glass {
  const material = new MeshPhysicalMaterial({
    color: "#000000",
    metalness: 0,
    roughness: 0.03,
    ior: 1.5,
    envMap: studio,
    envMapIntensity: GLASS_SHINE,
  });

  if (!refract) {
    // The mirrored studio is added in full over what is behind, which shows through a little darker.
    material.transparent = true;
    material.opacity = GLASS_SMOKE;
    material.depthWrite = false;
    material.blending = CustomBlending;
    material.blendSrc = OneFactor;
    material.blendDst = OneMinusSrcAlphaFactor;
    return {
      material,
      wear: (mesh) => {
        mesh.material = material;
      },
      dispose: () => material.dispose(),
    };
  }

  const behind = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  const uniforms = {
    tBehind: { value: behind.texture },
    uBend: { value: new Vector2() },
    uAxis: { value: new Vector3(0, 0, 1) },
    uSmoke: { value: GLASS_SMOKE },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec4 vOnScreen;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvOnScreen = gl_Position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform sampler2D tBehind;\nuniform vec2 uBend;\nuniform vec3 uAxis;\nuniform float uSmoke;\nvarying vec4 vOnScreen;",
      )
      .replace(
        "#include <opaque_fragment>",
        [
          "#include <opaque_fragment>",
          // What is behind this point, looked up nearer the middle of the lens the more the surface leans away from it.
          "vec2 behindAt = vOnScreen.xy / vOnScreen.w * 0.5 + 0.5 - ( normal.xy - uAxis.xy ) * uBend;",
          "vec4 seen = texture2D( tBehind, behindAt );",
          "gl_FragColor = vec4( outgoingLight + seen.rgb * ( 1.0 - uSmoke ), seen.a + ( 1.0 - seen.a ) * uSmoke );",
        ].join("\n"),
      );
  };

  const worn: Mesh[] = [];
  const box = new Vector4();
  const place = new Vector3();
  const cleared = new Color();
  let drawing = false;
  /** Draws the scene without its glass into `behind`, as the camera sees it. */
  const drawBehind = (renderer: WebGLRenderer, camera: Camera, mesh: Mesh) => {
    if (drawing) return;
    drawing = true;
    renderer.getCurrentViewport(box);
    const scale = Math.min(1, BEHIND_MAX / Math.max(box.z, box.w, 1));
    behind.setSize(Math.max(1, Math.round(box.z * scale)), Math.max(1, Math.round(box.w * scale)));
    // The lens's own axis as the camera sees it: only the lean beyond it bends the view.
    uniforms.uAxis.value.set(0, 0, 1).transformDirection(mesh.matrixWorld).transformDirection(camera.matrixWorldInverse);
    const lens = (camera as PerspectiveCamera).projectionMatrix.elements;
    const away = Math.max(0.1, -mesh.getWorldPosition(place).applyMatrix4(camera.matrixWorldInverse).z);
    uniforms.uBend.value.set((GLASS_BEND * 0.5 * lens[0]) / away, (GLASS_BEND * 0.5 * lens[5]) / away);

    const target = renderer.getRenderTarget();
    const face = renderer.getActiveCubeFace();
    const level = renderer.getActiveMipmapLevel();
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(cleared);
    worn.forEach((glass) => (glass.visible = false));
    renderer.setRenderTarget(behind);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(target, face, level);
    renderer.setClearColor(cleared, alpha);
    worn.forEach((glass) => (glass.visible = true));
    drawing = false;
  };

  return {
    material,
    wear: (mesh) => {
      mesh.material = material;
      // Drawn before the chrome, so nothing behind it is drawn twice: it shows only through the glass.
      mesh.renderOrder = -1;
      // Every glass shows the one picture: the first to be drawn takes it.
      if (!worn.length) mesh.onBeforeRender = (renderer, _scene, camera) => drawBehind(renderer, camera, mesh);
      worn.push(mesh);
    },
    dispose: () => {
      material.dispose();
      behind.dispose();
    },
  };
}

export function serviceView(kind: ObjectKind, { rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 40);
    const object = new Group();
    scene.add(object);

    const built = buildParts(kind);
    // Every part moves by its own share of the furthest part's travel, so layers of one stack fan out evenly.
    const travel = partTravel(built);
    let glass: Glass | null = null;
    const parts = built.map((part, i) => {
      const mesh = new Mesh(part.geometry);
      let material: MeshStandardMaterial;
      if (part.material === "glass") {
        glass ??= createGlass(tools.environment, scene, canAffordDepthOfField());
        glass.wear(mesh);
        material = glass.material;
      } else {
        material = tools.chrome();
        mesh.material = material;
      }
      object.add(mesh);
      return { mesh, material, origin: part.origin!, dir: travel[i], shine: part.material === "glass" ? GLASS_SHINE : 1, on: 0 };
    });

    // The floor it hovers over: a soft shadow and its reflection, gone while it comes apart.
    const bounds = new Box3();
    built.forEach((part) => {
      part.geometry.computeBoundingBox();
      const box = part.geometry.boundingBox!.clone().translate(part.origin!);
      bounds.union(box);
    });
    const size = bounds.getSize(new Vector3());
    // Just under its lowest point, with room for its tilt towards the pointer.
    const floorY = bounds.min.y - 0.04 - size.z * 0.2 - size.y * 0.04;
    const chromeParts = parts.filter((part) => part.material !== glass?.material).map((part) => part.mesh);
    const reflection = createReflection(chromeParts, floorY, { fade: 0.3, strength: 0.28 });
    scene.add(reflection.group);
    const floor = createFloor({
      y: floorY,
      radius: 1.4,
      shadow: { kind: "oval", x: Math.max(0.25, size.x * 0.42), z: Math.max(0.2, size.z * 0.42) },
      shade: 0.85,
      pool: 0.5,
      poolRadius: 0.7,
      background: null,
    });
    scene.add(floor.mesh);

    let apart = 0;
    let apartNow = 0;
    let step = -1;
    let shown = 1;
    let hidden = false;
    const tilt = { x: 0, y: 0 };
    let turn = 0;

    const update: View["update"] = ({ dt, time, pointer, calm, width, height }) => {
      const k = 1 - Math.exp(-6 * dt);
      const live = calm ? 0 : 1;
      apartNow = calm ? apart : apartNow + (apart - apartNow) * k;
      shown = hidden ? 0 : calm ? 1 : Math.min(1, shown + dt * 6);

      // Stand back far enough for the object, apart, to fit.
      const span = 1 + apartNow * 0.7;
      const half = Math.tan(MathUtils.degToRad(FOV / 2));
      const aspect = width / Math.max(1, height);
      camera.position.set(0, 0, Math.max(span / 2 / (FILL * half), span / 2 / (FILL * half * aspect)) + 0.5);
      camera.lookAt(0, 0, 0);

      // Turn to the pointer (only while it is near), and drift on its own.
      const near = Math.abs(pointer.x) < 1.6 && Math.abs(pointer.y) < 1.6;
      tilt.x += ((near ? -pointer.y * 0.25 : 0) * live - tilt.x) * k;
      tilt.y += ((near ? pointer.x * 0.45 : 0) * live - tilt.y) * k;
      turn += dt * 0.25 * live * (1 - apartNow * 0.8);
      object.rotation.set(
        tilt.x + Math.sin(time * 0.5) * 0.05 * live + apartNow * 0.2,
        tilt.y + Math.sin(turn) * 0.45 + (rtl ? 0.25 : -0.25) * apartNow,
        0,
      );
      object.scale.setScalar(shown);
      object.visible = shown > 0;

      parts.forEach((part, i) => {
        part.on += ((i === step ? 1 : 0) - part.on) * (calm ? 1 : k);
        const out = apartNow * TRAVEL;
        part.mesh.position.set(
          part.origin.x + part.dir.x * out,
          part.origin.y + part.dir.y * out,
          part.origin.z + part.dir.z * out,
        );
        // The step in focus comes a little further along its own way, and towards the reader.
        part.mesh.position.addScaledVector(part.dir, (part.on * FOCUS) / (part.dir.length() || 1));
        part.mesh.position.z += part.on * 0.12;
        if (kind === "gears" && GEAR_RATIOS[i]) {
          // The train turns as one: each driven gear the other way, faster by the ratio of the tooth counts.
          part.mesh.rotation.z = time * GEAR_SPEED * live * GEAR_RATIOS[i];
        } else {
          part.mesh.rotation.y = Math.sin(time * 1.4) * 0.18 * part.on * live;
        }
        part.mesh.scale.setScalar(1 + part.on * 0.08);
        const rest = step >= 0 && apartNow > 0.2 ? SHINE.dim : SHINE.rest;
        part.material.envMapIntensity = MathUtils.lerp(rest, SHINE.lit, part.on) * part.shine;
      });

      const grounded = (1 - Math.min(1, apartNow * 2.5)) * shown;
      reflection.setStrength(0.28 * grounded);
      reflection.group.visible = grounded > 0.01;
      floor.setContact(grounded);
      floor.mesh.visible = grounded > 0.01;
      reflection.sync();
    };

    return {
      scene,
      camera,
      update,
      setApart: (amount: number) => {
        apart = MathUtils.clamp(amount, 0, 1);
      },
      setStep: (i: number) => {
        step = i;
      },
      setHidden: (value: boolean) => {
        // Landing: the flying object becomes this one, at full size.
        if (hidden && !value) shown = 1;
        hidden = value;
      },
      dispose: () => {
        parts.forEach((part) => {
          part.mesh.geometry.dispose();
          if (part.material !== glass?.material) part.material.dispose();
        });
        glass?.dispose();
        reflection.dispose();
        floor.dispose();
      },
    } satisfies ServiceView;
  };
}
