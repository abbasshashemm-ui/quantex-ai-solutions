/** Decides, in the browser, whether the chrome scene should run here. */

/** Renderer names that mean the GPU is not doing the work. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/**
 * True only for real, hardware-accelerated WebGL. Software rendering can run
 * the scene, but so slowly that scrolling stutters, so those browsers keep the
 * still image. `?gl=1` forces the scene, for testing.
 */
export function canRunScene(): boolean {
  if (new URLSearchParams(window.location.search).get("gl") === "1") return true;
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !SOFTWARE_RENDERER.test(name);
  } catch {
    return false;
  }
}

/**
 * `?steady=1`: never lower the resolution when frames run slow. For checking
 * the scenes under software rendering, where every frame is slow and the
 * picture would otherwise be judged at its lowest quality.
 */
export function steadyResolution(): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("steady") === "1";
}

/** Real depth of field costs a second render; phones with few cores skip it. */
export function canAffordDepthOfField(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (nav.hardwareConcurrency ?? 8) > 4 && (nav.deviceMemory ?? 8) > 4;
}
