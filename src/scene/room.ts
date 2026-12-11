// The room around the tank: a small bedroom laid out from the owner's floor plan, widened to 5 × 3 m (1 unit = 10 cm). The tank
// stands on its drawer-and-door stand under the window; the desk (monitor, keyboard, mouse, laptop) and its chair are
// against the wall to its right with the messy bed beyond, the bookshelf and wardrobe on the left, and a closed door.
// Ivory white walls and a light oak floor. Faces the camera can never see in play are dropped. All vertex-coloured geometry built in code (the
// furniture itself is in furniture.ts), merged into a few meshes.
import type { MeshBasicMaterialParameters } from "three";
import { AdditiveBlending, Box3, BufferAttribute, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, FrontSide, Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, PlaneGeometry, Ray, Shape, SphereGeometry, SRGBColorSpace, Texture, TextureLoader, Vector3 } from "three";
import { TANK } from "../config";
import { paint, merge } from "../models/geo";
import { decorMat as tankDecorMat } from "./materials";
import { createSky } from "./sky";
import { bed, box, chair, closet, col, desk, door, lightPool, pottedPlant, shelf, trashCan, windowSet, type Part } from "./furniture";

export interface Room {
  /** everything in the room (always visible) */
  group: Group;
  /** the wall on the room's open side, with the door: only drawn while the camera is inside the room */
  povOnly: Group;
  /** the ceiling and its light: drawn in the 3D views, even while the camera is still flying in from outside */
  overhead: Group;
  /** z of the room's far wall: a camera beyond it is outside the 3D room */
  frontZ: number;
  /** the inside of the room: a camera swung round the tank must stay within it */
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number; zMin: number; zMax: number };
  /** the picture frame's window, for holding it (never drawn) */
  photoHit: Mesh;
  /** show the player's own picture (a data URL) in the frame, or the fish drawing again */
  setPhoto(url: string | undefined): void;
  /** hide each piece of furniture that stands between the camera and the tank (free flight: only one the camera is inside) */
  cutaway(cam: Vector3, freeFly: boolean, wide?: boolean): void;
  /**
   * Follow the clock: the sky, sun, moon and clouds outside the window, and the room's own lights. `hour` 0..24,
   * `night` 0 (day) .. 1 (night), `lights` 0 (off) .. 1 (on) for the ceiling lamp and the screens, `time` the play
   * clock in seconds (the clouds drift by it).
   */
  setTime(hour: number, night: number, lights: number, time: number): void;
}

/** the room's own lit material (a copy, so the Tank Light's colour can be cancelled out on the furniture without touching the tank's decor) */
const decorMat = tankDecorMat.clone();
export const roomLitMat = decorMat;
// The room is outside the water: the scene's water fog stops at the glass. Seen from inside the tank (the fish's-eye
// view) the whole room takes one even tint instead (see main.ts), shared by every room material through this colour
decorMat.fog = false;
export const roomTint = new Color(1, 1, 1);

const sstep = MathUtils.smoothstep;
/** a soft light pool's material: added on top of whatever it lies on (its colour sets how strong it is) */
const additive = () => new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, color: 0x000000 });
const basic = (extra: MeshBasicMaterialParameters = {}) => {
  const m = new MeshBasicMaterial({ vertexColors: true, fog: false, ...extra });
  if (extra.color === undefined) m.color = roomTint;
  return m;
};
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const CREAM = 0xfbf4e4;
const GLOW = new Color(0xffe2b0); // the ceiling light's warm white

/** A hand-drawn fish: one looping line for the body and tail, a dot eye and a little smile. Centred, facing +z. */
function fishDoodle(): BufferGeometry[] {
  const INK = 0x1c1a1a, S = 0.0096;
  // points are traced off the drawing in its own pixels (y down)
  const at = (x: number, y: number) => new Vector3((x - 42) * S, (35 - y) * S, 0);
  const out: BufferGeometry[] = [];
  const dot = (p: Vector3, r: number) => out.push(paint(new CircleGeometry(r, 6), col(INK)).translate(p.x, p.y, p.z));
  const line = (pts: [number, number][], width = 0.017) => {
    const path = new CatmullRomCurve3(pts.map(([x, y]) => at(x, y)), false, "centripetal").getPoints(pts.length * 8);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      const len = a.distanceTo(b);
      const seg = new PlaneGeometry(len, width).rotateZ(Math.atan2(b.y - a.y, b.x - a.x)).translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
      out.push(paint(seg, col(INK)));
    }
    for (const p of path) dot(p, width / 2); // round the joints and ends
  };
  // one stroke from the tail's lower tip, over the body, round the nose and under to the upper tip
  line([[80, 51], [71, 45], [60, 35], [47, 24], [32, 18], [18, 19], [8, 25], [4, 35], [8, 45], [19, 52], [33, 52], [48, 46], [60, 35], [70, 25], [79, 18]]);
  line([[79, 18], [81, 34], [80, 51]]); // the tail's back edge
  line([[12, 40], [16, 43], [21, 40]], 0.012); // smile
  dot(at(15, 32), 0.022); // eye
  return out;
}

/** the photo stand: frame size, how far it leans back, the border round its window and its turn toward the tank */
const STAND = { W: 1.15, H: 1.77, T: 0.14, LEAN: 0.17, BORDER: 0.13, TURN: -0.32 };

/** the window's picture and hold target, set into the stand the same way its parts are */
function photoWindow() {
  const { W, H, T, LEAN, BORDER, TURN } = STAND;
  const w = W - BORDER * 2 + 0.04, h = H - BORDER * 2 + 0.04;
  const stand = new Group();
  stand.rotation.y = TURN;
  const lean = new Group();
  lean.position.y = T * Math.sin(LEAN);
  lean.rotation.x = -LEAN;
  stand.add(lean);
  const material = new MeshStandardMaterial({ roughness: 0.8, fog: false });
  material.color = roomLitMat.color; // the Tank Light's colour is cancelled on it like on the rest of the room
  const picture = new Mesh(new PlaneGeometry(w, h), material);
  picture.position.set(0, H / 2, -0.043); // just in front of the card with the drawing on it
  picture.visible = false;
  const hit = new Mesh(new PlaneGeometry(W, H), new MeshBasicMaterial({ visible: false, side: DoubleSide }));
  hit.position.set(0, H / 2, 0.01);
  lean.add(picture, hit);
  const setPhoto = (url: string | undefined) => {
    material.map?.dispose();
    material.map = null;
    picture.visible = false;
    material.needsUpdate = true;
    if (!url) return;
    const texture: Texture = new TextureLoader().load(url, () => {
      if (material.map === texture) picture.visible = true; // (a newer picture may have replaced it meanwhile)
    });
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    material.map = texture;
  };
  return { stand, hit, setPhoto };
}

/**
 * A black L-shaped photo stand: a frame with one tall window, leaning back, and a flat foot behind it that curves up into
 * its back.
 * It stands on y = 0, facing +z.
 */
function photoStand(): BufferGeometry[] {
  const { W, H, T, LEAN, BORDER } = STAND, FOOT = 0.6, RISE = 0.34;
  const BLACK = 0x1d1d21;
  const ww = W - BORDER * 2, wh = H - BORDER * 2, wy = BORDER, r = 0.08; // the same border all round

  // the frame's face, with a rounded window
  const face = new Shape();
  face.moveTo(-W / 2, 0).lineTo(W / 2, 0).lineTo(W / 2, H).lineTo(-W / 2, H).closePath();
  const x0 = -ww / 2, x1 = ww / 2, y1 = wy + wh;
  const hole = new Path();
  hole.moveTo(x0, wy + r).lineTo(x0, y1 - r).quadraticCurveTo(x0, y1, x0 + r, y1);
  hole.lineTo(x1 - r, y1).quadraticCurveTo(x1, y1, x1, y1 - r);
  hole.lineTo(x1, wy + r).quadraticCurveTo(x1, wy, x1 - r, wy);
  hole.lineTo(x0 + r, wy).quadraticCurveTo(x0, wy, x0, wy + r);
  face.holes.push(hole);
  const parts = [
    paint(new ExtrudeGeometry(face, { depth: T, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -T), col(BLACK)),
    box(W - 0.06, H - 0.06, 0.02, BLACK, 0, H / 2, -T + 0.025), // back plate, just inside so it never flickers against the frame
    box(W - 0.2, 0.006, 0.025, 0x050506, 0, H + 0.003, -T / 2), // the slot the picture slides into
  ];

  // the card, set a little way into the window, with the fish doodle in the middle
  parts.push(paint(new PlaneGeometry(ww + 0.04, wh + 0.04), col(0xf4f2ec)).translate(0, wy + wh / 2, -0.05));
  for (const g of fishDoodle()) parts.push(g.translate(0, wy + wh / 2, -0.046));

  // lean the frame back, with its back bottom edge on the table
  const lift = T * Math.sin(LEAN);
  for (const g of parts) g.rotateX(-LEAN).translate(0, lift, 0);

  // the foot, drawn side on (x is depth, y is height) and extruded across the frame's width
  const back = T * Math.cos(LEAN); // where the frame's back face meets the table
  const onBack = (y: number, in_ = 0) => [-y * Math.sin(LEAN) - back + in_, y * Math.cos(LEAN)] as const;
  const foot = new Shape();
  foot.moveTo(-back + 0.05, 0).lineTo(-back - FOOT, 0).lineTo(-back - FOOT, 0.04).lineTo(-back - 0.28, 0.06);
  foot.quadraticCurveTo(...onBack(0.05, -0.03), ...onBack(RISE, -0.004));
  foot.lineTo(...onBack(RISE, 0.05)).closePath(); // ends inside the frame's back, behind the picture
  parts.push(paint(new ExtrudeGeometry(foot, { depth: W, bevelEnabled: false, curveSegments: 10 }).rotateY(-Math.PI / 2).translate(W / 2, 0, 0), col(0x25252a)));
  return parts;
}

/** plan centimetres per world unit: the room is laid out from the floor plan, widened to 500 × 300 cm so the desk stands well clear of the tank
 * (X west → east, Y north → south) */
const CM = 10;
const PLAN = { X: 500, Y: 300 };

/** a piece of furniture the camera may need to see past: hidden while it stands between the camera and the tank */
interface Prop {
  obj: Group;
  boxes: Box3[];
}

export function createRoom(): Room {
  const group = new Group();
  const povOnly = new Group();
  const overhead = new Group();
  const D = TANK.d;
  // The tank stands under the window: its back faces the plan's north wall. +x runs east toward the desk and the bed's
  // headboard, +z south toward the room's open side (where the camera stands), so the bookshelf and wardrobe are on
  // the left of the front view and the desk on the right.
  const wallZ = -D / 2 - 1.0; // room behind the tank for the gear on its back rim and the window sill
  const floorY = -6.7, ceilY = floorY + 25, H = ceilY - floorY; // a 2.5 m ceiling
  // the stand is long enough for the tank, books one side, the photo stand and a plant the other (and an escaped snail)
  const standL = TANK.w + 5.4;
  const Xt = 202; // plan X of the tank's middle: centred under the window
  const wX = -Xt / CM, eX = (PLAN.X - Xt) / CM, southZ = wallZ + PLAN.Y / CM;
  const px = (X: number) => (X - Xt) / CM;
  const pz = (Y: number) => wallZ + Y / CM;
  const props: Prop[] = [];
  const screens: MeshBasicMaterial[] = [], screenPools: MeshBasicMaterial[] = [];

  // ------------------------------------------------------------------ walls
  // Each wall is built flat (u along it, v up from the floor, facing +z) and then stood in place.
  const rotY = (a: number) => new Matrix4().makeRotationY(a);
  const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
  const WALLS = {
    north: { len: eX - wX, m: at(wX, floorY, wallZ) }, // behind the tank; u = plan X
    east: { len: southZ - wallZ, m: at(eX, floorY, wallZ).multiply(rotY(-Math.PI / 2)) }, // u = plan Y
    south: { len: eX - wX, m: at(eX, floorY, southZ).multiply(rotY(Math.PI)) }, // u = 400 - plan X
    west: { len: southZ - wallZ, m: at(wX, floorY, southZ).multiply(rotY(Math.PI / 2)) }, // u = 300 - plan Y
  };
  type Hole = { u0: number; u1: number; v0: number; v1: number };
  const WINDOW: Hole = { u0: 115 / CM, u1: 285 / CM, v0: 9.5, v1: 19.5 }; // north wall, behind the tank
  const DOOR = { u0: (PLAN.X - 194) / CM, u1: (PLAN.X - 110) / CM, h: 20.6 }; // south wall, well along from the wardrobe in the corner

  // Plain ivory white walls: a few flat quads each, cut only where the shading changes (a touch deeper near the floor,
  // the ceiling and into the corners)
  const wallParts = (len: number, hole?: Hole) => {
    const out: BufferGeometry[] = [];
    const rect = (u0: number, u1: number, v0: number, v1: number) => {
      if (u1 - u0 < 1e-3 || v1 - v0 < 1e-3) return;
      const cols = [u0, ...[1.5, 3, len - 3, len - 1.5].filter((u) => u > u0 + 1e-3 && u < u1 - 1e-3), u1];
      const rows = [v0, ...[3, 6, H - 3].filter((v) => v > v0 + 1e-3 && v < v1 - 1e-3), v1];
      for (let i = 0; i + 1 < cols.length; i++) {
        const a = cols[i], b = cols[i + 1];
        for (let j = 0; j + 1 < rows.length; j++) {
          const g = new PlaneGeometry(b - a, rows[j + 1] - rows[j]).translate((a + b) / 2, (rows[j] + rows[j + 1]) / 2, 0);
          out.push(paint(g, (u, v, _z, o) => {
            o.setHex(0xfffff0);
            o.multiplyScalar(0.9 + 0.1 * sstep(v, 0, 6));
            o.multiplyScalar(0.84 + 0.16 * sstep(Math.min(u, len - u), 0, 3));
            o.multiplyScalar(0.92 + 0.08 * sstep(H - v, 0, 3));
          }));
        }
      }
    };
    if (!hole) rect(0, len, 0, H);
    else {
      rect(0, hole.u0, 0, H);
      rect(hole.u1, len, 0, H);
      rect(hole.u0, hole.u1, 0, hole.v0);
      rect(hole.u0, hole.u1, hole.v1, H);
    }
    return out;
  };
  const shellMat = basic();
  for (const [name, w] of Object.entries(WALLS)) {
    const shell = wallParts(w.len, name === "north" ? WINDOW : undefined);
    for (const g of shell) g.applyMatrix4(w.m);
    // the wall on the room's open side (the front camera looks in past it) only shows once the camera is inside
    (name === "south" ? povOnly : group).add(new Mesh(merge(shell), shellMat));
  }

  // the window behind the tank (north wall) and the door (south wall, open side: with its wall)
  const win = windowSet(WINDOW.u0, WINDOW.u1, WINDOW.v0, WINDOW.v1, CREAM);
  for (const g of [...win.lit, ...win.glass]) g.applyMatrix4(WALLS.north.m);
  group.add(new Mesh(merge(win.lit), decorMat)); // (the view outside follows the clock: see "time of day" below)
  const glass = new Mesh(merge(win.glass), basic({ color: 0xcfeaf5, transparent: true, opacity: 0.14, depthWrite: false }));
  group.add(glass);
  const doorParts = door(DOOR.u0, DOOR.u1, DOOR.h, CREAM, true); // its handle away from the wardrobe
  for (const g of doorParts) g.applyMatrix4(WALLS.south.m);
  povOnly.add(new Mesh(merge(doorParts), decorMat));

  // ------------------------------------------------------------------ floor and ceiling
  const fd = southZ - wallZ, midZ = (wallZ + southZ) / 2;
  // Light natural oak boards running away from the camera, cut to different lengths with their end joints staggered
  // from row to row; each board a slightly different honey tone with a soft streak of grain down it. The thin gaps
  // between them show the darker seam colour underneath
  const planks: BufferGeometry[] = [paint(new PlaneGeometry(eX - wX, fd).rotateX(-Math.PI / 2).translate((wX + eX) / 2, floorY - 0.01, midZ), col(0x9c7a4e))];
  const PW = 1.25, GAP = 0.04;
  for (let x0 = wX, k = 0; x0 < eX - 0.05; x0 += PW, k++) {
    const w = Math.min(PW, eX - x0) - GAP;
    let z0 = wallZ - hash(k * 3 + 1) * 9; // start each row part-way through a board, so the joints don't line up
    for (let j = 0; z0 < southZ - 0.05; j++) {
      const len = 7 + hash(k * 17 + j * 5) * 9;
      const a = Math.max(z0, wallZ), b = Math.min(z0 + len, southZ) - GAP;
      z0 += len;
      if (b - a < 0.3) continue;
      const v = hash(k * 31 + j * 7 + 2), grain = hash(k * 13 + j * 11) - 0.5, atWall = a <= wallZ + 1e-3 || b >= southZ - GAP - 1e-3;
      planks.push(
        paint(new PlaneGeometry(w, b - a, 2, atWall ? 4 : 2).rotateX(-Math.PI / 2).translate(x0 + GAP / 2 + w / 2, floorY, (a + b) / 2), (x, _y, z, o) => {
          o.setHex(0xd8bf95).offsetHSL((v - 0.5) * 0.025, (v - 0.5) * 0.08, (v - 0.5) * 0.1);
          // the grain: the board's middle a touch lighter or darker than its edges
          const mid = 1 - Math.abs((x - x0 - GAP / 2 - w / 2) / (w / 2));
          o.offsetHSL(0, 0, mid * grain * 0.06);
          o.multiplyScalar(1 - 0.22 * (1 - sstep(Math.min(x - wX, eX - x, z - wallZ, southZ - z), 0, 3))); // darker along the walls
        }),
      );
    }
  }
  group.add(new Mesh(merge(planks), basic()));
  // the ceiling (the lamp's warm glow on it is a light of its own, which switches off: see "time of day" below)
  const lightX = (wX + eX) / 2, lightZ = midZ;
  const ceil = paint(new PlaneGeometry(eX - wX, fd), col(0xf3f1ea));
  ceil.rotateX(Math.PI / 2).translate(lightX, ceilY, midZ);
  overhead.add(new Mesh(ceil, shellMat));

  // ------------------------------------------------------------------ the tank stand (spot 7 on the plan)
  // its back runs to the wall, past the gap left behind the tank
  const back = wallZ + 0.05, front = D / 2 + 0.4, bodyD = front - back, bodyZ = (front + back) / 2;
  const slabBack = wallZ + 0.02, slabFront = D / 2 + 0.8;
  const sb: BufferGeometry[] = [
    box(standL + 0.6, 0.35, slabFront - slabBack, 0xd9a566, 0, -0.55, (slabFront + slabBack) / 2, "z"), // top slab
    box(standL, 6, bodyD, 0x9a6540, 0, -3.7, bodyZ, "zY"), // body (its back is to the wall, its top under the slab)
    box(standL, 0.5, bodyD - 0.2, 0x5a3a24, 0, floorY + 0.25, bodyZ, "zy"), // plinth
  ];
  const panels = Math.max(2, Math.round(standL / 4.2)), panelW = standL / panels;
  for (let i = 0; i < panels; i++) {
    const x = -standL / 2 + panelW * (i + 0.5);
    sb.push(box(panelW - 0.28, 1.0, 0.1, 0xb27a4c, x, -1.4, front + 0.05)); // drawer front
    sb.push(box(0.5, 0.12, 0.14, 0xf0cf7a, x, -1.4, front + 0.14)); // drawer pull
    sb.push(box(panelW - 0.28, 3.95, 0.1, 0xb27a4c, x, -4.2, front + 0.05)); // door
    sb.push(box(panelW - 0.9, 3.3, 0.05, 0x9c6a43, x, -4.2, front + 0.11)); // raised panel
    const hx = x + (i % 2 === 0 ? 1 : -1) * (panelW / 2 - 0.5);
    sb.push(paint(new SphereGeometry(0.16, 10, 8), col(0xf0cf7a)).translate(hx, -3.2, front + 0.2)); // knob
  }
  group.add(new Mesh(merge(sb), decorMat));

  // things on the stand: the photo stand and a plant right of the tank (and a trash can on the floor at its right end)
  const topY = -0.375;
  const decor: BufferGeometry[] = [];
  for (const g of trashCan()) decor.push(g.translate(standL / 2 + 1.75, floorY, 0.4));
  const plantX = TANK.w / 2 + 2.05, plantZ = -0.95;
  decor.push(...pottedPlant(plantX, topY, plantZ, 1, 7, true));
  // photo stand just off the tank's right side, turned a little toward the tank: near enough to see (and hold) on a narrow screen
  const photoX = TANK.w / 2 + 1.05;
  for (const g of photoStand()) decor.push(g.rotateY(STAND.TURN).translate(photoX, topY, 0.9));
  const photo = photoWindow();
  photo.stand.position.set(photoX, topY, 0.9);
  group.add(photo.stand);
  group.add(new Mesh(merge(decor), decorMat));

  // a round wall clock over the bed's headboard (east wall): white face, cream rim, hour ticks and two hands
  const bedU = 234 / CM, pv = 14.3;
  const prints: BufferGeometry[] = [
    paint(new CylinderGeometry(1.75, 1.75, 0.2, 40).rotateX(Math.PI / 2).translate(bedU, pv, 0.1), col(CREAM), true),
    paint(new CircleGeometry(1.52, 40).translate(bedU, pv, 0.205), col(0xf7f8f6)),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6, big = i % 3 === 0, r = big ? 1.2 : 1.28;
    prints.push(paint(new PlaneGeometry(big ? 0.1 : 0.06, big ? 0.3 : 0.18).rotateZ(-a).translate(bedU + Math.sin(a) * r, pv + Math.cos(a) * r, 0.21), col(0x2b2f36)));
  }
  const hand = (len: number, wid: number, ang: number, hex: number, z: number) =>
    prints.push(paint(new PlaneGeometry(wid, len).translate(0, len / 2 - 0.1, 0).rotateZ(-ang).translate(bedU, pv, z), col(hex)));
  hand(0.85, 0.12, 0.35 * Math.PI, 0x2b2f36, 0.215); // the hour hand (a little past 10)
  hand(1.25, 0.08, 0.34 * Math.PI * 1.0 + 0.9, 0x2b2f36, 0.22); // the minute hand
  prints.push(paint(new CircleGeometry(0.1, 12).translate(bedU, pv, 0.225), col(0xd8714a)));
  for (const g of prints) g.applyMatrix4(WALLS.east.m);
  group.add(new Mesh(merge(prints), decorMat));

  // ------------------------------------------------------------------ furniture, placed from the plan
  const addProp = (m: Matrix4, parts: Part[]) => {
    const obj = new Group(), boxes: Box3[] = [], lit: BufferGeometry[] = [], glow: BufferGeometry[] = [], pool: BufferGeometry[] = [];
    for (const p of parts) {
      const b = new Box3();
      for (const g of [...p.lit, ...(p.glow ?? [])]) {
        g.applyMatrix4(m);
        g.computeBoundingBox();
        b.union(g.boundingBox!);
      }
      boxes.push(b.expandByScalar(0.1));
      lit.push(...p.lit);
      glow.push(...(p.glow ?? []));
      for (const g of p.pool ?? []) pool.push(g.applyMatrix4(m));
    }
    if (pool.length) {
      const light = new Mesh(merge(pool), additive());
      screenPools.push(light.material);
      obj.add(light);
    }
    if (lit.length) obj.add(new Mesh(merge(lit), decorMat));
    if (glow.length) {
      // screens: their layers share one plane, so they draw in order (after the furniture) without writing depth;
      // each sits inside its bezel, whose depth still hides whatever is behind it
      const screen = new Mesh(merge(glow), basic({ depthWrite: false }));
      screen.material.color = new Color(1, 1, 1); // its own: the screens switch off at night
      screens.push(screen.material);
      screen.renderOrder = 1;
      obj.add(screen);
    }
    group.add(obj);
    props.push({ obj, boxes });
  };
  const WALL_GAP = 0.08; // just off the wall
  // 3: the bed, headboard against the east wall, along the south wall, its open side toward the room
  addProp(at(eX - WALL_GAP - 19.5 / 2, floorY, pz(234)).multiply(rotY(-Math.PI / 2)), bed());
  // 1: the desk against the east wall, facing west, and 2: its chair pulled out in front of it, turned a little
  addProp(at(eX - WALL_GAP - 6.7 / 2, floorY, pz(82)).multiply(rotY(-Math.PI / 2)), desk());
  addProp(at(px(410), floorY, pz(78)).multiply(rotY(Math.PI / 2 - 0.3)), chair());
  // 6: the bookshelf, back to the west wall, and 5: the wardrobe flush in the corner by the door
  addProp(at(wX + WALL_GAP + 4.2 / 2, floorY, pz(57)).multiply(rotY(Math.PI / 2)), shelf());
  // as deep as the shelf, running from the corner along the wall until just short of it. The shelf is centred at plan Y 57
  // and 10 wide (its top board 10.2), so it ends 5.1 world units past that; the wardrobe's top overhangs its body by 0.15
  const shelfEnd = pz(57) + 5.1;
  const closetW = southZ - WALL_GAP - (shelfEnd + 0.15 + 0.35);
  addProp(at(wX + WALL_GAP + 4.2 / 2, floorY, southZ - WALL_GAP - closetW / 2).multiply(rotY(Math.PI / 2)), closet(closetW, 4.2));

  // ------------------------------------------------------------------ ceiling light (3D views only)
  // a flush round ceiling lamp: a slim white base and a shallow glowing diffuser, brightest in the middle
  overhead.add(new Mesh(paint(new CylinderGeometry(2.6, 2.6, 0.16, 36, 1, true), col(0xf4f3ef), true).translate(lightX, ceilY - 0.08, lightZ), decorMat));
  const dome = new SphereGeometry(2.5, 36, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.14, 1);
  const lampMat = basic();
  lampMat.color = new Color(1, 1, 1); // its own: dims to a pale grey when the lamp is off
  overhead.add(new Mesh(paint(dome, (x, _y, z, o) => o.setHex(0xfffaf0).lerp(GLOW, sstep(Math.hypot(x, z), 1.2, 2.5) * 0.8), true).translate(lightX, ceilY - 0.16, lightZ), lampMat));

  // ------------------------------------------------------------------ cutaway
  // the tank's corners and middle: a piece of furniture that hides any of them from the camera steps out of view
  const tankH = TANK.h + TANK.head;
  const tankPts: Vector3[] = [new Vector3(0, tankH / 2, 0)];
  for (const x of [-TANK.w / 2, TANK.w / 2]) for (const y of [0, tankH]) for (const z of [-D / 2, D / 2]) tankPts.push(new Vector3(x, y, z));
  const ray = new Ray(), hit = new Vector3(), dir = new Vector3();
  const blocks = (cam: Vector3, b: Box3) => {
    for (const p of tankPts) {
      dir.subVectors(p, cam);
      const dist = dir.length();
      ray.set(cam, dir.divideScalar(dist));
      if (ray.intersectBox(b, hit) && hit.distanceTo(cam) < dist) return true;
    }
    return false;
  };
  // ... and so does one right in front of the camera, even beside the tank: swung round, the narrow camera can end up
  // next to the chair, the wardrobe or the shelf, which then fill the edge of the screen as a dark slab
  const inFront = (cam: Vector3, b: Box3) => b.distanceToPoint(cam) < 0.3 * cam.distanceTo(tankPts[0]);
  // In the 3D views (`wide`) a piece nearer than the tank and anywhere in the view toward it steps out too, not only one
  // right on the line to the tank: the chair back, say, filling the side of the screen as the view swings round
  const _dir = new Vector3(), _toTank = new Vector3(), _ctr = new Vector3();
  const inView = (cam: Vector3, b: Box3) => {
    _toTank.subVectors(tankPts[0], cam);
    const dist = _toTank.length();
    _toTank.divideScalar(dist);
    b.getCenter(_ctr);
    const r = b.getSize(_dir).length() / 2;
    _dir.subVectors(_ctr, cam);
    const dc = _dir.length();
    if (dc < r || dc - r > dist * 0.9) return dc < r;
    return Math.acos(MathUtils.clamp(_dir.dot(_toTank) / dc, -1, 1)) - Math.asin(Math.min(1, r / dc)) < 0.5;
  };
  const cutaway = (cam: Vector3, freeFly: boolean, wide = false) => {
    for (const p of props) p.obj.visible = !p.boxes.some((b) => b.containsPoint(cam) || (!freeFly && (blocks(cam, b) || inFront(cam, b) || (wide && inView(cam, b)))));
  };

  // ------------------------------------------------------------------ faces nobody can see
  // In play the camera is in the tank or in front of it: never behind the tank's back glass, never below its floor,
  // and kept clear of the side walls (beyond the open south side it may go far back and high up). A face that turns
  // its back on that whole space (backs against walls, low undersides, the outside of the window frame and door) can
  // never be seen, so it is dropped. (Only the debug noclip camera can go elsewhere.)
  const seen = { lo: [wX + 1, topY - 0.25, -D / 2 - 0.2], hi: [eX - 1, 1e3, 1e3] };
  const _m = new Matrix4(), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _n = new Vector3();
  const visibleFace = () => {
    _n.subVectors(_b, _a).cross(_c.sub(_a)); // (_c now holds c - a)
    let best = 0;
    for (let k = 0; k < 3; k++) best += Math.max(_n.getComponent(k) * seen.lo[k], _n.getComponent(k) * seen.hi[k]);
    return best - _n.dot(_a) > 1e-6 || _n.lengthSq() < 1e-12;
  };
  for (const root of [group, povOnly, overhead]) {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    root.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh || mesh.geometry.index || (mesh.material as MeshBasicMaterial).side !== FrontSide) return;
      const geo = mesh.geometry, pos = geo.getAttribute("position");
      _m.multiplyMatrices(inv, mesh.matrixWorld);
      const keep: number[] = [];
      for (let t = 0; t + 2 < pos.count; t += 3) {
        _a.fromBufferAttribute(pos, t).applyMatrix4(_m);
        _b.fromBufferAttribute(pos, t + 1).applyMatrix4(_m);
        _c.fromBufferAttribute(pos, t + 2).applyMatrix4(_m);
        if (visibleFace()) keep.push(t);
      }
      if (keep.length * 3 === pos.count) return;
      const out = new BufferGeometry();
      for (const name of Object.keys(geo.attributes)) {
        const a = geo.getAttribute(name), size = a.itemSize, arr = new Float32Array(keep.length * 3 * size);
        keep.forEach((t, i) => arr.set((a.array as Float32Array).subarray(t * size, (t + 3) * size), i * 3 * size));
        out.setAttribute(name, new BufferAttribute(arr, size));
      }
      geo.dispose();
      mesh.geometry = out;
    });
  }

  // ------------------------------------------------------------------ time of day
  // The view out of the window (only sky, sun, moon and clouds) and the room's own lights follow the clock. The lights
  // are faked, cheaply: soft pools added on top of what they fall on (the window's daylight or moonlight on the floor,
  // the screens' glow on the desk, the lamp's on the ceiling and floor), so no real light makes every material costlier.
  // The room's darkness itself is the night tint over the whole view (main.ts lightens and warms it while the lamp is on).
  // (Built after the pass above: none of this has faces to drop, and the sun, moon and clouds move.)
  const wcu = (WINDOW.u0 + WINDOW.u1) / 2, wcv = (WINDOW.v0 + WINDOW.v1) / 2, ww = WINDOW.u1 - WINDOW.u0, wh = WINDOW.v1 - WINDOW.v0;
  const vw = ww + 14, vh = wh + 10, vz = -4, vy = wcv + 2; // big enough to fill the opening from anywhere in the room
  const skyGeo = paint(new PlaneGeometry(vw, vh, 1, 6), col(0xffffff)).translate(wcu, vy, vz).applyMatrix4(WALLS.north.m);
  const skyCol = skyGeo.getAttribute("color") as BufferAttribute, skyPos = skyGeo.getAttribute("position") as BufferAttribute;
  const skyBottom = floorY + vy - vh / 2;
  // the sun, moon, stars and clouds are painted onto it as if infinitely far away (see sky.ts)
  const skyView = createSky(roomTint);
  const sky = new Mesh(skyGeo, skyView.material);
  group.add(sky);

  // the light the window lets in, on the floor in front of the stand; the lamp's on the ceiling and floor below it
  const winX = wX + wcu;
  const winPool = new Mesh(lightPool(ww * 1.3, 13, 0, -3).translate(winX, floorY + 0.03, slabFront + 6.2), additive());
  const ceilGlow = new Mesh(lightPool(22, 20).rotateX(Math.PI).translate(lightX, ceilY - 0.03, lightZ), additive());
  const lampPool = new Mesh(lightPool(30, 24).translate(lightX, floorY + 0.025, lightZ), additive());
  group.add(winPool, lampPool);
  overhead.add(ceilGlow);

  const C = (hex: number) => new Color(hex);
  const SKY = { dayTop: C(0x58a6e4), dayBot: C(0xd2ebfb), duskTop: C(0x5b5d9c), duskBot: C(0xf6a56c), nightTop: C(0x081029), nightBot: C(0x1c2d58) };
  const SUN = C(0xfff3ae), SUN_LOW = C(0xffa65e), MOON = C(0xf3f0de), CLOUD_DUSK = C(0xffcdb6), CLOUD_NIGHT = C(0x36415f), WHITE = C(0xffffff);
  const DAYLIGHT = C(0xfff0d8), DUSKLIGHT = C(0xffa060), MOONLIGHT = C(0x8aa6ff), LAMP = C(0xffd9a0), SCREEN = C(0x9fc0ff), SCREEN_OFF = C(0x101318);
  const top = new Color(), bot = new Color(), tmp = new Color(), tmp2 = new Color();
  /** a direction in the sky across the window (world space: the window looks out north, toward -z) */
  const skyDir = (out: Vector3, p: number, peak: number) => {
    const az = (p - 0.5) * 2.1, el = Math.sin(Math.PI * MathUtils.clamp(p, 0, 1)) * (peak + 0.06) - 0.06;
    return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  };
  let lastSky = "";
  function setTime(hour: number, night: number, lights: number, time: number) {
    const twilight = 4 * night * (1 - night); // the warm glow while the sun goes down or comes up
    // the sky: a gradient, repainted only when it has changed enough to see
    top.copy(SKY.dayTop).lerp(SKY.nightTop, night).lerp(SKY.duskTop, twilight * 0.7);
    bot.copy(SKY.dayBot).lerp(SKY.nightBot, night).lerp(SKY.duskBot, twilight * 0.85);
    const key = top.getHexString() + bot.getHexString();
    if (key !== lastSky) {
      lastSky = key;
      for (let i = 0; i < skyPos.count; i++) {
        tmp.copy(bot).lerp(top, sstep((skyPos.getY(i) - skyBottom) / vh, 0.15, 0.95));
        skyCol.setXYZ(i, tmp.r, tmp.g, tmp.b);
      }
      skyCol.needsUpdate = true;
    }
    // the sun crosses from 4:30 AM to 5:30 PM and the moon from 4:30 PM to 5:30 AM (each setting midway through the
    // sky's two-hour fade), rising and setting into the haze on the horizon; low in the sky the sun goes orange
    const sunP = (hour - 4.5) / 13, moonP = ((((hour - 16.5) % 24) + 24) % 24) / 13;
    skyDir(skyView.sunDir, sunP, 0.6);
    skyDir(skyView.moonDir, moonP, 0.55);
    const sunUp = Math.sin(Math.PI * MathUtils.clamp(sunP, 0, 1));
    skyView.sun.copy(SUN_LOW).lerp(SUN, sstep(sunUp, 0.15, 0.6));
    skyView.moon.copy(MOON);
    skyView.haze.copy(bot).lerp(WHITE, 0.15 * (1 - night)).lerp(SKY.duskBot, twilight * 0.4);
    skyView.glow.copy(SKY.duskBot);
    // clouds drift slowly across; greyed blue at night, pinkish at dusk
    skyView.cloud.setRGB(1, 1, 1).lerp(CLOUD_DUSK, twilight * 0.8).lerp(CLOUD_NIGHT, night * (1 - twilight * 0.5));
    skyView.set(sunP > 0 && sunP < 1 ? 1 : 0, moonP > 0 && moonP < 1 ? 1 : 0, night * (1 - twilight), twilight, time * 0.006);
    // window light: daylight by day (orange at dusk), a little moonlight at night
    tmp.copy(DAYLIGHT).multiplyScalar(0.1).lerp(tmp2.copy(MOONLIGHT).multiplyScalar(0.32), night);
    tmp.add(tmp2.copy(DUSKLIGHT).multiplyScalar(0.12 * twilight));
    (winPool.material as MeshBasicMaterial).color.copy(tmp).multiply(roomTint);
    // the lamp: its diffuser greys when off; its glow shows most against the dark
    lampMat.color.setScalar(0.62 + 0.38 * lights).multiply(roomTint);
    (ceilGlow.material as MeshBasicMaterial).color.copy(LAMP).multiplyScalar(lights * (0.2 + 0.3 * night)).multiply(roomTint);
    (lampPool.material as MeshBasicMaterial).color.copy(LAMP).multiplyScalar(lights * (0.03 + 0.1 * night)).multiply(roomTint);
    // the screens go black when switched off, and light the desk round them while on
    for (const m of screens) m.color.copy(SCREEN_OFF).lerp(tmp.setRGB(1, 1, 1), lights).multiply(roomTint);
    for (const m of screenPools) m.color.copy(SCREEN).multiplyScalar(lights * (0.05 + 0.3 * night)).multiply(roomTint);
  }
  setTime(12, 0, 1, 0);

  return {
    group, povOnly, overhead, frontZ: southZ,
    bounds: { xMin: wX, xMax: eX, yMin: floorY, yMax: ceilY, zMin: wallZ, zMax: southZ },
    photoHit: photo.hit,
    setPhoto: photo.setPhoto,
    cutaway,
    setTime,
  };
}
