import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  type Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
} from "three";
import { gunmetalMaterial, inkMaterial } from "@/components/hero/chrome-material";
import { cue } from "@/components/sound/sound";
import { disc, edge, hole, lathe, merge, roundedRect, slab, type Point } from "./objects/shared";
import type { View, ViewFactory } from "./stage";

/**
 * The SEO page's reading bench: an optical bench that shows what a search
 * engine reads of a site. A lamp shines through a slide (the site's own
 * page), and a lens throws the page onto a phone-shaped screen at the far
 * end. To begin with what arrives is poor, for three reasons that are each a
 * part on the rail: a stop with a flap over half of it (what blocks the
 * search engine), a smoked plate in the beam (the page's weight) and a lens
 * out of focus (titles, descriptions and headings). The page puts them right
 * one at a time, and last a slider on the rule beside the screen leaves its
 * baseline mark.
 *
 * The bench is built for a page read from left to right, lamp first. For one
 * read from right to left it is turned half way round, with what belongs on
 * the reader's side of the rail built on the other.
 */

/** How high the beam is over the rail, and where each carriage stands along it. */
const AXIS = 0.5;
const AT = { lamp: -1.66, slide: -1.2, filter: -0.74, lens: -0.3, stop: 0.22, screen: 1.3 };
/** How far the lens travels to bring the page into focus. */
const FOCUS = 0.07;
const SLIDE = { wide: 0.25, high: 0.44 };
const SCREEN = { wide: 0.44, high: 0.78 };
const FILTER = { wide: 0.3, high: 0.34, hinge: 0.19 };
/** The rule beside the screen: how far apart its marks are, which is the baseline, and how many the slider climbs. */
const RULE = { step: 0.038, base: 5, climb: 8, marks: 20 };

const FOV = 11;
/**
 * How the bench is seen: along the foot of a narrow page, or in a column of its own. Degrees round and over,
 * the room left round it in pixels (sides, top, bottom), how far beside the rule the baseline's name reaches,
 * and how much higher every other name stands where the parts are too close for their names to share a line.
 */
const SEEN = {
  band: { yaw: 37, pitch: 8, room: [10, 30, 52], aside: 0.62, lift: 0.13 },
  side: { yaw: 44, pitch: 10, room: [28, 60, 48], aside: 0.42, lift: 0 },
} as const;
export type BenchLayout = keyof typeof SEEN;

/** What the page has put right so far: nothing, read once, unblocked, improved, tracked. */
export type BenchLevel = 0 | 1 | 2 | 3 | 4;
const MOVES = ["blade", "filter", "focus", "slider"] as const;
export type BenchMove = (typeof MOVES)[number];
type Move = BenchMove;
/** The level at which each move is made, and how long it takes in seconds. */
const AT_LEVEL: Record<Move, number> = { blade: 2, filter: 3, focus: 3, slider: 4 };
const TAKES: Record<Move, number> = { blade: 0.75, filter: 0.65, focus: 0.95, slider: 0.6 };
const SCAN = 1.15;
/** How far out of focus the page is to begin with, in halvings of its picture. */
const BLUR = 3.1;

export type BenchPart = "slide" | "filter" | "lens" | "stop" | "screen" | "base";
export type BenchMarks = {
  /** One unit of the bench, in CSS pixels. */
  unit: number;
  /** Where each label goes, in CSS pixels across and down the screen. */
  at: Record<BenchPart, { x: number; y: number }>;
};

export type BenchView = View & {
  setLayout: (layout: BenchLayout) => void;
  /** How far the page has got. `now` puts the bench there without the moves. */
  setLevel: (level: BenchLevel, now?: boolean) => void;
  /** Called when the labels' places change. */
  onMarks: (fn: ((marks: BenchMarks) => void) | null) => void;
  /** Called with each move as it is finished or undone. */
  onDone: (fn: ((move: Move, done: boolean) => void) | null) => void;
};

const inOut = (t: number) => t * t * (3 - 2 * t);

/** Built facing the reader, then stood across the rail to face the lamp. */
const across = <G extends BufferGeometry>(geometry: G) => geometry.rotateY(-Math.PI / 2) as G;
/** A turned profile lying along the rail. */
const along = (profile: Point[], segments = 48) => lathe(profile, segments).rotateZ(-Math.PI / 2);

/** A phone's page as plain bars, white on black: what is on the slide, and what the lens throws on the screen. */
function pageTexture(rtl: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, 512, 1024);
    // Drawn 400 by 704, as the still was, and from the side a line starts.
    ctx.setTransform((rtl ? -512 : 512) / 400, 0, 0, 1024 / 704, rtl ? 512 : 0, 0);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    const bars: [x: number, y: number, w: number, h: number][] = [
      [32, 34, 64, 14],
      [318, 34, 50, 4],
      [318, 44, 50, 4],
      [32, 96, 300, 34],
      [32, 142, 210, 34],
      [32, 204, 336, 6],
      [32, 222, 310, 6],
      [32, 240, 230, 6],
      [32, 462, 190, 20],
      [32, 500, 336, 6],
      [32, 518, 320, 6],
      [32, 536, 336, 6],
      [32, 554, 180, 6],
    ];
    for (const [x, y, w, h] of bars) ctx.fillRect(x, y, w, h);
    ctx.strokeRect(33.5, 276.5, 333, 150);
    ctx.strokeRect(33.5, 606.5, 140, 44);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function benchView({ rtl = false }: { rtl?: boolean } = {}): ViewFactory {
  // Which side of the rail the reader is on.
  const way = rtl ? -1 : 1;

  return (tools) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 1, 200);
    const bench = new Group();
    bench.rotation.y = rtl ? Math.PI : 0;
    scene.add(bench);
    bench.updateMatrixWorld();

    const chrome = tools.chrome();
    const steel = gunmetalMaterial(tools.environment, { color: "#5a5a5a", roughness: 0.3 });
    const black = inkMaterial(tools.environment, { color: "#0b0b0b", roughness: 0.5 });
    // Darker than the site's smoked glass, and duller: it has to read as what dims the beam, whatever the studio puts on it.
    const smoked = new MeshPhysicalMaterial({
      color: "#0e0e0e",
      metalness: 0.1,
      roughness: 0.16,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      clearcoat: 0.6,
      clearcoatRoughness: 0.08,
      envMap: tools.environment,
      envMapIntensity: 0.45,
    });
    const glass = new MeshPhysicalMaterial({
      color: "#dde6ea",
      metalness: 0,
      roughness: 0.04,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMap: tools.environment,
      envMapIntensity: 1.4,
    });
    const lit = new MeshBasicMaterial({ color: 0xffffff });
    const page = pageTexture(rtl);
    const made: BufferGeometry[] = [];
    const used: Material[] = [chrome, steel, black, smoked, glass, lit];
    const add = (geometry: BufferGeometry, material: Material, to: Group = bench) => {
      made.push(geometry);
      const mesh = new Mesh(geometry, material);
      to.add(mesh);
      return mesh;
    };
    const flat = { bevelEnabled: false };

    // ——— The rail, its feet, and the scale along the reader's edge of it ———
    add(
      merge([
        slab(roundedRect(3.5, 0.07, 0.012, -0.13, -0.035), 0.18, edge("round", 0.008)),
        ...[-1.7, 1.42].map((x) => slab(roundedRect(0.16, 0.04, 0.01, x, -0.09), 0.56, edge("round", 0.006))),
      ]),
      chrome,
    );
    const ticks: BufferGeometry[] = [];
    for (let i = 0; i <= 66; i += 1) {
      const long = i % 5 === 0 ? 0.05 : 0.025;
      ticks.push(new BoxGeometry(0.004, 0.002, long).translate(-1.8 + i * 0.05, 0.001, way * (0.09 - long / 2)));
    }
    add(merge(ticks), black);

    /** A carriage on the rail with its clamp screw on the reader's side, and a post up from it. */
    const carriage = (x: number, post: number, to: Group = bench) =>
      add(
        merge([
          slab(roundedRect(0.18, 0.05, 0.01, x, 0.025), 0.27, edge("round", 0.006)),
          lathe([
            [0, 0.05],
            [0.022, 0.05],
            [0.022, post],
            [0, post],
          ]).translate(x, 0, 0),
          lathe([
            [0, 0],
            [0.024, 0],
            [0.024, 0.035],
            [0, 0.035],
          ])
            .rotateX((way * Math.PI) / 2)
            .translate(x, 0.025, way * 0.14),
        ]),
        chrome,
        to,
      );

    // ——— The lamp ———
    carriage(AT.lamp, AXIS - 0.1);
    add(
      along([
        [0, 0],
        [0.095, 0],
        [0.11, 0.015],
        [0.11, 0.22],
        [0.095, 0.25],
        [0.08, 0.25],
        [0.08, 0.22],
        [0, 0.22],
      ]).translate(AT.lamp - 0.14, AXIS, 0),
      chrome,
    );
    add(
      along([
        [0, 0],
        [0.078, 0],
        [0.078, 0.004],
        [0, 0.004],
      ]).translate(AT.lamp + 0.085, AXIS, 0),
      lit,
    );

    // ——— The site: a slide in a frame, with the page on its glass ———
    carriage(AT.slide, AXIS - 0.24);
    const mount = roundedRect(SLIDE.wide + 0.07, SLIDE.high + 0.07, 0.03);
    mount.holes.push(hole(roundedRect(SLIDE.wide, SLIDE.high, 0.012)));
    add(across(slab(mount, 0.016, edge("round", 0.004))).translate(AT.slide, AXIS, 0), chrome);
    const drawn = new MeshBasicMaterial({ map: page, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false });
    used.push(drawn);
    add(across(new PlaneGeometry(SLIDE.wide, SLIDE.high)).translate(AT.slide - 0.002, AXIS, 0), glass);
    add(across(new PlaneGeometry(SLIDE.wide, SLIDE.high)).translate(AT.slide - 0.004, AXIS, 0), drawn);

    // ——— The page's weight: a smoked plate on a hinge, folded down out of the beam ———
    carriage(AT.filter, AXIS - FILTER.hinge - 0.01);
    const filter = new Group();
    filter.position.set(AT.filter, AXIS - FILTER.hinge, 0);
    bench.add(filter);
    const holder = roundedRect(FILTER.wide + 0.05, FILTER.high + 0.05, 0.02, 0, FILTER.hinge);
    holder.holes.push(hole(roundedRect(FILTER.wide, FILTER.high, 0.01, 0, FILTER.hinge)));
    add(across(slab(holder, 0.012, edge("round", 0.003))), chrome, filter);
    add(across(new PlaneGeometry(FILTER.wide, FILTER.high)).translate(0, FILTER.hinge, 0), smoked, filter);

    // ——— The lens, on a carriage that slides ———
    const lens = new Group();
    lens.position.x = AT.lens;
    bench.add(lens);
    carriage(0, AXIS - 0.22, lens);
    add(
      along([
        [0.172, -0.03],
        [0.215, -0.03],
        [0.232, -0.014],
        [0.232, 0.014],
        [0.215, 0.03],
        [0.172, 0.03],
        [0.172, -0.03],
      ]).translate(0, AXIS, 0),
      chrome,
      lens,
    );
    add(
      along([
        [0, -0.034],
        [0.09, -0.027],
        [0.172, -0.006],
        [0.172, 0.006],
        [0.09, 0.027],
        [0, 0.034],
      ]).translate(0, AXIS, 0),
      glass,
      lens,
    );

    // ——— What blocks the search engine: a stop, and a flap hung over the upper half of it that lifts clear ———
    carriage(AT.stop, AXIS - 0.19);
    const ring = disc(0.2);
    ring.holes.push(hole(disc(0.135), 48));
    add(across(slab(ring, 0.016, edge("round", 0.004))).translate(AT.stop, AXIS, 0), chrome);
    const blade = new Group();
    blade.position.set(AT.stop - 0.018, AXIS + 0.2, 0);
    bench.add(blade);
    add(across(slab(roundedRect(0.36, 0.2, 0.02, 0, -0.1), 0.008, flat)), steel, blade);
    add(
      lathe([
        [0, -0.2],
        [0.011, -0.2],
        [0.011, 0.2],
        [0, 0.2],
      ]).rotateX(Math.PI / 2),
      chrome,
      blade,
    );

    // ——— The screen: a phone's page, as it arrives ———
    carriage(AT.screen, AXIS - SCREEN.high / 2 - 0.03);
    const bezel = roundedRect(SCREEN.wide + 0.08, SCREEN.high + 0.08, 0.05);
    bezel.holes.push(hole(roundedRect(SCREEN.wide, SCREEN.high, 0.02)));
    add(
      merge([
        across(slab(bezel, 0.024, edge("round", 0.006))).translate(AT.screen, AXIS, 0),
        across(slab(roundedRect(SCREEN.wide + 0.06, SCREEN.high + 0.06, 0.04), 0.01, flat)).translate(AT.screen + 0.012, AXIS, 0),
      ]),
      chrome,
    );
    // What reaches the screen: the page out of focus by `uBlur`, as bright as `uDim`, its top lost to the blade by `uCut`, and the line it is read by at `uScan`.
    const arrives = { uBlur: { value: BLUR }, uDim: { value: 0.4 }, uCut: { value: 1 }, uScan: { value: -1 } };
    const face = new MeshBasicMaterial({ map: page });
    face.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, arrives);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uBlur;\nuniform float uDim;\nuniform float uCut;\nuniform float uScan;")
        .replace(
          "#include <map_fragment>",
          `
          vec2 spread = exp2( uBlur ) * 0.6 / vec2( 512.0, 1024.0 );
          vec3 read = vec3( 0.0 );
          for ( int i = -1; i <= 1; i ++ ) for ( int j = -1; j <= 1; j ++ ) read += texture2D( map, vMapUv + vec2( float( i ), float( j ) ) * spread, uBlur ).rgb;
          float edge = 1.0 - 0.47 * uCut;
          float kept = 1.0 - smoothstep( edge - 0.05, edge + 0.05, vMapUv.y ) * step( 0.002, uCut );
          float line = 1.0 - smoothstep( 0.0, 0.012, abs( vMapUv.y - uScan ) );
          diffuseColor.rgb = vec3( 0.012 ) + read / 9.0 * uDim * kept + line * 0.85;
          `,
        );
    };
    used.push(face);
    add(across(new PlaneGeometry(SCREEN.wide, SCREEN.high)).translate(AT.screen - 0.004, AXIS, 0), face);

    // The record: a rule up the reader's side of the screen, a fixed mark at the baseline, and a slider that leaves it.
    const ruleZ = way * (SCREEN.wide / 2 + 0.085);
    const ruleFoot = AXIS - SCREEN.high / 2 + 0.01;
    add(new BoxGeometry(0.01, SCREEN.high, 0.03).translate(AT.screen, AXIS, ruleZ), chrome);
    const marksOnRule: BufferGeometry[] = [];
    for (let i = 0; i <= RULE.marks; i += 1)
      marksOnRule.push(new BoxGeometry(0.002, 0.003, i % 5 === 0 ? 0.03 : 0.016).translate(AT.screen - 0.006, ruleFoot + i * RULE.step, ruleZ));
    const baseY = ruleFoot + RULE.base * RULE.step;
    marksOnRule.push(new BoxGeometry(0.014, 0.008, 0.07).translate(AT.screen - 0.004, baseY, ruleZ + way * 0.02));
    add(merge(marksOnRule), black);
    const slider = add(new BoxGeometry(0.03, 0.026, 0.05), lit);
    slider.position.set(AT.screen - 0.008, baseY + 0.02, ruleZ);

    // ——— The beam: hairlines from the slide's corners through the lens to the screen's ———
    const beam = new BufferGeometry();
    const rays = new Float32Array(17 * 2 * 3);
    beam.setAttribute("position", new Float32BufferAttribute(rays, 3));
    made.push(beam);
    const ray = new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 });
    used.push(ray);
    const lines = new LineSegments(beam, ray);
    lines.frustumCulled = false;
    bench.add(lines);

    // ——— Where things are, and where the page wants them ———
    const now: Record<Move, number> = { blade: 0, filter: 0, focus: 0, slider: 0 };
    let level: BenchLevel = 0;
    let layout: BenchLayout = "band";
    let scan = -1;
    let scanned = false;
    let fitted = "";
    let dirty = true;
    let seenLeft = NaN;
    let seenTop = NaN;
    let report: ((marks: BenchMarks) => void) | null = null;
    let done: ((move: Move, done: boolean) => void) | null = null;
    const from = new Vector3();
    const through = new Vector3();
    const to = new Vector3();

    /** Everything that follows from where the four moves are. */
    const pose = () => {
      const open = inOut(now.blade);
      const down = inOut(now.filter);
      const sharp = inOut(now.focus);
      blade.rotation.z = -1.5 * open;
      filter.rotation.z = -(Math.PI / 2 - 0.04) * down;
      lens.position.x = AT.lens + FOCUS * sharp;
      slider.position.y = baseY + 0.02 + (RULE.climb * RULE.step - 0.02) * inOut(now.slider);
      arrives.uCut.value = 1 - open;
      arrives.uDim.value = 0.4 + 0.6 * down;
      arrives.uBlur.value = BLUR * (1 - sharp);
      ray.opacity = 0.26 + 0.2 * down;

      // Through the lens the picture is turned over; the blade stops what is on its way up.
      let o = 0;
      const put = (a: Vector3, b: Vector3) => {
        rays[o++] = a.x;
        rays[o++] = a.y;
        rays[o++] = a.z;
        rays[o++] = b.x;
        rays[o++] = b.y;
        rays[o++] = b.z;
      };
      through.set(lens.position.x, AXIS, 0);
      const stopped = (AT.stop - 0.02 - through.x) / (AT.screen - through.x);
      for (const sy of [-1, 1])
        for (const sz of [-1, 1]) {
          from.set(AT.slide, AXIS + (sy * SLIDE.high) / 2, (sz * SLIDE.wide) / 2);
          to.set(AT.screen - 0.006, AXIS - (sy * SCREEN.high) / 2, (-sz * SCREEN.wide) / 2)
            .sub(through)
            .multiplyScalar(sy < 0 ? stopped + (1 - stopped) * open : 1)
            .add(through);
          put(from, through);
          put(through, to);
        }
      from.set(AT.lamp + 0.09, AXIS, 0);
      to.set(AT.slide, AXIS, 0);
      put(from, to);
      beam.attributes.position.needsUpdate = true;
      dirty = true;
    };
    pose();

    // ——— The camera: the whole bench, and the room its baseline's name takes beside the rule, fitted to the view ———
    const fit: Vector3[] = [];
    for (const x of [-1.9, 1.64]) for (const z of [-0.29, 0.29]) fit.push(new Vector3(x, -0.11, z));
    for (const z of [-0.11, 0.11]) fit.push(new Vector3(AT.lamp - 0.14, AXIS + 0.11, z));
    for (const z of [-0.17, 0.17]) fit.push(new Vector3(AT.slide, AXIS + SLIDE.high / 2 + 0.04, z));
    for (const z of [-SCREEN.wide / 2 - 0.05, ruleZ + way * 0.03])
      for (const y of [-1, 1]) fit.push(new Vector3(AT.screen, AXIS + y * (SCREEN.high / 2 + 0.05), z));
    fit.push(new Vector3(lens.position.x, AXIS + 0.24, 0));
    for (const point of fit) bench.localToWorld(point);
    const aside = new Vector3();
    fit.push(aside);
    const aim = new Vector3();
    const dir = new Vector3();
    const right = new Vector3();
    const up = new Vector3();
    const point = new Vector3();
    let distance = 16;
    const frame = (width: number, height: number) => {
      const { yaw, pitch, room } = SEEN[layout];
      bench.localToWorld(aside.set(AT.screen, baseY, ruleZ + way * SEEN[layout].aside));
      const a = MathUtils.degToRad(yaw * way);
      const b = MathUtils.degToRad(pitch);
      const half = Math.tan(MathUtils.degToRad(FOV / 2));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // From the lamp's end, so the screen faces the reader.
      dir.set(-Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
      aim.set(0, 0.4, 0);
      distance = 16;
      const side = Math.min(0.4, (2 * room[0]) / width);
      const top = Math.min(0.5, (2 * room[1]) / height);
      const bottom = Math.min(0.5, (2 * room[2]) / height);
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
        const scale = Math.max((maxX - minX) / (2 - 2 * side), (maxY - minY) / (2 - top - bottom));
        distance *= scale;
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        aim
          .addScaledVector(right, ((minX + maxX) / 2 / scale) * distance * half * camera.aspect)
          .addScaledVector(up, ((minY + maxY) / 2 / scale - (bottom - top) / 2) * distance * half);
      }
      camera.position.copy(aim).addScaledVector(dir, distance);
      camera.lookAt(aim);
      camera.updateMatrixWorld();
    };

    const marks: BenchMarks = {
      unit: 0,
      at: { slide: { x: 0, y: 0 }, filter: { x: 0, y: 0 }, lens: { x: 0, y: 0 }, stop: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, base: { x: 0, y: 0 } },
    };
    const mark = (name: BenchPart, x: number, y: number, z: number, rect: DOMRect) => {
      bench.localToWorld(point.set(x, y, z)).project(camera);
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

      // One thing at a time: what is to be undone goes first, last move first; then what is to be done, in order.
      const wanted = (move: Move) => (level >= AT_LEVEL[move] ? 1 : 0);
      if (calm) {
        scan = -1;
        scanned = level >= 1;
        let changed = false;
        for (const move of MOVES) {
          if (now[move] === wanted(move)) continue;
          now[move] = wanted(move);
          done?.(move, now[move] === 1);
          changed = true;
        }
        if (changed) pose();
      } else {
        const back = [...MOVES].reverse().find((move) => now[move] > wanted(move));
        const forth = MOVES.find((move) => now[move] < wanted(move));
        if (level === 0) scanned = false;
        if (back) {
          const before = now[back];
          now[back] = Math.max(0, before - step / TAKES[back]);
          if (before === 1) done?.(back, false);
          pose();
        } else if (level >= 1 && !scanned) {
          // The page is read once, from its top down, before anything is put right.
          scan = scan < 0 ? 0 : scan + step / SCAN;
          if (scan >= 1) {
            scan = -1;
            scanned = true;
          }
        } else if (forth) {
          now[forth] = Math.min(1, now[forth] + step / TAKES[forth]);
          if (now[forth] === 1) {
            done?.(forth, true);
            cue("tick");
          }
          pose();
        }
      }
      arrives.uScan.value = scan < 0 ? -1 : 1.02 - 1.04 * inOut(scan);

      if (rect.left !== seenLeft || rect.top !== seenTop) {
        seenLeft = rect.left;
        seenTop = rect.top;
        dirty = true;
      }
      if (!report || !dirty) return;
      dirty = false;
      marks.unit = height / (2 * distance * Math.tan(MathUtils.degToRad(FOV / 2)));
      const open = inOut(now.blade);
      const down = inOut(now.filter);
      const { lift } = SEEN[layout];
      mark("slide", AT.slide, AXIS + SLIDE.high / 2 + 0.1, 0, rect);
      mark("filter", AT.filter + 0.17 * down, AXIS + FILTER.hinge + 0.09 + (lift + 0.04) * (1 - down) - 0.34 * down, way * 0.26 * down, rect);
      mark("lens", lens.position.x, AXIS + 0.3, 0, rect);
      mark("stop", AT.stop, AXIS + 0.27 + lift + 0.04 * open, 0, rect);
      mark("screen", AT.screen, AXIS + SCREEN.high / 2 + 0.11, 0, rect);
      mark("base", AT.screen, baseY, ruleZ + way * 0.07, rect);
      report(marks);
    };

    return {
      scene,
      camera,
      update,
      studio: [0.16, 0.5],
      setLayout: (next) => {
        layout = next;
      },
      setLevel: (next, at) => {
        level = next;
        if (!at) return;
        scan = -1;
        scanned = level >= 1;
        for (const move of MOVES) {
          const wanted = level >= AT_LEVEL[move] ? 1 : 0;
          if (now[move] !== wanted) done?.(move, wanted === 1);
          now[move] = wanted;
        }
        pose();
      },
      onMarks: (fn) => {
        report = fn;
        dirty = true;
      },
      onDone: (fn) => {
        done = fn;
      },
      dispose: () => {
        for (const geometry of made) geometry.dispose();
        for (const material of used) material.dispose();
        page.dispose();
      },
    } satisfies BenchView;
  };
}
