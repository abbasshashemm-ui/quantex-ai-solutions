import { HalfFloatType, ShaderMaterial, type Texture, type WebGLRenderer, WebGLRenderTarget } from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";

/**
 * Motion blur for the chrome scenes: each frame is blended with the last, by
 * how long the frame took, so anything moving leaves a short smear, as a
 * camera's shutter would, while anything still stays sharp (a still frame
 * blends with itself). Applied in linear light, before tone mapping.
 */

/** How much of the last frame stays in this one, for a frame that took `dt` seconds. */
export function shutter(dt: number, tau = 0.014): number {
  return dt > 0 ? Math.min(0.62, tau / (tau + dt)) : 0;
}

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D tNew;
  uniform sampler2D tOld;
  uniform float uOld;
  varying vec2 vUv;
  void main() {
    gl_FragColor = mix(texture2D(tNew, vUv), texture2D(tOld, vUv), uOld);
  }
`;

/** Keeps the blurred image between frames. */
export class MotionBlender {
  private readonly targets: [WebGLRenderTarget, WebGLRenderTarget];
  private readonly material: ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private index = 0;
  private fresh = true;

  constructor() {
    const make = () => new WebGLRenderTarget(1, 1, { type: HalfFloatType });
    this.targets = [make(), make()];
    this.material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { tNew: { value: null }, tOld: { value: null }, uOld: { value: 0 } },
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.material);
  }

  setSize(width: number, height: number) {
    this.targets.forEach((t) => t.setSize(width, height));
    this.fresh = true;
  }

  /** Start again from the next frame (after a pause, the old image is stale). */
  reset() {
    this.fresh = true;
  }

  /** Blend `input` into the kept image; returns the result. */
  blend(renderer: WebGLRenderer, input: Texture, dt: number): WebGLRenderTarget {
    const out = this.targets[this.index];
    const old = this.targets[1 - this.index];
    this.material.uniforms.tNew.value = input;
    this.material.uniforms.tOld.value = old.texture;
    this.material.uniforms.uOld.value = this.fresh ? 0 : shutter(dt);
    renderer.setRenderTarget(out);
    this.quad.render(renderer);
    this.index = 1 - this.index;
    this.fresh = false;
    return out;
  }

  dispose() {
    this.targets.forEach((t) => t.dispose());
    this.material.dispose();
    this.quad.dispose();
  }
}

/** The same, as a pass for an EffectComposer (place it after the RenderPass). */
export class MotionBlurPass extends Pass {
  private readonly blender = new MotionBlender();
  private readonly copy: ShaderMaterial;
  private readonly quad: FullScreenQuad;

  constructor() {
    super();
    this.copy = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        varying vec2 vUv;
        void main() { gl_FragColor = texture2D(tDiffuse, vUv); }
      `,
      uniforms: { tDiffuse: { value: null } },
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.copy);
  }

  setSize(width: number, height: number) {
    this.blender.setSize(width, height);
  }

  render(renderer: WebGLRenderer, writeBuffer: WebGLRenderTarget, readBuffer: WebGLRenderTarget, deltaTime: number) {
    // A long gap (the scene was off screen): start clean rather than smear the old frame in.
    if (deltaTime > 0.25) this.blender.reset();
    const result = this.blender.blend(renderer, readBuffer.texture, deltaTime);
    this.copy.uniforms.tDiffuse.value = result.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose() {
    this.blender.dispose();
    this.copy.dispose();
    this.quad.dispose();
  }
}
