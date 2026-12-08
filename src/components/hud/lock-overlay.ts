/**
 * The tracking overlay shared by the home page story and the guides tower:
 * corner brackets that chase a target on screen, live coordinates on its
 * corners, a dashed orbit round it, and optionally a leader line to a card.
 * It builds its own elements inside `container` (styles in hud.css).
 */

export type LockInput = {
  /** Changes when the overlay moves to a new target: it re-acquires. */
  id: number;
  corners: [number, number][];
  bounds: [number, number][];
  center: [number, number];
};

const SVG = "http://www.w3.org/2000/svg";

export function createLockOverlay(
  container: HTMLElement,
  {
    pad = 14,
    coordsFrom = 0,
  }: {
    pad?: number;
    /** The coordinates show only while the brackets are at least this wide: on a small target they pile up. */
    coordsFrom?: number;
  } = {},
) {
  const root = document.createElement("div");
  root.className = "hud";
  root.setAttribute("aria-hidden", "true");

  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "hud-svg");
  const orbit = document.createElementNS(SVG, "circle");
  orbit.setAttribute("class", "hud-orbit");
  const leader = document.createElementNS(SVG, "line");
  leader.setAttribute("class", "hud-leader");
  svg.append(orbit, leader);

  const lock = document.createElement("div");
  lock.className = "hud-lock";
  for (let i = 0; i < 4; i++) lock.append(document.createElement("i"));

  const coords = [0, 1, 2].map(() => {
    const c = document.createElement("span");
    c.className = "hud-coord";
    const text = document.createElement("span");
    c.append(text);
    return { c, text };
  });

  root.append(svg, lock, ...coords.map((x) => x.c));
  container.append(root);

  let current = Number.NaN;
  let shown = false;
  const box = { x0: 0, y0: 0, x1: 0, y1: 0 };

  return {
    /**
     * Move the overlay towards `target`. `leaderFrom` is a point (in the
     * container's pixels) to draw a leader from, or null for none.
     */
    update(
      target: LockInput,
      dt: number,
      time: number,
      { reduce = false, leaderFrom = null }: { reduce?: boolean; leaderFrom?: [number, number] | null } = {},
    ) {
      const xs = target.bounds.map((b) => b[0]);
      const ys = target.bounds.map((b) => b[1]);
      const goal = {
        x0: Math.min(...xs) - pad,
        y0: Math.min(...ys) - pad,
        x1: Math.max(...xs) + pad,
        y1: Math.max(...ys) + pad,
      };
      if (target.id !== current) {
        // Acquire: the brackets open wide, then close on the new target.
        if (shown && !reduce) {
          const w = box.x1 - box.x0;
          const h = box.y1 - box.y0;
          Object.assign(box, { x0: box.x0 - w * 0.4, y0: box.y0 - h * 0.4, x1: box.x1 + w * 0.4, y1: box.y1 + h * 0.4 });
        }
        current = target.id;
      }
      const k = !shown || reduce ? 1 : 1 - Math.exp(-11 * dt);
      box.x0 += (goal.x0 - box.x0) * k;
      box.y0 += (goal.y0 - box.y0) * k;
      box.x1 += (goal.x1 - box.x1) * k;
      box.y1 += (goal.y1 - box.y1) * k;
      lock.style.transform = `translate(${box.x0.toFixed(1)}px, ${box.y0.toFixed(1)}px)`;
      lock.style.width = `${(box.x1 - box.x0).toFixed(1)}px`;
      lock.style.height = `${(box.y1 - box.y0).toFixed(1)}px`;

      const width = container.clientWidth;
      const roomy = goal.x1 - goal.x0 >= coordsFrom;
      coords.forEach(({ c, text }, i) => {
        const point = roomy ? target.corners[i] : undefined;
        c.style.display = point ? "" : "none";
        if (!point) return;
        const [x, y] = point;
        c.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        text.textContent = `x: ${Math.round(x)}  y: ${Math.round(y)}`;
        // Near the right edge the label goes on the other side of its marker.
        c.classList.toggle("is-flip", x > width - 140);
      });

      const [cx, cy] = target.center;
      const radius = Math.max(box.x1 - box.x0, box.y1 - box.y0) * 0.72;
      orbit.setAttribute("cx", cx.toFixed(1));
      orbit.setAttribute("cy", cy.toFixed(1));
      orbit.setAttribute("r", Math.max(0, radius).toFixed(1));
      orbit.style.strokeDashoffset = reduce ? "0" : (-time * 14).toFixed(1);

      if (leaderFrom) {
        const [ax, ay] = leaderFrom;
        const bx = Math.abs(ax - box.x0) < Math.abs(ax - box.x1) ? box.x0 : box.x1;
        const by = ay > box.y1 ? box.y1 : box.y0;
        leader.setAttribute("x1", ax.toFixed(1));
        leader.setAttribute("y1", ay.toFixed(1));
        leader.setAttribute("x2", bx.toFixed(1));
        leader.setAttribute("y2", by.toFixed(1));
        leader.style.display = "";
      } else {
        leader.style.display = "none";
      }

      if (!shown) {
        shown = true;
        root.classList.add("is-on");
      }
    },
    /** Take the overlay off screen; the next update acquires its target afresh. */
    hide() {
      shown = false;
      current = Number.NaN;
      root.classList.remove("is-on");
    },
    destroy() {
      root.remove();
    },
  };
}
