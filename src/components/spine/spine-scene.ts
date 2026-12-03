import {
  ACESFilmicToneMapping,
  Box3,
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  ExtrudeGeometry,
  Group,
  HalfFloatType,
  LatheGeometry,
  LinearSRGBColorSpace,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  ShaderMaterial,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createStudioEnvironment } from "@/components/hero/chrome-environment";
import { createGlow } from "@/components/story/glow";
import { untoned } from "@/components/story/pyramid-scene";

/**
 * The AI solutions page's spine: a column of chrome vertebrae, the business's
 * backbone, with a nerve running through it. Every third vertebra carries one
 * of the page's sections. As the page scrolls the camera travels down the
 * spine, the section's vertebra turns towards the viewer and the nerve is lit
 * from the top down to it, with pulses running along the lit part.
 */
export type SpineScene = {
  /**
   * Draw the spine at page progress `p` (0 = first section, sections - 1 =
   * last; fractions in between). Returns the active vertebra's box on the
   * canvas, in CSS pixels, for the tracking brackets.
   */
  render: (p: number, time: number, pointer: { x: number; y: number }) => { x: number; y: number; w: number; h: number };
  /** The section whose vertebra is under the point (CSS pixels), or -1. */
  hit: (x: number, y: number) => number;
  resize: () => void;
  dispose: () => void;
};

/** Vertebrae per section: the section's own, then two plain ones below it. */
const PER = 3;
/** Height of one vertebra plus its disc. */
const STEP = 0.56;
/** Where the arch (and the nerve through it) sits behind the body. */
const ARCH_Z = -0.27;

/** The spine's gentle S-curve, front to back. */
const curve = (y: number) => 0.16 * Math.sin(y * 0.42);

function vertebraGeometry(): BufferGeometry {
  // The body: a short drum, waisted like a real vertebral body.
  const profile = [
    [0, -0.13],
    [0.29, -0.13],
    [0.335, -0.115],
    [0.35, -0.08],
    [0.325, 0],
    [0.35, 0.08],
    [0.335, 0.115],
    [0.29, 0.13],
    [0, 0.13],
  ].map(([x, y]) => new Vector2(x, y));
  const body = new LatheGeometry(profile, 48);
  body.translate(0, 0, 0.17);

  // The arch around the nerve.
  const arch = new TorusGeometry(0.16, 0.05, 14, 40);
  arch.rotateX(Math.PI / 2);
  arch.translate(0, 0.02, ARCH_Z);

  // The spinous process: a blade sloping back and down.
  const blade = new Shape();
  blade.moveTo(0.36, 0.06);
  blade.lineTo(0.76, -0.1);
  blade.quadraticCurveTo(0.86, -0.16, 0.8, -0.24);
  blade.lineTo(0.7, -0.24);
  blade.lineTo(0.36, -0.06);
  blade.closePath();
  const spinous = new ExtrudeGeometry(blade, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 10,
  });
  spinous.translate(0, 0, -0.025);
  spinous.rotateY(Math.PI / 2);
  spinous.translate(0, 0, ARCH_Z + 0.2);

  // The transverse processes, out to each side and a little back.
  const wings = [-1, 1].map((side) => {
    const wing = new CapsuleGeometry(0.04, 0.34, 6, 12);
    wing.rotateZ(Math.PI / 2);
    wing.rotateY(side * 0.38);
    wing.translate(side * 0.3, 0.01, ARCH_Z - 0.06);
    return wing;
  });

  const parts = [body, arch, spinous, ...wings].map((g) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute("uv");
    return flat;
  });
  const merged = mergeGeometries(parts, false)!;
  merged.computeVertexNormals();
  [body, arch, spinous, ...wings, ...parts].forEach((g) => g !== merged && g.dispose());
  return merged;
}

function discGeometry(): BufferGeometry {
  const profile = [
    [0, -0.05],
    [0.28, -0.05],
    [0.31, -0.03],
    [0.315, 0],
    [0.31, 0.03],
    [0.28, 0.05],
    [0, 0.05],
  ].map(([x, y]) => new Vector2(x, y));
  const disc = new LatheGeometry(profile, 40);
  disc.translate(0, 0, 0.17);
  return disc;
}

const NERVE_VERTEX = /* glsl */ `
  varying float vY;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vY = world.y;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const NERVE_FRAGMENT = /* glsl */ `
  uniform float uHead;
  uniform float uTime;
  uniform float uLive;
  varying float vY;
  void main() {
    // Lit from the top down to the head.
    float lit = smoothstep(uHead - 0.04, uHead + 0.04, vY);
    // Pulses travelling down the lit part.
    float phase = fract(vY * 0.55 + uTime * 0.45 * uLive);
    float pulse = smoothstep(0.9, 1.0, phase) * lit;
    // The head itself burns brightest.
    float head = exp(-abs(vY - uHead) * 9.0);
    float c = 0.05 + lit * 0.55 + pulse * 1.4 + head * 2.6;
    gl_FragColor = vec4(vec3(c), 1.0);
  }
`;

export function createSpineScene(
  canvas: HTMLCanvasElement,
  sections: number,
  options: { calm: boolean; bloom: boolean; rtl: boolean },
): SpineScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  const [r, g, b] = untoned("#161616");
  scene.background = new Color().setRGB(r, g, b, LinearSRGBColorSpace);
  const environment = createStudioEnvironment(renderer, { neutral: true });
  scene.environment = environment.texture;
  const camera = new PerspectiveCamera(26, 1, 0.1, 80);

  const vertebra = vertebraGeometry();
  const disc = discGeometry();
  const plain = new MeshStandardMaterial({ color: "#ffffff", metalness: 1, roughness: 0.28, envMapIntensity: 0.32 });
  const cushion = new MeshStandardMaterial({ color: "#1d1d1d", metalness: 0.3, roughness: 0.55 });

  const count = sections * PER + 2;
  const yOf = (i: number) => -i * STEP;
  const spine = new Group();
  scene.add(spine);

  type Bone = { group: Group; mesh: Mesh; material: MeshStandardMaterial | null; turn: number };
  const bones: Bone[] = [];
  const keyBones: Bone[] = [];
  for (let i = 0; i < count; i += 1) {
    const isKey = i % PER === 1 && (i - 1) / PER < sections;
    const material = isKey
      ? new MeshStandardMaterial({ color: "#ffffff", metalness: 1, roughness: 0.12, envMapIntensity: 0.45 })
      : null;
    const group = new Group();
    const mesh = new Mesh(vertebra, material ?? plain);
    group.add(mesh);
    const y = yOf(i);
    group.position.set(0, y, curve(y));
    // Each one a touch different, as bones are.
    const scale = isKey ? 1.06 : 0.94 + ((i * 37) % 7) * 0.01;
    group.scale.setScalar(scale);
    group.rotation.y = Math.sin(i * 1.7) * 0.04;
    spine.add(group);
    const bone = { group, mesh, material, turn: 0 };
    bones.push(bone);
    if (isKey) keyBones.push(bone);

    if (i < count - 1) {
      const pad = new Mesh(disc, cushion);
      const dy = y - STEP / 2;
      pad.position.set(0, dy, curve(dy));
      spine.add(pad);
    }
  }

  // The nerve, through every arch.
  const points: Vector3[] = [];
  for (let y = 1.2; y >= yOf(count - 1) - 1.2; y -= 0.2) {
    points.push(new Vector3(Math.sin(y * 2.3) * 0.012, y, curve(y) + ARCH_Z));
  }
  const nervePath = new CatmullRomCurve3(points);
  const nerveGeometry = new TubeGeometry(nervePath, points.length * 6, 0.032, 10, false);
  const nerveMaterial = new ShaderMaterial({
    vertexShader: NERVE_VERTEX,
    fragmentShader: NERVE_FRAGMENT,
    uniforms: { uHead: { value: 0 }, uTime: { value: 0 }, uLive: { value: options.calm ? 0 : 1 } },
    toneMapped: false,
  });
  spine.add(new Mesh(nerveGeometry, nerveMaterial));

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  if (options.bloom) composer.addPass(createGlow(0.3, 0.45, 1.35));
  composer.addPass(new OutputPass());

  let width = 1;
  let height = 1;
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
    camera.aspect = width / height;
    // Toward the outer edge, so the inner edge is free for the index.
    camera.setViewOffset(width, height, width * (options.rtl ? -0.13 : 0.13), 0, width, height);
    camera.updateProjectionMatrix();
  };
  resize();

  let lastTime = -1;
  let follow = 0;
  const orbit = { x: 0, y: 0 };
  const box = new Box3();
  const corner = new Vector3();

  const render = (p: number, time: number, pointer: { x: number; y: number }) => {
    const first = lastTime < 0;
    const dt = first ? 0 : MathUtils.clamp(time - lastTime, 0, 0.05);
    lastTime = time;
    const live = options.calm ? 0 : 1;
    // The camera follows the scroll with a little lag, so it glides.
    const target = MathUtils.clamp(p, 0, sections - 1);
    follow = first ? target : follow + (target - follow) * (1 - Math.exp(-6 * dt));
    const focus = yOf(follow * PER + 1);
    const active = Math.round(follow);

    orbit.x += (pointer.x * 0.35 * live - orbit.x) * (1 - Math.exp(-3 * dt));
    orbit.y += (pointer.y * 0.15 * live - orbit.y) * (1 - Math.exp(-3 * dt));
    // A three-quarter view from the side, the processes reaching back,
    // away from the copy (which is on the right, or the left in Arabic).
    const side = options.rtl ? 1 : -1;
    const angle = side * 0.95 + orbit.x + Math.sin(time * 0.12) * 0.06 * live;
    const distance = 11 * Math.max(1, 0.5 / camera.aspect);
    camera.position.set(
      Math.sin(angle) * distance,
      focus + 0.9 + orbit.y * 2,
      curve(focus) + Math.cos(angle) * distance,
    );
    camera.lookAt(0, focus - 0.05, curve(focus) - 0.15);
    scene.environmentRotation.set(0.3, 0.8 + time * 0.05 * live, 0, "XYZ");

    keyBones.forEach((bone, i) => {
      const on = i === active ? 1 : 0;
      bone.turn += (on - bone.turn) * (1 - Math.exp(-5 * dt));
      // The section's vertebra turns to face the viewer and slides out.
      bone.mesh.rotation.y = -side * bone.turn * 0.55;
      bone.mesh.position.x = -side * bone.turn * 0.1;
      bone.material!.envMapIntensity = 0.45 + bone.turn * 0.75;
    });

    nerveMaterial.uniforms.uHead.value = focus;
    nerveMaterial.uniforms.uTime.value = time;
    composer.render();

    // The active vertebra's box on the canvas, for the brackets.
    const bone = keyBones[MathUtils.clamp(active, 0, keyBones.length - 1)];
    box.setFromObject(bone.group);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let k = 0; k < 8; k += 1) {
      corner.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z);
      corner.project(camera);
      const sx = (corner.x * 0.5 + 0.5) * width;
      const sy = (-corner.y * 0.5 + 0.5) * height;
      x0 = Math.min(x0, sx);
      y0 = Math.min(y0, sy);
      x1 = Math.max(x1, sx);
      y1 = Math.max(y1, sy);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };

  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const hit = (x: number, y: number) => {
    ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const found = raycaster.intersectObjects(
      bones.map((bone) => bone.mesh),
      false,
    )[0];
    if (!found) return -1;
    const i = bones.findIndex((bone) => bone.mesh === found.object);
    // A plain vertebra belongs to the section above it.
    return MathUtils.clamp(Math.floor((i - 1) / PER + 0.0001), 0, sections - 1);
  };

  return {
    render,
    hit,
    resize,
    dispose: () => {
      [vertebra, disc, nerveGeometry].forEach((geometry) => geometry.dispose());
      [plain, cushion, nerveMaterial, ...keyBones.map((bone) => bone.material!)].forEach((material) =>
        material.dispose(),
      );
      environment.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
