import { BoxGeometry, type BufferGeometry, CapsuleGeometry, CylinderGeometry, Path, Shape, SphereGeometry, TorusGeometry } from "three";
import type { ObjectKind } from "../objects-map";
import { bevel, bubbleShape, hole, merge, type Part, roundedRect, slab } from "./shared";

/**
 * The services' objects. Each comes in four parts, one per delivery step: the
 * service page takes the object apart as its "How it works" is read.
 */

function gear(teeth: number, outer: number, inner: number, bore: number, depth: number): BufferGeometry {
  const s = new Shape();
  const w = (Math.PI * 2) / teeth;
  for (let t = 0; t < teeth; t += 1) {
    const a = t * w;
    const at = (r: number, f: number) => [Math.cos(a + f * w) * r, Math.sin(a + f * w) * r] as const;
    const pts = [at(inner, 0), at(outer, 0.18), at(outer, 0.48), at(inner, 0.66)];
    pts.forEach(([x, y], k) => (t === 0 && k === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  }
  s.closePath();
  s.holes.push(new Path().absarc(0, 0, bore, 0, Math.PI * 2, true));
  return slab(s, depth, { ...bevel, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
}

export const SERVICE_PARTS: Partial<Record<ObjectKind, () => Part[]>> = {
  // Websites: a screen on a stand, its page in front.
  screen: () => {
    const frame = roundedRect(1, 0.66, 0.06);
    frame.holes.push(hole(roundedRect(0.88, 0.54, 0.03)));
    const lines = [
      [0, 0.15, 0.7, 0.07],
      [-0.17, 0.01, 0.36, 0.04],
      [-0.17, -0.07, 0.36, 0.04],
      [0.21, -0.04, 0.26, 0.17],
    ].map(([x, y, w, h]) => {
      const bar = new BoxGeometry(w, h, 0.025);
      bar.translate(x, y + 0.12, 0.035);
      return bar;
    });
    const panel = new BoxGeometry(0.86, 0.52, 0.02);
    panel.translate(0, 0.12, 0.005);
    const neck = new CylinderGeometry(0.035, 0.05, 0.2, 16);
    neck.translate(0, -0.31, -0.02);
    const base = new CylinderGeometry(0.2, 0.22, 0.035, 40);
    base.scale(1, 1, 0.55);
    base.translate(0, -0.42, -0.02);
    const frameG = slab(frame, 0.05);
    frameG.translate(0, 0.12, 0);
    return [
      { geometry: base, dir: [0, -1, 0.4] },
      { geometry: neck, dir: [0, -0.4, -1] },
      { geometry: frameG, dir: [0, 0.5, -1] },
      { geometry: merge([panel, ...lines]), dir: [0, 0.2, 1] },
    ];
  },
  // Chatbots: a question, the answer and the dots of one being typed.
  chat: () => {
    const big = bubbleShape(0.78, 0.48);
    const body = slab(big.body, 0.09);
    body.translate(-0.1, 0.12, 0);
    const tail = slab(big.tail, 0.09);
    tail.translate(-0.1, 0.12, 0);
    const dots = [-0.18, 0, 0.18].map((x) => {
      const dot = new SphereGeometry(0.05, 20, 14);
      dot.translate(x - 0.1, 0.12, 0.07);
      return dot;
    });
    const small = bubbleShape(0.46, 0.28);
    const reply = merge([slab(small.body, 0.07), slab(small.tail, 0.07)]);
    reply.rotateY(Math.PI);
    reply.translate(0.3, -0.32, -0.05);
    return [
      { geometry: body, dir: [-0.6, 0.8, 0] },
      { geometry: tail, dir: [-1, -0.5, 0.3] },
      { geometry: merge(dots), dir: [0, 0.2, 1] },
      { geometry: reply, dir: [1, -0.6, -0.3] },
    ];
  },
  // Automation: three gears turning each other, on a plate.
  gears: () => {
    const a = gear(12, 0.3, 0.25, 0.08, 0.07);
    a.translate(-0.16, 0.06, 0.02);
    const b = gear(8, 0.2, 0.155, 0.05, 0.07);
    b.translate(0.29, 0.21, 0.02);
    const c = gear(7, 0.15, 0.11, 0.04, 0.07);
    c.translate(0.18, -0.24, 0.02);
    const plate = slab(roundedRect(1.02, 0.86, 0.12, 0.04, -0.01), 0.03);
    plate.translate(0, 0, -0.06);
    return [
      { geometry: plate, dir: [0, 0, -1] },
      { geometry: a, dir: [-1, 0.1, 0.4] },
      { geometry: b, dir: [0.7, 0.7, 0.4] },
      { geometry: c, dir: [0.6, -0.8, 0.4] },
    ];
  },
  // Software: </>, and the cursor.
  code: () => {
    const chevron = (dir: 1 | -1) => {
      const s = new Shape();
      const p = (x: number, y: number) => [x * dir, y] as const;
      [p(0.12, 0.3), p(-0.18, 0), p(0.12, -0.3), p(0.2, -0.22), p(-0.02, 0), p(0.2, 0.22)].forEach(([x, y], k) =>
        k ? s.lineTo(x, y) : s.moveTo(x, y),
      );
      s.closePath();
      return slab(s, 0.09);
    };
    const left = chevron(1);
    left.translate(-0.33, 0, 0);
    const right = chevron(-1);
    right.translate(0.33, 0, 0);
    const slash = slab(roundedRect(0.08, 0.7, 0.03), 0.09);
    slash.rotateZ(-0.36);
    const cursor = new BoxGeometry(0.22, 0.06, 0.09);
    cursor.translate(0.42, -0.4, 0);
    return [
      { geometry: left, dir: [-1, 0, 0.2] },
      { geometry: slash, dir: [0, 1, 0.5] },
      { geometry: right, dir: [1, 0, 0.2] },
      { geometry: cursor, dir: [0.6, -0.8, 0.4] },
    ];
  },
  // Search: a lens over rising results.
  lens: () => {
    const ring = new TorusGeometry(0.3, 0.05, 18, 64);
    ring.translate(-0.08, 0.08, 0);
    const handle = new CapsuleGeometry(0.05, 0.34, 8, 16);
    handle.rotateZ(Math.PI / 4);
    handle.translate(0.24, -0.25, 0);
    const bars = [0.1, 0.18, 0.27].map((h, k) => {
      const bar = new BoxGeometry(0.08, h, 0.06);
      bar.translate(-0.2 + k * 0.12, -0.06 + h / 2, -0.02);
      return bar;
    });
    const glass = new CylinderGeometry(0.27, 0.27, 0.012, 64);
    glass.rotateX(Math.PI / 2);
    glass.translate(-0.08, 0.08, 0.04);
    return [
      { geometry: merge(bars), dir: [0, 0, -1] },
      { geometry: ring, dir: [-0.6, 0.6, 0.4] },
      { geometry: handle, dir: [1, -1, 0] },
      { geometry: glass, dir: [0, 0.2, 1] },
    ];
  },
  // Architectures: four layers, held apart by pins.
  layers: () =>
    [0, 1, 2, 3].map((k) => {
      const plate = slab(roundedRect(0.8 - k * 0.08, 0.8 - k * 0.08, 0.1), 0.06);
      plate.rotateX(-Math.PI / 2);
      const pins = [-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => {
          const pin = new CylinderGeometry(0.018, 0.018, 0.14, 10);
          pin.translate(sx * (0.3 - k * 0.04), 0.07, sz * (0.3 - k * 0.04));
          return pin;
        }),
      );
      const layer = k < 3 ? merge([plate, ...pins]) : plate;
      layer.translate(0, k * 0.16, 0);
      return { geometry: layer, dir: [0, k - 1.5, 0] as [number, number, number] };
    }),
};
