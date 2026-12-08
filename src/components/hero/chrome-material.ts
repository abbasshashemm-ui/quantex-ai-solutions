import {
  Color,
  type ColorRepresentation,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Scene,
  type Texture,
} from "three";

/**
 * The site's finishes. Each takes the studio (the texture from
 * `createStudioEnvironment`) as the material's own environment map, which is
 * what makes `shine` (envMapIntensity) apply: a material lit through
 * `scene.environment` alone has its intensity replaced by the scene's.
 *
 * A material with its own map ignores `scene.environmentRotation`, so a scene
 * that turns the studio does it with `turnStudio`.
 */

/** Mirror polish. Much above 0.08 the reflections go soft and the metal reads as satin. */
export const POLISH = 0.06;

/** How brightly a finish reflects the studio: 1 at rest. */
export const SHINE = {
  /** Out of focus, or behind what is being shown. */
  dim: 0.6,
  rest: 1,
  /** In focus, hovered, lit. Higher washes the mid-tones out. */
  lit: 1.25,
} as const;

export type Finish = {
  color?: ColorRepresentation;
  roughness?: number;
  /** envMapIntensity: see SHINE. */
  shine?: number;
};

/** Polished chrome: the one finish every chrome object on the site shares. */
export function chromeMaterial(studio: Texture, { color = "#ffffff", roughness = POLISH, shine = SHINE.rest }: Finish = {}) {
  return new MeshStandardMaterial({ color, metalness: 1, roughness, envMap: studio, envMapIntensity: shine });
}

/** Gunmetal: dark brushed steel, for the faces and parts that sit back from the chrome. */
export function gunmetalMaterial(studio: Texture, finish: Finish = {}) {
  return chromeMaterial(studio, { color: "#6e6e6e", roughness: 0.16, ...finish });
}

/** Black chrome: a dark mirror. For accents; a whole object in it sinks into the page. */
export function blackChromeMaterial(studio: Texture, finish: Finish = {}) {
  return chromeMaterial(studio, { color: "#3a3a3a", roughness: 0.1, ...finish });
}

/** Ink: the dark parts that are not metal (slots, pads, lettering, paper backs). */
export function inkMaterial(studio: Texture, { color = "#141414", roughness = 0.5, shine = SHINE.rest }: Finish = {}) {
  return new MeshStandardMaterial({ color, metalness: 0, roughness, envMap: studio, envMapIntensity: shine });
}

/**
 * Smoked glass. With `transmission` what lies behind is seen darkened through
 * the glass, at the cost of a second pass over the scene; without it, a dark
 * see-through stand-in with the same polished coat, for devices (and shared
 * canvases) that cannot afford the pass.
 */
export function smokedGlassMaterial(studio: Texture, { transmission = true, shine = SHINE.rest }: { transmission?: boolean; shine?: number } = {}) {
  return transmission
    ? new MeshPhysicalMaterial({
        color: "#c8c8c8",
        metalness: 0,
        roughness: 0.12,
        transmission: 1,
        thickness: 0.3,
        ior: 1.5,
        attenuationColor: new Color("#2e2e2e"),
        attenuationDistance: 0.32,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        envMap: studio,
        envMapIntensity: shine,
      })
    : new MeshPhysicalMaterial({
        color: "#1c1c1c",
        metalness: 0.1,
        roughness: 0.1,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        envMap: studio,
        envMapIntensity: shine,
      });
}

const turn = (material: Material, scene: Scene) => {
  const lit = material as MeshStandardMaterial;
  if (lit.envMap) lit.envMapRotation.copy(scene.environmentRotation);
};

/**
 * Turns the studio about x then y (radians) for everything in the scene: the
 * scene's own environment, and every material that carries the studio itself.
 * Call it each frame the turn changes, after the scene's objects are in place.
 */
export function turnStudio(scene: Scene, x: number, y: number, z = 0) {
  scene.environmentRotation.set(x, y, z, "XYZ");
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const material = object.material as Material | Material[];
    if (Array.isArray(material)) for (const m of material) turn(m, scene);
    else turn(material, scene);
  });
}
