/** Decides, in the browser, whether the chrome scene should run here. */

/** Renderer names that mean the GPU is not doing the work. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** The answer for this page load: asking costs a context, and it does not change. */
let hardware: boolean | undefined;

/**
 * True only for real, hardware-accelerated WebGL. Software rendering can run
 * the scene, but so slowly that scrolling stutters, so those browsers keep the
 * still image. A context asked for with `failIfMajorPerformanceCaveat` is
 * refused where it would be drawn in software, which catches the browsers
 * that hide the renderer's name; where one is given, the name tells.
 * `?gl=1` forces the scene, for testing.
 */
export function canRunScene(): boolean {
  if (new URLSearchParams(window.location.search).get("gl") === "1") return true;
  if (hardware !== undefined) return hardware;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const options = { failIfMajorPerformanceCaveat: true };
    const gl = (canvas.getContext("webgl2", options) ?? canvas.getContext("webgl", options)) as WebGLRenderingContext | null;
    if (!gl) {
      hardware = false;
      return hardware;
    }
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    hardware = !SOFTWARE_RENDERER.test(name);
  } catch {
    hardware = false;
  }
  return hardware;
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
