import { type BufferGeometry, CatmullRomCurve3, CylinderGeometry, Group, Mesh, PerspectiveCamera, Quaternion, Scene, TubeGeometry, Vector3 } from "three";
import { cue } from "@/components/sound/sound";
import { edge, roundedRect, slab } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * The automation page's line, drawn to the pixel over the page's own: the
 * route an order takes through a business, stop by stop. What has been walked
 * of it is a chrome rail, a stop that runs itself is a chrome gate, and an
 * order is a chrome ticket that travels along it. The page says where
 * everything is (see RunState); this draws it, and moves the orders between
 * the places they are given.
 */
export type RunState = {
  /** Where each stop is along the view's middle, in CSS pixels from its left. */
  stops: number[];
  /** How far the route has been walked, in stops (-1: not at all; 5: to the last of six). */
  rail: number;
  /** Which stops have a gate: the ones that run themselves. */
  gates: boolean[];
  /** The orders on the line, and where each is, in stops (2.5 is half way from the third stop to the fourth). */
  orders: { id: number; at: number }[];
};

export type RunView = View & { set: (state: RunState) => void };

/** How fast an order travels, in stops a second. The page's own timing follows it (see RunLine). */
export const SPEED = 2.6;

/** How far away the view is seen from, in pixels: far enough that every gate along the line is seen from the same side. */
const DISTANCE = 6000;
const DEG = 180 / Math.PI;
/** A gate, in CSS pixels: how high and how deep its opening is, and how thick its bar. */
const GATE = { high: 84, deep: 52, bar: 4.2 };
/** An order: a ticket this wide and high. */
const TICKET = { wide: 38, high: 25 };
/** How far a gate is turned towards the viewer, so the order is seen to pass through it, and how far everything is tipped. */
const TURN = 0.5;
const TIP = 0.16;
/** The stops are at least this far apart, in pixels, where everything is drawn full size: closer than that, it is all drawn smaller by as much. */
const ROOM = 100;

/** A gate: a ring of round bar standing across the line (which is x), a rounded rectangle up and deep. */
function gateGeometry(): BufferGeometry {
  const outline = roundedRect(GATE.deep, GATE.high, 9).getSpacedPoints(96).slice(0, -1);
  const path = new CatmullRomCurve3(
    outline.map((point) => new Vector3(0, point.y, point.x)),
    true,
  );
  return new TubeGeometry(path, 192, GATE.bar, 12, true);
}

/** A length of the rail one pixel long, lying along x from the origin. */
function railGeometry(): BufferGeometry {
  const made = new CylinderGeometry(1.7, 1.7, 1, 12, 1, true);
  made.rotateZ(-Math.PI / 2);
  made.translate(0.5, 0, 0);
  return made;
}

export function runView(): ViewFactory {
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(2, 1, DISTANCE - 500, DISTANCE + 500);
    camera.position.set(0, 0, DISTANCE);
    const chrome = tools.chrome();

    const gateShape = gateGeometry();
    const ticketShape = slab(roundedRect(TICKET.wide, TICKET.high, 5), 3, edge("round", 2.2));
    const railShape = railGeometry();

    const gates = Array.from({ length: 6 }, () => {
      const mesh = new Mesh(gateShape, chrome);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, fitted: 0 };
    });
    const rail = new Mesh(railShape, chrome);
    rail.visible = false;
    scene.add(rail);
    let walked = -1;

    /** An order on the line: where it is, in stops, and how much of it there is (it grows in and shrinks away). */
    type Ticket = { group: Group; at: number; there: number; leaving: boolean };
    const tickets = new Map<number, Ticket>();

    let want: RunState = { stops: [], rail: -1, gates: [], orders: [] };
    let fresh = true;

    const stand = new Quaternion();
    const turn = new Quaternion();
    const tip = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), TIP);
    const Y = new Vector3(0, 1, 0);

    const update: View["update"] = ({ dt, width, height, calm }) => {
      // One unit of the scene is one CSS pixel.
      camera.fov = 2 * Math.atan(height / 2 / DISTANCE) * DEG;

      const { stops } = want;
      if (stops.length < 2) {
        scene.visible = false;
        return;
      }
      scene.visible = true;
      const snap = calm || fresh;
      const size = Math.min(1, Math.abs(stops[1] - stops[0]) / ROOM);
      const last = stops.length - 1;
      /** Where a place on the line is along the view, in pixels: between two stops, or before the first or past the last. */
      const along = (at: number) => {
        const i = Math.max(0, Math.min(last - 1, Math.floor(at)));
        return stops[i] + (stops[i + 1] - stops[i]) * (at - i);
      };
      const place = (at: number, to: Vector3) => to.set(along(at) - width / 2, 0, 0);
      // The way the line runs on the screen: to the right, or to the left on a page read that way.
      const forward = Math.sign(stops[last] - stops[0]) || 1;

      // Everything stands across the line, turned a little towards the viewer and tipped.
      turn.setFromAxisAngle(Y, TURN * forward);
      stand.copy(tip).multiply(turn);

      gates.forEach((gate, i) => {
        const target = want.gates[i] ? 1 : 0;
        const before = gate.fitted;
        gate.fitted = snap ? target : gate.fitted + (target - gate.fitted) * (1 - Math.exp(-7 * dt));
        if (Math.abs(target - gate.fitted) < 0.004) gate.fitted = target;
        if (!fresh && before < 1 && gate.fitted === 1) cue("tick");
        gate.mesh.visible = gate.fitted > 0.004 && i <= last;
        if (!gate.mesh.visible) return;
        place(i, gate.mesh.position);
        gate.mesh.quaternion.copy(stand);
        gate.mesh.scale.setScalar(size * (0.55 + 0.45 * gate.fitted));
        // A gate being fitted comes down on to the line.
        gate.mesh.position.y += (1 - gate.fitted) * 46 * size;
      });

      walked = snap ? want.rail : walked + Math.sign(want.rail - walked) * Math.min(Math.abs(want.rail - walked), SPEED * dt);
      rail.visible = walked > 0.01;
      if (rail.visible) {
        place(0, rail.position);
        rail.scale.set(along(walked) - along(0), 1, 1);
      }

      const listed = new Set<number>();
      for (const order of want.orders) {
        listed.add(order.id);
        let ticket = tickets.get(order.id);
        if (!ticket) {
          const group = new Group();
          group.add(new Mesh(ticketShape, chrome));
          scene.add(group);
          ticket = { group, at: order.at, there: snap ? 1 : 0, leaving: false };
          tickets.set(order.id, ticket);
        }
        ticket.leaving = false;
        ticket.at = snap ? order.at : ticket.at + Math.sign(order.at - ticket.at) * Math.min(Math.abs(order.at - ticket.at), SPEED * dt);
      }
      for (const [id, ticket] of tickets) {
        if (!listed.has(id)) ticket.leaving = true;
        const target = ticket.leaving ? 0 : 1;
        ticket.there = snap ? target : ticket.there + (target - ticket.there) * (1 - Math.exp(-9 * dt));
        if (ticket.leaving && ticket.there < 0.02) {
          scene.remove(ticket.group);
          tickets.delete(id);
          continue;
        }
        place(ticket.at, ticket.group.position);
        ticket.group.quaternion.copy(stand);
        ticket.group.scale.setScalar(size * Math.max(0.001, ticket.there));
      }
      fresh = false;
    };

    return {
      scene,
      camera,
      update,
      studio: [0.2, 0.5],
      set: (state) => {
        want = state;
      },
      dispose: () => {
        for (const geometry of [gateShape, ticketShape, railShape]) geometry.dispose();
        chrome.dispose();
      },
    } satisfies RunView;
  };
}
