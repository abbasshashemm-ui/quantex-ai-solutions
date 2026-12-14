import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  EdgesGeometry,
  Group,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  NoBlending,
  PerspectiveCamera,
  Scene,
  type Shape,
  ShapeGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector3,
} from "three";
import { gunmetalMaterial } from "@/components/hero/chrome-material";
import { cue } from "@/components/sound/sound";
import { BUILT, DRAW, GAP, HIGH, LENGTH, PARTS, RISE, SCREEN, WIDE } from "./drawing-parts";
import { arc, disc, edge, hole, lathe, merge, polygon, roundedRect, slab, type Point } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * The custom software page's assembly: an application machined in six parts,
 * one behind the other on one axis, seen the way an engineering drawing
 * shows them. The screen is first, with the application on it in relief;
 * behind it a part for each thing the visitor gets: three locks and their
 * keys, the connections and their plugs, the same screen at three sizes, the
 * switch it is started with, and places for what is added later. Each part
 * is either still on the drawing (white outline and edges, nothing behind
 * them showing through) or built (chrome), and turns from one into the
 * other. The assembly comes apart along its axis and closes up, and can be
 * looked at from three quarters, flat from the side as an elevation, or from
 * the front. Switched on, what is on its screen lights; it can show a
 * picture there instead.
 *
 * The camera fits the assembly into the room the page leaves it and reports
 * where its parts are on screen, so the page can hang numbers and dimension
 * lines on them.
 */
export type DrawingState = {
  /** 1: seen flat from the side. 0: from three quarters. */
  flat: number;
  /** 1: seen from the front, the screen square to the reader. */
  front: number;
  /** 0: closed up. 1: fully apart. */
  explode: number;
  /** How many parts are built, counted from the first: the rest are lines. */
  made: number;
  /**
   * Apart, the parts stand this many CSS pixels from one middle to the next across the screen,
   * so each can stand over a column of the page. 0: they stand a set gap apart.
   */
  pitch: number;
  /** With `pitch`: where across the view, in CSS pixels, the middle of the row of parts stands. */
  middle: number;
  /** Whether it is switched on: the switch is thrown and what is on the screen lights. */
  on: boolean;
  /** 1: the screen shows the picture the view was given. */
  shows: number;
  /** How far down the page the visitor is, in screens: the studio's reflections travel with it. */
  drift: number;
};

export type DrawingMarks = {
  /**
   * Each part's middle on the axis and half its height, in CSS pixels across the view, and its top
   * corner on the side the page starts from: the parts behind it stand clear of that corner.
   */
  parts: { x: number; y: number; r: number; cornerX: number; cornerY: number }[];
  /** The two ends of what is drawn, across the view, and the point between the last part built on the opening screen and the next. */
  start: number;
  end: number;
  split: number;
  /** The assembly's highest and lowest points. */
  top: number;
  bottom: number;
  /** How many parts are built so far. */
  made: number;
};

/** Space to keep clear inside the view, in CSS pixels. */
export type DrawingRoom = { top: number; right: number; bottom: number; left: number };

export type DrawingView = View & {
  set: (state: DrawingState) => void;
  setRoom: (room: DrawingRoom) => void;
  /** Called each frame with where the parts are, for what the page hangs on them. */
  onMarks: (fn: ((marks: DrawingMarks) => void) | null) => void;
};

/** The camera's angle of view, up and down, and the most it takes in across: a wide view would otherwise show the row of parts fanned out. */
const FOV = 9;
const FOV_ACROSS = 14;
/** The outline's width, in CSS pixels. */
const OUTLINE = 1.2;
/** How fast parts are built, in parts a second. */
const PACE = 3;
/** The body's wall, how far a part's face is set back from its front, and how far what is on a face stands up from it. */
const WALL = 0.06;
const SET = 0.024;
const RAISED = 0.016;
/** The face inside the wall. */
const FACE = { wide: WIDE - WALL * 2 + 0.02, high: HIGH - WALL * 2 + 0.02, corner: 0.04 };
/** How far a plug stands out of the body's side when it is in, and the spare module out of its bay. */
const PLUG = 0.09;
const MODULE = 0.02;
/** How high the switch stands on the body, and how far its lever leans either way. */
const SWITCH = 0.11;
const THROW = 0.5;

const smooth = (t: number) => t * t * (3 - 2 * t);

type Look = "chrome" | "dark" | "lit";
/** A piece of a part, in the part's own space: its front face at x = 0, its back at its length, up y, across z. */
type Piece = {
  geometry: BufferGeometry;
  look: Look;
  /** How far it moves as the assembly comes fully apart. */
  slide?: [x: number, y: number, z: number];
  /** The switch's lever: where it hinges. Its geometry is drawn about that point. */
  hinge?: [x: number, y: number, z: number];
};

/** The geometry mirrored across the part, left for right. */
function mirror(geometry: BufferGeometry): BufferGeometry {
  for (const name of ["position", "normal"]) {
    const a = geometry.attributes[name].array;
    for (let i = 0; i < a.length; i += 9) {
      // Mirrored, a triangle faces the other way until two of its corners change places.
      for (let k = 0; k < 2; k += 1) [a[i + 3 + k], a[i + 6 + k]] = [a[i + 6 + k], a[i + 3 + k]];
      [a[i + 2], a[i + 5], a[i + 8]] = [-a[i + 2], -a[i + 8], -a[i + 5]];
    }
  }
  return geometry;
}

/**
 * The six parts, each as its pieces. A part is drawn facing the reader (across, up, and towards
 * the reader) and then stood on the axis. `rtl`: the page reads to the left, and so does what is
 * on the parts' faces; the plugs and the spare module are on the other side.
 */
function buildParts(rtl: boolean): Piece[][] {
  const soft = edge("round", 0.012);
  const pillow = edge("round", 0.009);
  const cut = edge("chamfer", 0.004);
  const plain = { bevelEnabled: false };
  /** Stands a piece drawn facing the reader in a part `depth` long, moved across, up, and towards the reader from the part's middle. */
  const stand = (geometry: BufferGeometry, depth: number, across = 0, up = 0, forward = 0) =>
    geometry.rotateY(-Math.PI / 2).translate(depth / 2 - forward, up, across);
  /** A turned profile of [radius, along] points, lying across the part and pointing out of its side. */
  const lying = (profile: Point[]) => lathe(profile, 32).rotateX(Math.PI / 2);
  const ring = (wide: number, high: number, corner: number, wall: number, depth: number) => {
    const outline = roundedRect(wide, high, corner);
    outline.holes.push(hole(roundedRect(wide - wall * 2, high - wall * 2, Math.max(corner - wall * 0.6, 0.02))));
    return slab(outline, depth - 0.024, soft);
  };
  /** A section of the body: its wall, and a dark face set back in it with shapes standing on it. */
  const section = (depth: number, shapes: Shape[], look: Look = "chrome"): Piece[] => {
    const at = depth / 2 - SET;
    return [
      { geometry: stand(ring(WIDE, HIGH, 0.085, WALL, depth), depth), look: "chrome" },
      { geometry: stand(slab(roundedRect(FACE.wide, FACE.high, FACE.corner), 0.012, plain), depth, 0, 0, at - 0.006), look: "dark" },
      ...shapes.map((shape): Piece => ({ geometry: stand(slab(shape, RAISED - 0.009, pillow), depth, 0, 0, at + RAISED / 2), look })),
    ];
  };

  // 1. The screen: the application on it, raised.
  const screen = section(
    PARTS[0].length,
    SCREEN.map(([x, y, w, h]) => (w === h && w < 0.08 ? disc(w / 2, x, y) : roundedRect(w, h, Math.min(0.03, Math.min(w, h) * 0.3), x, y))),
    "lit",
  );

  // 2. Three locks, and in the body behind them three keys, each cut differently. Apart, the keys stand out of the top.
  const LOCKS = [-0.5, 0, 0.5];
  const lock = (x: number) => {
    const plate = roundedRect(0.25, 0.5, 0.125, x, 0);
    plate.holes.push(hole(polygon([...arc(x, 0.07, 0.05, -Math.PI / 3, (4 * Math.PI) / 3), [x - 0.022, -0.13], [x + 0.022, -0.13]])));
    return plate;
  };
  const key = (cuts: number[]) => {
    const blade: Point[] = [
      [-0.024, 0.08],
      [-0.024, -0.14],
      [0, -0.165],
      [0.024, -0.14],
    ];
    cuts.forEach((depth, i) => {
      const y = -0.125 + i * 0.065;
      blade.push([0.024, y], [0.024 + depth, y + 0.016], [0.024 + depth, y + 0.04], [0.024, y + 0.054]);
    });
    blade.push([0.024, 0.08]);
    const bow = disc(0.07, 0, 0.14);
    bow.holes.push(hole(disc(0.028, 0, 0.155)));
    return slab([bow, polygon(blade)], 0.014, cut);
  };
  const keys: Piece[] = [
    ...section(PARTS[1].length, LOCKS.map(lock)),
    ...[
      [0.032, 0.014, 0.036],
      [0.014, 0.036, 0.022],
      [0.036, 0.022, 0.014],
    ].map((cuts, i): Piece => ({ geometry: stand(key(cuts), PARTS[1].length, LOCKS[i], HIGH / 2 - WALL - 0.22, -0.016), look: "chrome", slide: [0, RISE, 0] })),
  ];

  // 3. The connections: lines run from where they meet out to three plugs in the body's side. Apart, the plugs are drawn out.
  const ROWS = [0.25, 0, -0.25];
  const LINE = 0.036;
  const depth3 = PARTS[2].length;
  // A plug from its pin's tip to its end. In, it stands in the body as far as its collar.
  const IN = 0.12;
  const plug: Point[] = [
    [0, 0],
    [0.012, 0],
    [0.012, 0.09],
    [0.024, 0.09],
    [0.024, IN],
    [0.036, IN],
    [0.036, IN + 0.03],
    [0.028, IN + 0.03],
    [0.028, IN + PLUG - 0.006],
    [0.022, IN + PLUG],
    [0, IN + PLUG],
  ];
  const socket: Point[] = [
    [0, 0],
    [0.046, 0],
    [0.046, 0.003],
    [0, 0.003],
  ];
  const links: Piece[] = [
    ...section(depth3, [
      disc(0.11, -0.54, 0),
      roundedRect(0.22, LINE, 0, -0.33, 0),
      roundedRect(LINE, 0.5 + LINE, 0, -0.22 + LINE / 2, 0),
      ...ROWS.map((y) => roundedRect(0.914, LINE, 0, 0.273, y)),
      ...ROWS.map((y) => disc(0.04, 0.77, y)),
    ]),
    ...ROWS.map((y): Piece => ({ geometry: lying(socket).translate(depth3 / 2, y, WIDE / 2 - 0.001), look: "dark" })),
    ...ROWS.map((y): Piece => ({ geometry: lying(plug).translate(depth3 / 2, y, WIDE / 2 - IN), look: "chrome", slide: [0, 0, DRAW] })),
  ];

  // 4. The same screen at three sizes, one inside the other. Apart, the smaller two stand forward.
  const depth4 = PARTS[3].length;
  const frames: Piece[] = [
    { geometry: stand(ring(WIDE, HIGH, 0.085, 0.05, depth4), depth4), look: "chrome" },
    { geometry: stand(ring(0.68, 0.78, 0.05, 0.04, depth4), depth4), look: "chrome", slide: [-0.16, 0, 0] },
    { geometry: stand(ring(0.3, 0.54, 0.04, 0.03, depth4), depth4), look: "chrome", slide: [-0.32, 0, 0] },
  ];

  // 5. The switch it is started with: its mark on the face, and the switch itself on top.
  const OPEN = 0.52;
  const mark = polygon([
    ...arc(0, -0.03, 0.26, Math.PI / 2 + OPEN, (5 * Math.PI) / 2 - OPEN),
    ...arc(0, -0.03, 0.2, (5 * Math.PI) / 2 - OPEN, Math.PI / 2 + OPEN),
  ]);
  const depth5 = PARTS[4].length;
  const launch: Piece[] = [
    ...section(depth5, [mark, roundedRect(0.06, 0.28, 0.03, 0, 0.18)]),
    {
      geometry: lathe(
        [
          [0, 0],
          [0.034, 0],
          [0.034, 0.008],
          [0.024, 0.018],
          [0, 0.018],
        ],
        32,
      ).translate(depth5 / 2, HIGH / 2, 0),
      look: "dark",
    },
    {
      // The lever, and the ball on its end.
      geometry: lathe([[0, 0], [0.009, 0], [0.012, 0.058], ...arc(0, 0.074, 0.02, -0.927, Math.PI / 2).map(([x, y]): Point => [Math.max(x, 0), y])], 24),
      look: "chrome",
      hinge: [depth5 / 2, HIGH / 2 + 0.01, 0],
    },
  ];

  // 6. Room for more: six places, four taken, and in the body's side a module in one bay above an empty one.
  const depth6 = PARTS[5].length;
  const PLACES = [-0.52, 0, 0.52].flatMap((x) => [0.19, -0.19].map((y): Point => [x, y]));
  const place = ([x, y]: Point, taken: boolean) => {
    const outline = roundedRect(0.44, 0.3, 0.04, x, y);
    if (!taken) outline.holes.push(hole(roundedRect(0.44 - LINE * 2, 0.3 - LINE * 2, 0.03, x, y)));
    return outline;
  };
  const BAYS = [0.2, -0.2];
  const spare: Piece[] = [
    ...section(
      depth6,
      PLACES.map((at, i) => place(at, i < 4)),
    ),
    { geometry: stand(slab(roundedRect(WIDE - 0.03, HIGH - 0.03, 0.075), 0.01, plain), depth6, 0, 0, -depth6 / 2 + 0.014), look: "chrome" },
    ...BAYS.map((y): Piece => ({ geometry: slab(roundedRect(0.064, 0.27, 0.012), 0.003, plain).translate(depth6 / 2 + 0.004, y, WIDE / 2), look: "dark" })),
    {
      geometry: slab(roundedRect(0.05, 0.25, 0.012), 0.3 - 0.018, pillow).translate(depth6 / 2 + 0.004, BAYS[0], WIDE / 2 - 0.15 + MODULE),
      look: "chrome",
      slide: [0, 0, DRAW * 1.3],
    },
  ];

  const side = rtl ? -1 : 1;
  return [screen, keys, links, frames, launch, spare].map((pieces) => {
    // What does not move is one piece for each thing it is made of; what moves together is one piece.
    const of = (look: Look, moving: boolean) => pieces.filter((piece) => piece.look === look && !!(piece.slide || piece.hinge) === moving);
    const moves = new Map<string, Piece[]>();
    for (const piece of pieces) {
      if (!piece.slide && !piece.hinge) continue;
      const how = JSON.stringify([piece.slide, piece.hinge]);
      moves.set(how, [...(moves.get(how) ?? []), piece]);
    }
    const whole = [
      ...(["chrome", "dark", "lit"] as const)
        .filter((look) => of(look, false).length)
        .map((look): Piece => ({ geometry: merge(of(look, false).map((piece) => piece.geometry)), look })),
      ...[...moves.values()].map((same): Piece => ({ ...same[0], geometry: merge(same.map((piece) => piece.geometry)) })),
    ];
    if (!rtl) return whole;
    return whole.map((piece) => ({
      ...piece,
      geometry: mirror(piece.geometry),
      ...(piece.slide ? { slide: [piece.slide[0], piece.slide[1], piece.slide[2] * side] as [number, number, number] } : {}),
    }));
  });
}

/**
 * The same solid, with each point given the direction its skin is pushed out
 * in: one direction for every corner that meets at a point, so the skin stays
 * closed across hard edges. The directions take the place of the normals.
 */
function skinOf(solid: BufferGeometry): BufferGeometry {
  const corners = solid.index ? solid.toNonIndexed() : solid;
  const p = corners.attributes.position.array;
  const sums = new Map<string, [number, number, number]>();
  const keys: string[] = [];
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i];
    const uy = p[i + 4] - p[i + 1];
    const uz = p[i + 5] - p[i + 2];
    const vx = p[i + 6] - p[i];
    const vy = p[i + 7] - p[i + 1];
    const vz = p[i + 8] - p[i + 2];
    // The face's normal, as long as the face is large.
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let c = 0; c < 9; c += 3) {
      const key = `${Math.round(p[i + c] * 4e3)},${Math.round(p[i + c + 1] * 4e3)},${Math.round(p[i + c + 2] * 4e3)}`;
      keys.push(key);
      const sum = sums.get(key);
      if (sum) {
        sum[0] += n[0];
        sum[1] += n[1];
        sum[2] += n[2];
      } else sums.set(key, [n[0], n[1], n[2]]);
    }
  }
  const out = new Float32Array(p.length);
  keys.forEach((key, i) => {
    const [x, y, z] = sums.get(key) as [number, number, number];
    const length = Math.hypot(x, y, z) || 1;
    out[i * 3] = x / length;
    out[i * 3 + 1] = y / length;
    out[i * 3 + 2] = z / length;
  });
  const skin = new BufferGeometry();
  skin.setAttribute("position", corners.attributes.position);
  skin.setAttribute("normal", new BufferAttribute(out, 3));
  return skin;
}

export function drawingView({ rtl = false, shot }: { rtl?: boolean; shot?: string } = {}): ViewFactory {
  // The assembly runs the way the page reads: its first part is where a line starts.
  const way = rtl ? -1 : 1;
  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 1, 600);
    const assembly = new Group();
    scene.add(assembly);

    // ——— What a part is drawn with ———
    // The outline is the part's own skin, pushed out a line's width and seen from inside.
    const inflate = { value: 0 };
    const outlineMaterial = () => {
      const material = new MeshBasicMaterial({ color: 0xffffff, side: BackSide, transparent: true });
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uInflate = inflate;
        shader.vertexShader = shader.vertexShader
          .replace("void main() {", "uniform float uInflate;\nvoid main() {")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\n\ttransformed += normal * uInflate;");
      };
      return material;
    };
    // The paper: it draws nothing, and clears what is behind the part, so hidden lines stay hidden.
    const paper = new MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0,
      blending: NoBlending,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });

    const geometries: BufferGeometry[] = [];
    const keep = <G extends BufferGeometry>(geometry: G): G => {
      geometries.push(geometry);
      return geometry;
    };
    const parts = buildParts(rtl).map((pieces) => {
      const group = new Group();
      const metal: Record<Look, MeshStandardMaterial> = {
        chrome: tools.chrome(),
        dark: gunmetalMaterial(tools.environment, { color: "#2b2b2b", roughness: 0.3 }),
        // What lights when the application is switched on.
        lit: tools.chrome(),
      };
      metal.lit.emissive.set(0xffffff);
      metal.lit.emissiveIntensity = 0;
      for (const material of Object.values(metal)) material.transparent = true;
      const outline = outlineMaterial();
      const ink = new LineBasicMaterial({ color: 0xffffff, transparent: true });
      const built: Mesh[] = [];
      const drawn: (Mesh | LineSegments)[] = [];
      // What stays where it is in the part, then each thing that moves in it.
      const still = pieces.filter((piece) => !piece.slide && !piece.hinge);
      const bodies = [still, ...pieces.filter((piece) => !still.includes(piece)).map((piece) => [piece])].map((made) => {
        const body = new Group();
        const { slide, hinge } = made[0];
        if (hinge) body.position.set(...hinge);
        for (const piece of made) built.push(new Mesh(keep(piece.geometry), metal[piece.look]));
        const solid = made.length > 1 ? keep(merge(made.map((piece) => piece.geometry.clone()))) : made[0].geometry;
        // Outlines first, then the paper over what they should not show, then the edges and the metal.
        const lines = [new Mesh(keep(skinOf(solid)), outline), new Mesh(solid, paper), new LineSegments(keep(new EdgesGeometry(solid, 25)), ink)];
        lines.forEach((object, order) => {
          object.renderOrder = order;
        });
        drawn.push(...lines);
        body.add(...built.slice(-made.length), ...lines);
        group.add(body);
        return { body, slide, hinge };
      });
      for (const mesh of built) mesh.renderOrder = 3;
      assembly.add(group);
      return { group, bodies, metal, outline, ink, built, drawn, shown: -1 };
    });

    // The picture the screen can show: a plate over what is raised on it, lit from behind.
    const picture = new MeshBasicMaterial({ transparent: true, opacity: 0 });
    // The stage's filmic tone mapping is for the chrome: it would fade the picture. Each colour is
    // replaced by the one that comes out of the tone mapper as itself (short of pure white, which nothing does).
    picture.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "void main() {",
          `vec3 untoned(vec3 seen) {
	const mat3 into = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
	const mat3 out_of = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
	vec3 f = clamp(inverse(out_of) * seen, 0.0, 0.94);
	vec3 a = 0.983729 * f - 1.0;
	vec3 b = 0.432951 * f - 0.0245786;
	vec3 c = 0.238081 * f + 0.000090537;
	return inverse(into) * ((-b - sqrt(max(b * b - 4.0 * a * c, 0.0))) / (2.0 * a)) * 0.6;
}
void main() {`,
        )
        .replace("#include <tonemapping_fragment>", "gl_FragColor.rgb = untoned(gl_FragColor.rgb);\n\t#include <tonemapping_fragment>");
    };
    const plate = new Mesh(keep(new ShapeGeometry(roundedRect(FACE.wide, FACE.high, FACE.corner), 12)), picture);
    {
      // The picture fills the plate: its coordinates run 0 to 1 across and up it.
      const { position, uv } = plate.geometry.attributes;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, position.getX(i) / FACE.wide + 0.5, position.getY(i) / FACE.high + 0.5);
      plate.geometry.rotateY(-Math.PI / 2).translate(0.002, 0, 0);
    }
    plate.renderOrder = 4;
    plate.visible = false;
    parts[0].group.add(plate);
    let texture: Texture | null = null;
    let asked = false;
    let gone = false;
    const fetchPicture = () => {
      if (asked || !shot) return;
      asked = true;
      new TextureLoader().load(shot, (loaded) => {
        if (gone) return loaded.dispose();
        loaded.colorSpace = SRGBColorSpace;
        loaded.anisotropy = 8;
        // Cut to the plate's shape about its middle.
        const shape = loaded.image.width / loaded.image.height / (FACE.wide / FACE.high);
        const [wide, high] = shape > 1 ? [1 / shape, 1] : [1, shape];
        loaded.repeat.set(wide, high);
        loaded.offset.set((1 - wide) / 2, (1 - high) / 2);
        texture = picture.map = loaded;
        picture.needsUpdate = true;
      });
    };

    // The centre line, through and beyond the assembly.
    const axisGeometry = keep(new BufferGeometry());
    axisGeometry.setAttribute("position", new BufferAttribute(new Float32Array(6), 3));
    axisGeometry.setAttribute("lineDistance", new BufferAttribute(new Float32Array(2), 1));
    const axisMaterial = new LineDashedMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, dashSize: 0.16, gapSize: 0.07 });
    const axis = new Line(axisGeometry, axisMaterial);
    axis.frustumCulled = false;
    scene.add(axis);

    // ——— State ———
    let want: DrawingState = { flat: 0, front: 0, explode: 0.4, made: BUILT, pitch: 0, middle: 0, on: false, shows: 0, drift: 0 };
    let wantRoom: DrawingRoom = { top: 24, right: 24, bottom: 24, left: 24 };
    const room: DrawingRoom = { ...wantRoom };
    let fresh = true;
    let flat = 0;
    let front = 0;
    let explode = 0;
    let made = 0;
    let lit = 0;
    let shows = 0;
    let wasOn = false;
    // How far the parts' middles are spread evenly (0: by their gaps), and how far apart that is along the axis.
    let even = 0;
    let spacing = (LENGTH + GAP * (PARTS.length - 1)) / PARTS.length;
    let distance = 30;
    let travelling = false;
    let report: ((marks: DrawingMarks) => void) | null = null;
    const marks: DrawingMarks = {
      parts: parts.map(() => ({ x: 0, y: 0, r: 0, cornerX: 0, cornerY: 0 })),
      start: 0,
      end: 0,
      split: 0,
      top: 0,
      bottom: 0,
      made: 0,
    };
    const middles = parts.map(() => 0);
    const studio: [number, number] = [0.16, 0.5];
    const lean = { x: 0, y: 0 };
    const aim = new Vector3();
    const dir = new Vector3();
    const right = new Vector3();
    const up = new Vector3();
    const point = new Vector3();
    const box = { minX: 0, maxX: 0, minY: 0, maxY: 0 };

    const place = () => {
      camera.position.copy(aim).addScaledVector(dir, distance);
      camera.lookAt(aim);
      camera.updateMatrixWorld();
    };
    /** Where a point of the assembly is across the view, in CSS pixels. */
    const acrossView = (x: number, z: number, width: number) => (point.set(x, 0, z).project(camera).x * 0.5 + 0.5) * width;
    /**
     * The assembly's outline on screen, -1..1 each way: the corners of the box that holds its body,
     * `half` long each way, with what stands out of its top and its side.
     */
    const measure = (half: number, above: number, beside: number) => {
      box.minX = box.minY = Infinity;
      box.maxX = box.maxY = -Infinity;
      for (const x of [-half, half]) {
        for (const y of [-HIGH / 2, HIGH / 2 + above]) {
          for (const z of [-WIDE / 2 - (rtl ? beside : 0), WIDE / 2 + (rtl ? 0 : beside)]) {
            point.set(x, y, z).project(camera);
            box.minX = Math.min(box.minX, point.x);
            box.maxX = Math.max(box.maxX, point.x);
            box.minY = Math.min(box.minY, point.y);
            box.maxY = Math.max(box.maxY, point.y);
          }
        }
      }
    };

    const update: View["update"] = ({ dt, width, height, pointer, calm }) => {
      const snap = calm || fresh;
      const k = snap ? 1 : 1 - Math.exp(-3.2 * dt);
      const before = { flat, front, explode, even };
      flat += (want.flat - flat) * k;
      front += (want.front - front) * k;
      explode += (want.explode - explode) * k;
      even += ((want.pitch > 0 ? 1 : 0) - even) * k;
      lit += ((want.on ? 1 : 0) - lit) * k;
      shows += (want.shows - shows) * k;
      room.top += (wantRoom.top - room.top) * k;
      room.right += (wantRoom.right - room.right) * k;
      room.bottom += (wantRoom.bottom - room.bottom) * k;
      room.left += (wantRoom.left - room.left) * k;
      const pace = snap ? Infinity : PACE * dt;
      made += MathUtils.clamp(want.made - made, -pace, pace);
      if (want.on !== wasOn && !fresh) cue("tick");
      wasOn = want.on;
      // Sharp while the camera moves: blended with the last frame, every edge would leave an echo.
      travelling = Math.abs(flat - before.flat) + Math.abs(front - before.front) + Math.abs(explode - before.explode) + Math.abs(even - before.even) > 0.002;

      // ——— The parts: where each stands, what has come out of it, and how far it is built ———
      // By their gaps, or with their middles evenly spread; either way the whole is centred.
      let at = 0;
      let back = Infinity;
      let ahead = -Infinity;
      parts.forEach((_, i) => {
        const length = PARTS[i].length;
        const spread = (i - (parts.length - 1) / 2) * spacing;
        middles[i] = MathUtils.lerp(at + length / 2, spread, smooth(even));
        back = Math.min(back, middles[i] - length / 2);
        ahead = Math.max(ahead, middles[i] + length / 2);
        at += length + GAP * explode;
      });
      const total = ahead - back;
      const shift = (back + ahead) / 2;
      parts.forEach((part, i) => {
        middles[i] -= shift;
        part.group.position.x = middles[i] - PARTS[i].length / 2;
        for (const { body, slide, hinge } of part.bodies) {
          if (slide) body.position.set(slide[0] * explode, slide[1] * explode, slide[2] * explode);
          // Off, the lever leans to where the page starts; on, to where it reads to.
          if (hinge) body.rotation.x = THROW * (2 * smooth(lit) - 1) * way;
        }
        const amount = smooth(MathUtils.clamp(made - i, 0, 1));
        if (amount === part.shown) return;
        if (!fresh && part.shown < 0.5 && amount >= 0.5) cue("tick");
        part.shown = amount;
        for (const mesh of part.built) mesh.visible = amount > 0;
        for (const material of Object.values(part.metal)) material.opacity = amount;
        part.outline.opacity = part.ink.opacity = 1 - amount;
        for (const object of part.drawn) object.visible = amount < 1;
      });
      parts[0].metal.lit.emissiveIntensity = 0.9 * smooth(lit);
      picture.opacity = texture ? smooth(MathUtils.clamp(shows, 0, 1)) * Math.max(parts[0].shown, 0) : 0;
      plate.visible = picture.opacity > 0.004;
      const reach = total / 2 + 0.5;
      axisGeometry.attributes.position.setXYZ(0, -reach, 0, 0).setXYZ(1, reach, 0, 0).needsUpdate = true;
      axisGeometry.attributes.lineDistance.setX(1, reach * 2).needsUpdate = true;
      // The keys out of the top or the switch on it, and the plugs or the module out of the side.
      const above = Math.max(SWITCH, RISE * explode - 0.07);
      const beside = Math.max(PLUG + DRAW * explode, MODULE + DRAW * 1.3 * explode);

      // ——— The camera ———
      camera.aspect = width / height;
      const half = Math.min(Math.tan(MathUtils.degToRad(FOV / 2)), Math.tan(MathUtils.degToRad(FOV_ACROSS / 2)) / camera.aspect);
      camera.fov = MathUtils.radToDeg(Math.atan(half)) * 2;
      camera.updateProjectionMatrix();
      // A wide view is looked at more from the side, a narrow one more from the end, where the axis runs down the screen.
      const wide = MathUtils.clamp((camera.aspect - 1.3) / 1.1, 0, 1);
      const side = smooth(flat);
      const face = smooth(front);
      const free = (1 - side) * (1 - face);
      const over = !calm && Math.abs(pointer.x) < 1.1 && Math.abs(pointer.y) < 1.1;
      lean.x += ((over ? pointer.x : 0) - lean.x) * k;
      lean.y += ((over ? pointer.y : 0) - lean.y) * k;
      // Closed up it is mostly its screen, so it is turned to face the reader more; apart, the parts are seen along their row.
      const apart = smooth(MathUtils.clamp(explode / 0.6, 0, 1));
      const quarter = MathUtils.lerp(64, MathUtils.lerp(52, 32, wide), apart);
      const yaw = MathUtils.degToRad(MathUtils.lerp(quarter * (1 - side), 90, face)) - lean.x * 0.1 * (0.3 + 0.7 * free);
      // Spread over the page's columns it is seen from nearly level, so the axis runs straight across.
      const level = MathUtils.lerp(MathUtils.lerp(30, 16, wide), 7, smooth(even));
      const pitch = MathUtils.degToRad(MathUtils.lerp(level * (1 - side), 0, face)) - lean.y * 0.05 * (0.3 + 0.7 * free);
      // From the front and the side the page starts on: the screen faces the reader, and the parts follow it the way the page reads.
      dir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), way * Math.cos(yaw) * Math.cos(pitch));

      // Fitted to the room it has: twice over, since a nearer camera sees a little more of the ends.
      const left = -1 + (2 * room.left) / width;
      const rightEdge = 1 - (2 * room.right) / width;
      const low = -1 + (2 * room.bottom) / height;
      const high = 1 - (2 * room.top) / height;
      aim.set(0, 0, 0);
      for (let pass = 0; pass < 2; pass += 1) {
        place();
        measure(total / 2, above, beside);
        const scale = Math.max((box.maxX - box.minX) / Math.max(0.05, rightEdge - left), (box.maxY - box.minY) / Math.max(0.05, high - low));
        distance *= scale;
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        aim
          .addScaledVector(right, ((box.minX + box.maxX) / 2 / scale - (left + rightEdge) / 2) * distance * half * camera.aspect)
          .addScaledVector(up, ((box.minY + box.maxY) / 2 / scale - (low + high) / 2) * distance * half);
      }
      place();
      const perPixel = (2 * distance * half) / height;
      const across = (x: number) => acrossView(x, 0, width);
      const last = parts.length - 1;
      if (want.pitch > 0) {
        // Over the page's columns: the first and last parts' middles are measured on screen, the row is
        // moved to stand where the page wants it, and its spacing along the axis is corrected for the next frame.
        const from = across(middles[0]);
        const to = across(middles[last]);
        aim.addScaledVector(right, ((from + to) / 2 - want.middle) * perPixel * smooth(even));
        place();
        const gap = Math.abs(to - from) / last;
        if (even > 0.9 && gap > 1) spacing += (spacing * (want.pitch / gap) - spacing) * k;
        else spacing += (want.pitch / Math.max(1, Math.abs(across(1) - across(0))) - spacing) * k;
      }
      inflate.value = OUTLINE * perPixel;
      // The studio turns as the page goes by, so the reflections travel over the parts.
      studio[1] = 0.5 + want.drift * 0.25;

      fresh = false;
      if (!report) return;
      measure(total / 2, above, beside);
      marks.top = (-box.maxY * 0.5 + 0.5) * height;
      marks.bottom = (-box.minY * 0.5 + 0.5) * height;
      // From the side it is measured along its axis, from the front across its screen.
      marks.start = face > 0.5 ? acrossView(-total / 2, -WIDE / 2, width) : across(-total / 2);
      marks.end = face > 0.5 ? acrossView(-total / 2, WIDE / 2, width) : across(total / 2);
      marks.split = across((middles[BUILT - 1] + PARTS[BUILT - 1].length / 2 + middles[BUILT] - PARTS[BUILT].length / 2) / 2);
      marks.made = made;
      marks.parts.forEach((centre, i) => {
        point.set(middles[i], 0, 0).project(camera);
        centre.x = (point.x * 0.5 + 0.5) * width;
        centre.y = (-point.y * 0.5 + 0.5) * height;
        centre.r = HIGH / 2 / perPixel;
        point.set(middles[i], HIGH / 2, (-way * WIDE) / 2).project(camera);
        centre.cornerX = (point.x * 0.5 + 0.5) * width;
        centre.cornerY = (-point.y * 0.5 + 0.5) * height;
      });
      report(marks);
    };

    return {
      scene,
      camera,
      update,
      studio,
      travelling: () => travelling,
      set: (state) => {
        want = state;
        // The picture is fetched once the application is switched on, a step before it is shown.
        if (state.on || state.shows > 0) fetchPicture();
      },
      setRoom: (next) => {
        wantRoom = next;
      },
      onMarks: (fn) => {
        report = fn;
      },
      dispose: () => {
        gone = true;
        for (const geometry of geometries) geometry.dispose();
        for (const part of parts) {
          for (const material of Object.values(part.metal)) material.dispose();
          part.outline.dispose();
          part.ink.dispose();
        }
        texture?.dispose();
        picture.dispose();
        paper.dispose();
        axisMaterial.dispose();
      },
    } satisfies DrawingView;
  };
}
