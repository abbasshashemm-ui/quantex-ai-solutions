import type { Camera, Object3D, WebGLRenderer } from "three";

/**
 * Ends the current task, so the browser can paint and take input before the
 * next step of a scene's start-up. `scheduler.yield` where there is one;
 * elsewhere a message, which no browser holds back the way it does nested timers.
 */
export function nextTask(): Promise<void> {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (scheduler?.yield) return scheduler.yield();
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(0);
  });
}

/**
 * Compiles a scene's shaders before its first frame. Where the GPU driver can
 * compile in the background (KHR_parallel_shader_compile) the page keeps
 * running meanwhile; elsewhere the compile is at least its own task, apart
 * from the scene's build and its first frame.
 */
export async function warmUp(renderer: WebGLRenderer, scene: Object3D, camera: Camera): Promise<void> {
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    // The first frame compiles whatever is left.
  }
}
