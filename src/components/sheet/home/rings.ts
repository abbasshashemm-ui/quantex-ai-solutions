import { buildRingSpecs } from "@/components/hero/ring-math";

export type Pt = readonly [number, number];

/** The mark's 17 triangles as plain corner points (outer ring first), y up. */
export function ringTriangles(): Pt[][] {
  const unit: Pt[] = [90, -30, -150].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return [Math.cos(a), Math.sin(a)] as const;
  });
  return buildRingSpecs().map(({ scale, rotation }) => {
    const c = Math.cos(rotation);
    const s = Math.sin(rotation);
    return unit.map(([x, y]) => [round((x * c - y * s) * scale), round((x * s + y * c) * scale)] as const);
  });
}

function round(n: number) {
  return Math.round(n * 10000) / 10000;
}

/** An SVG path for a triangle, flipping y so the apex points up on screen. */
export function flatPath(tri: Pt[]): string {
  return `M${tri.map(([x, y]) => `${x} ${-y}`).join("L")}Z`;
}
