import {
  type BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  CubicBezierCurve3,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  Scene,
  TubeGeometry,
  Vector3,
} from "three";
import { gunmetalMaterial, inkMaterial } from "@/components/hero/chrome-material";
import { cue } from "@/components/sound/sound";
import { CARD_X, COUNTER, HANG_X, SOCKET_NAMES, SOCKETS, type Socket } from "./board-layout";
import { edge, hole, lathe, merge, roundedRect, slab, type Point } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * The assistants page's switchboard: one chrome panel with a brushed steel
 * face, and on it everything an assistant is made of. Two lines come in (the
 * website and WhatsApp), three sockets are what the business knows, one
 * socket is capped (what it does not answer), a larger one is a person, a
 * counter keeps the record, a card that lifts out of the top is how what it
 * knows is updated, and three lines go out to the business's own tools.
 *
 * A single cord runs from the website's line. Its free plug hangs beside the
 * board until a question is asked, then goes into the socket that answers it.
 * The board is drawn the way the page reads: the lines in are on the side a
 * line of text starts from.
 */

/** The board's face, across and up, and how deep it is. */
const WIDE = 2.5;
const HIGH = 1.24;
const DEEP = 0.1;
const WALL = 0.06;
/** How far the face is in front of the board's middle: set back from the rim. */
const FACE = 0.02;

const RADIUS = 0.09;
const PERSON = 0.125;
const COLLAR = 0.02;

/** The card: over the three sockets for what the business knows. It stands this far out of the top at rest, and that much more lifted. */
const CARD = { x: CARD_X, wide: 0.6, high: 0.6, proud: 0.13, lift: 0.18 };

/** A plug, from the tip of its pin to where the cord leaves it: the pin and its flange, then the grip. */
const PLUG: Point[] = [
  [0, 0],
  [0.012, 0],
  [0.014, 0.08],
  [0.042, 0.08],
  [0.042, 0.098],
  [0.034, 0.104],
  [0.034, 0.112],
  [0, 0.112],
];
const GRIP: Point[] = [
  [0, 0.11],
  [0.03, 0.11],
  [0.03, 0.2],
  [0.018, 0.25],
  [0, 0.25],
];
const PIN = 0.08;
const PLUG_LENGTH = 0.25;
/** How far out the pin's tip is with the plug home in a socket, and with it drawn clear of one. */
const HOME = FACE + COLLAR - PIN;
const CLEAR = FACE + COLLAR + 0.05;

const FOV = 11;
/** How the board is seen: across the top of a narrow page, or beside the conversation on a wide one. Degrees round and over, and the room left round it in pixels. */
const SEEN = {
  band: { yaw: 9, pitch: 5, room: 12 },
  side: { yaw: 20, pitch: 8, room: 28 },
};
export type BoardLayout = keyof typeof SEEN;
export type { Socket };

export type BoardMarks = {
  /** One unit of the board's face, in CSS pixels. */
  unit: number;
  /** Where each label goes, in CSS pixels across and down the screen. */
  at: Record<Socket | "counter" | "record" | "card", { x: number; y: number }>;
};

export type BoardView = View & {
  setLayout: (layout: BoardLayout) => void;
  /** Where the cord's free plug belongs: a socket, or hanging beside the board. `now` puts it there without the journey. */
  plug: (socket: Socket | null, now?: boolean) => void;
  /** Whether the card is lifted out of the board. */
  setCard: (out: boolean, now?: boolean) => void;
  /** An answer is being written: the socket the cord is in burns brighter. */
  setBusy: (on: boolean) => void;
  /** Called when the labels' places change. */
  onMarks: (fn: ((marks: BoardMarks) => void) | null) => void;
  /** Called when the plug goes home in a socket, and with null when it leaves one. */
  onSeat: (fn: ((socket: Socket | null) => void) | null) => void;
};

type Leg = {
  from: Vector3;
  to: Vector3;
  turnFrom: Quaternion;
  turnTo: Quaternion;
  time: number;
  /** How far the plug swings out towards the reader on the way. */
  arc: number;
  ease: (t: number) => number;
  /** The socket the plug is home in when this leg ends. */
  seat?: Socket;
};

const inOut = (t: number) => t * t * (3 - 2 * t);
const out = (t: number) => 1 - (1 - t) ** 3;
const into = (t: number) => t * t;

/** A turned profile, pointing out of the face. */
const turned = (profile: Point[], segments = 40) => lathe(profile, segments).rotateX(Math.PI / 2);

/** Fine streaks along the board, for the brushed face: lighter is rougher and higher. */
function brushed() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#b4b4b4";
    ctx.fillRect(0, 0, 512, 512);
    // The same streaks every time, from a small generator of its own.
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 2600; i += 1) {
      const y = random() * 512;
      const x = random() * 512;
      const length = 60 + random() * 320;
      const shade = Math.round(120 + random() * 135);
      ctx.fillStyle = `rgb(${shade} ${shade} ${shade} / ${(0.12 + random() * 0.3).toFixed(2)})`;
      const height = random() < 0.85 ? 1 : 2;
      ctx.fillRect(x, y, length, height);
      // Streaks that run off one side come back on the other, so the pattern repeats without a seam.
      if (x + length > 512) ctx.fillRect(x - 512, y, length, height);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(2, 1);
  texture.anisotropy = 8;
  return texture;
}

export function boardView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  const way = rtl ? -1 : 1;
  const spot = (name: Socket): Point => [SOCKETS[name][0] * way, SOCKETS[name][1]];

  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 1, 200);
    const board = new Group();
    scene.add(board);

    const chrome = tools.chrome();
    const lit = tools.chrome();
    lit.emissive.set(0xffffff);
    lit.emissiveIntensity = 0;
    const satin = tools.chrome({ roughness: 0.42 });
    // The collars are a darker chrome than the rim, so the one the cord is in is the bright one.
    const dim = tools.chrome({ color: "#8c8c8c" });
    const streaks = brushed();
    const steel = new MeshStandardMaterial({
      color: "#787878",
      metalness: 1,
      roughness: 0.46,
      roughnessMap: streaks,
      bumpMap: streaks,
      bumpScale: 0.35,
      envMap: tools.environment,
      envMapIntensity: 1.1,
    });
    const black = inkMaterial(tools.environment, { color: "#0b0b0b", roughness: 0.45 });
    const rubber = inkMaterial(tools.environment, { color: "#1a1a1a", roughness: 0.35 });
    const grip = gunmetalMaterial(tools.environment, { color: "#4a4a4a", roughness: 0.3 });
    const made: BufferGeometry[] = [];
    const add = (geometry: BufferGeometry, material: MeshStandardMaterial, to: Group = board) => {
      made.push(geometry);
      const mesh = new Mesh(geometry, material);
      to.add(mesh);
      return mesh;
    };
    const flat = { bevelEnabled: false };

    // ——— The panel: a rim, a back, and the brushed face set back in the rim ———
    const rim = roundedRect(WIDE, HIGH, 0.09);
    rim.holes.push(hole(roundedRect(WIDE - WALL * 2, HIGH - WALL * 2, 0.05)));
    add(
      merge([slab(rim, DEEP - 0.03, edge("round", 0.015)), slab(roundedRect(WIDE - 0.03, HIGH - 0.03, 0.08), 0.012, flat).translate(0, 0, -DEEP / 2 + 0.012)]),
      chrome,
    );
    // A little larger than the opening: its corners are inside the rim.
    add(new PlaneGeometry(WIDE - WALL * 2 + 0.02, HIGH - WALL * 2 + 0.02).translate(0, 0, FACE), steel);

    // Hairlines between the lines in, what it knows, the handover and the lines out.
    add(merge([-0.63, 0, 0.63].map((x) => slab(roundedRect(0.008, HIGH - WALL * 2 - 0.16, 0, x, 0), 0.003, flat).translate(0, 0, FACE + 0.0015))), chrome);

    // ——— The sockets: a collar on the face and the hole in it ———
    const collar = (r: number): Point[] => [
      [r * 0.52, 0],
      [r * 0.52, COLLAR * 0.6],
      [r * 0.62, COLLAR],
      [r * 0.88, COLLAR],
      [r, COLLAR * 0.5],
      [r, 0],
    ];
    const rings = {} as Record<Socket, Mesh>;
    const holes: BufferGeometry[] = [];
    for (const name of SOCKET_NAMES) {
      const [x, y] = spot(name);
      const r = name === "person" ? PERSON : RADIUS;
      const ring = turned(collar(r));
      // The one for a person is larger, with a second ring round it.
      const whole =
        name === "person"
          ? merge([
              ring,
              turned([
                [0.165, 0],
                [0.165, 0.008],
                [0.18, 0.008],
                [0.18, 0],
              ]),
            ])
          : ring;
      rings[name] = add(whole.translate(x, y, FACE), dim);
      if (name === "closed") continue;
      holes.push(
        turned([
          [0, 0],
          [r * 0.52, 0],
          [r * 0.52, 0.002],
          [0, 0.002],
        ]).translate(x, y, FACE),
      );
    }
    add(merge(holes), black);

    // What it does not answer: the socket is stopped with a slotted cap, satin so that it is a plain disc where the others are holes.
    const [capX, capY] = spot("closed");
    const CAP = 0.038;
    add(
      turned([
        [0, CAP],
        [0.058, CAP],
        [0.07, CAP - 0.006],
        [0.078, CAP - 0.018],
        [0.078, 0],
      ]).translate(capX, capY, FACE),
      satin,
    );
    add(
      slab(roundedRect(0.116, 0.024, 0.012), 0.002, flat)
        .rotateZ(-0.6 * way)
        .translate(capX, capY, FACE + CAP + 0.001),
      black,
    );

    // ——— The counter: a window with a bezel. Its figure is the page's ———
    const counterX = COUNTER[0] * way;
    const bezel = roundedRect(0.36, 0.16, 0.03, counterX, COUNTER[1]);
    bezel.holes.push(hole(roundedRect(0.3, 0.1, 0.012, counterX, COUNTER[1])));
    add(slab(bezel, 0.006, edge("round", 0.008)).translate(0, 0, FACE + 0.006), chrome);
    add(slab(roundedRect(0.3, 0.1, 0.012, counterX, COUNTER[1]), 0.002, flat).translate(0, 0, FACE + 0.001), black);

    // ——— The card: steel like the face, a bright top edge, and ruled lines that only show once it is lifted ———
    const card = new Group();
    const cardX = CARD.x * way;
    const cardRest = HIGH / 2 + CARD.proud - CARD.high / 2;
    card.position.set(cardX, cardRest, -0.012);
    board.add(card);
    add(slab(roundedRect(CARD.wide, CARD.high, 0.03), 0.012, edge("chamfer", 0.003)), steel, card);
    add(
      merge([
        slab(roundedRect(CARD.wide - 0.06, 0.008, 0, 0, CARD.high / 2 - 0.012), 0.002, flat),
        ...[
          [0.46, 0.17],
          [0.46, 0.215],
          [0.28, 0.26],
        ].map(([wide, down]) => slab(roundedRect(wide, 0.006, 0, (way * (wide - 0.46)) / 2, CARD.high / 2 - down), 0.002, flat)),
      ]).translate(0, 0, 0.0105),
      chrome,
      card,
    );

    // ——— The cord: one plug stays in the website's line, the other is the one that moves ———
    const seatedTurn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
    const hungTurn = new Quaternion();
    const home = (name: Socket) => new Vector3(...spot(name), HOME);
    const hangAt = new Vector3(way * HANG_X, -0.22, 0.1);
    const plugMetal = lathe(PLUG, 40);
    const plugGrip = lathe(GRIP, 40);
    const fixed = new Group();
    add(plugMetal, chrome, fixed);
    add(plugGrip, grip, fixed);
    fixed.position.copy(home("web"));
    fixed.quaternion.copy(seatedTurn);
    const pin = new Group();
    pin.add(new Mesh(plugMetal, chrome), new Mesh(plugGrip, grip));
    pin.position.copy(hangAt);
    board.add(fixed, pin);

    const start = home("web").add(new Vector3(0, 0, PLUG_LENGTH));
    const end = new Vector3();
    const axis = new Vector3();
    const curve = new CubicBezierCurve3(start, new Vector3(), new Vector3(), end);
    const TUBE = [64, 0.013, 10] as const;
    const lay = () => {
      axis.set(0, 1, 0).applyQuaternion(pin.quaternion);
      end.copy(pin.position).addScaledVector(axis, PLUG_LENGTH);
      // Home in a socket the cord hangs between the two plugs; hanging, it comes down into the plug from above.
      const w = MathUtils.clamp(axis.z, 0, 1);
      const sag = 0.08 + start.distanceTo(end) * 0.13;
      curve.v1.set(start.x - way * 0.12 * (1 - w), start.y + 0.02 * (1 - w) - sag * 0.5 * w, start.z + 0.36 + 0.06 * w);
      curve.v2.copy(end).addScaledVector(axis, 0.42);
      curve.v2.y -= sag * w;
      curve.v2.z += 0.04 * (1 - w);
    };
    lay();
    const cord = add(new TubeGeometry(curve, ...TUBE), rubber);
    cord.frustumCulled = false;
    const relay = () => {
      lay();
      const next = new TubeGeometry(curve, ...TUBE);
      for (const name of ["position", "normal"] as const) {
        const attribute = cord.geometry.attributes[name] as BufferAttribute;
        attribute.copy(next.attributes[name] as BufferAttribute);
        attribute.needsUpdate = true;
      }
      next.dispose();
    };

    // ——— Where things are, and where they are wanted ———
    let layout: BoardLayout = "band";
    let wanted: Socket | null = null;
    let going: Socket | null = null;
    let seated: Socket | null = null;
    let legs: Leg[] = [];
    let clock = 0;
    let busy = false;
    let cardWanted = 0;
    let cardOut = 0;
    let fitted = "";
    let dirty = true;
    let seenLeft = NaN;
    let seenTop = NaN;
    let report: ((marks: BoardMarks) => void) | null = null;
    let seat: ((socket: Socket | null) => void) | null = null;

    const light = (next: Socket | null) => {
      if (seated === next) return;
      if (seated) rings[seated].material = dim;
      seated = next;
      if (seated) rings[seated].material = lit;
      lit.emissiveIntensity = 0;
      seat?.(seated);
    };

    /** The plug's way from where it is now to a socket, or back to where it hangs. */
    const route = (to: Socket | null) => {
      legs = [];
      clock = 0;
      const facing = pin.quaternion.clone();
      let from = pin.position.clone();
      // In a collar it comes straight out first.
      if (facing.angleTo(seatedTurn) < 0.02 && from.z < CLEAR - 0.001) {
        const clear = new Vector3(from.x, from.y, CLEAR);
        legs.push({ from, to: clear, turnFrom: facing, turnTo: facing, time: 0.06 + (0.14 * (CLEAR - from.z)) / (CLEAR - HOME), arc: 0, ease: inOut });
        from = clear;
      }
      if (to) {
        const over = home(to).setZ(CLEAR);
        legs.push({ from, to: over, turnFrom: facing, turnTo: seatedTurn, time: 0.34 + 0.2 * from.distanceTo(over), arc: 0.1, ease: inOut });
        legs.push({ from: over, to: home(to), turnFrom: seatedTurn, turnTo: seatedTurn, time: 0.15, arc: 0, ease: into, seat: to });
      } else {
        legs.push({ from, to: hangAt, turnFrom: facing, turnTo: hungTurn, time: 0.75, arc: 0.1, ease: out });
      }
    };
    const put = (to: Socket | null) => {
      legs = [];
      going = to;
      pin.position.copy(to ? home(to) : hangAt);
      pin.quaternion.copy(to ? seatedTurn : hungTurn);
      relay();
      light(to);
      if (to) lit.emissiveIntensity = 0.45;
    };

    // ——— The camera: the whole board, the lifted card and the hanging plug, fitted to the view ———
    const fit: Vector3[] = [];
    for (const x of [-WIDE / 2, WIDE / 2]) for (const y of [-HIGH / 2, HIGH / 2]) for (const z of [-DEEP / 2, DEEP / 2]) fit.push(new Vector3(x, y, z));
    for (const side of [-1, 1]) fit.push(new Vector3(cardX + (side * CARD.wide) / 2, HIGH / 2 + CARD.proud + CARD.lift, 0));
    fit.push(new Vector3(hangAt.x - way * 0.05, hangAt.y, hangAt.z + 0.05), new Vector3(hangAt.x - way * 0.03, 0.3, 0.2));
    fit.push(new Vector3(start.x, start.y, 0.55), new Vector3(...spot("person"), 0.3));
    const aim = new Vector3();
    const dir = new Vector3();
    const right = new Vector3();
    const up = new Vector3();
    const point = new Vector3();
    let distance = 14;
    const studio: [number, number] = [0.16, 0.5];
    const frame = (width: number, height: number) => {
      const { yaw, pitch, room } = SEEN[layout];
      const a = MathUtils.degToRad(yaw * way);
      // Seen from the other side, the studio is turned by twice the view's angle, so the face catches the same light.
      studio[1] = 0.5 + (rtl ? 2 * MathUtils.degToRad(yaw) : 0);
      const b = MathUtils.degToRad(pitch);
      const half = Math.tan(MathUtils.degToRad(FOV / 2));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      dir.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
      aim.set(0, 0, 0);
      distance = 14;
      const roomX = Math.min(0.4, (2 * room) / width);
      const roomY = Math.min(0.4, (2 * room) / height);
      // The first pass is nearly right; the others settle what perspective left over.
      for (let pass = 0; pass < 3; pass += 1) {
        camera.position.copy(aim).addScaledVector(dir, distance);
        camera.lookAt(aim);
        camera.updateMatrixWorld();
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const corner of fit) {
          point.copy(corner).project(camera);
          minX = Math.min(minX, point.x);
          maxX = Math.max(maxX, point.x);
          minY = Math.min(minY, point.y);
          maxY = Math.max(maxY, point.y);
        }
        const scale = Math.max((maxX - minX) / (2 - 2 * roomX), (maxY - minY) / (2 - 2 * roomY));
        distance *= scale;
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        aim
          .addScaledVector(right, ((minX + maxX) / 2 / scale) * distance * half * camera.aspect)
          .addScaledVector(up, ((minY + maxY) / 2 / scale) * distance * half);
      }
      camera.position.copy(aim).addScaledVector(dir, distance);
      camera.lookAt(aim);
      camera.updateMatrixWorld();
    };

    const marks: BoardMarks = { unit: 0, at: {} as BoardMarks["at"] };
    for (const name of [...SOCKET_NAMES, "counter", "record", "card"] as const) marks.at[name] = { x: 0, y: 0 };
    const mark = (name: keyof BoardMarks["at"], x: number, y: number, rect: DOMRect) => {
      point.set(x, y, FACE).project(camera);
      marks.at[name].x = rect.left + (point.x * 0.5 + 0.5) * rect.width;
      marks.at[name].y = rect.top + (-point.y * 0.5 + 0.5) * rect.height;
    };

    const update: View["update"] = ({ dt, width, height, rect, calm }) => {
      const step = Math.min(dt, 0.05);
      const key = `${width}|${height}|${layout}`;
      if (key !== fitted) {
        fitted = key;
        frame(width, height);
        dirty = true;
      }

      // One thing at a time: the plug waits for the card, and the card for the plug.
      const cardStill = cardOut === cardWanted;
      if (calm) {
        if (wanted !== going || legs.length) put(wanted);
        if (!cardStill) {
          cardOut = cardWanted;
          dirty = true;
        }
      } else {
        if (wanted !== going && cardStill) {
          going = wanted;
          light(null);
          route(going);
        }
        const leg = legs[0];
        if (leg) {
          clock += step;
          const u = Math.min(1, clock / leg.time);
          const e = leg.ease(u);
          pin.position.lerpVectors(leg.from, leg.to, e);
          pin.position.z += leg.arc * Math.sin(Math.PI * e);
          pin.quaternion.slerpQuaternions(leg.turnFrom, leg.turnTo, e);
          relay();
          if (u >= 1) {
            legs.shift();
            clock = 0;
            if (leg.seat) {
              light(leg.seat);
              cue("tick");
            }
          }
        } else if (!cardStill) {
          const move = step / 0.55;
          cardOut = cardWanted > cardOut ? Math.min(cardWanted, cardOut + move) : Math.max(cardWanted, cardOut - move);
          dirty = true;
        }
      }
      card.position.y = cardRest + CARD.lift * inOut(cardOut);
      if (seated) lit.emissiveIntensity += ((busy ? 0.95 : 0.45) - lit.emissiveIntensity) * (1 - Math.exp(-9 * step));

      if (rect.left !== seenLeft || rect.top !== seenTop) {
        seenLeft = rect.left;
        seenTop = rect.top;
        dirty = true;
      }
      if (!report || !dirty) return;
      dirty = false;
      marks.unit = height / (2 * distance * Math.tan(MathUtils.degToRad(FOV / 2)));
      for (const name of SOCKET_NAMES) {
        const [x, y] = spot(name);
        mark(name, x, y - (name === "person" ? 0.235 : 0.15), rect);
      }
      mark("counter", counterX, COUNTER[1], rect);
      mark("record", counterX, COUNTER[1] - 0.135, rect);
      mark("card", cardX, card.position.y + CARD.high / 2 - 0.068, rect);
      report(marks);
    };

    return {
      scene,
      camera,
      update,
      studio,
      travelling: () => legs.length > 0,
      setLayout: (next) => {
        layout = next;
      },
      plug: (socket, now) => {
        wanted = socket;
        if (now) put(socket);
      },
      setCard: (isOut, now) => {
        cardWanted = isOut ? 1 : 0;
        if (now) cardOut = cardWanted;
        dirty = true;
      },
      setBusy: (on) => {
        busy = on;
      },
      onMarks: (fn) => {
        report = fn;
        dirty = true;
      },
      onSeat: (fn) => {
        seat = fn;
      },
      dispose: () => {
        for (const geometry of made) geometry.dispose();
        for (const material of [chrome, lit, satin, dim, steel, black, rubber, grip]) material.dispose();
        streaks.dispose();
      },
    } satisfies BoardView;
  };
}
