import { Vector2 } from "three";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

/**
 * A soft glow on the brightest highlights only. The scenes render in HDR,
 * and chrome reflects the studio's lights at many times white. Three's bloom
 * passes every pixel over its threshold into the blur at full value, so whole
 * chrome surfaces glow and on a desktop GPU the sculpture disappears in a
 * white haze. Here only the excess over `threshold` enters the blur, capped
 * at `cap`: small, bright glints glow, broad surfaces do not. The image itself
 * is untouched.
 */
export function createGlow(strength: number, radius: number, threshold: number, cap = 0.22) {
  const pass = new UnrealBloomPass(new Vector2(256, 256), strength, radius, threshold);
  const material = pass.materialHighPassFilter;
  const main = material.fragmentShader.indexOf("void main()");
  if (main < 0) throw new Error("createGlow: bloom shader changed");
  material.fragmentShader = `${material.fragmentShader.slice(0, main)}
void main() {
  vec3 texel = texture2D( tDiffuse, vUv ).rgb;
  gl_FragColor = vec4( min( max( texel - vec3( luminosityThreshold ), 0.0 ), vec3( ${cap.toFixed(3)} ) ), 1.0 );
}`;
  material.needsUpdate = true;
  return pass;
}
