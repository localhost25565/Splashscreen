// The room around the tank, styled after a cosy cutaway bedroom: pale walls, brown floor, a square concentric rug, a dresser the tank stands on,
// a wall poster, shelves and window, a bed, desk with a red chair and a wardrobe, plus (for the 3D fish cam) a distant room shell.
// All flat vertex-colored geometry built in code, merged into a few meshes.
import type { MeshBasicMaterialParameters } from "three";
import { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, Material, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, Vector3 } from "three";
import { TANK } from "../config";
import { paint, merge } from "../models/geo";
import { decorMat as tankDecorMat } from "./materials";

export interface Room {
  /** everything in the room (always visible) */
  group: Group;
  /** distant room shell, only drawn while the 3D fish cam is active */
  povOnly: Group;
  /** z of the room's far wall: a camera beyond it is outside the 3D room */
  frontZ: number;
  /** the inside of the room: a camera swung round the tank must stay within it */
  bounds: { x: number; yMin: number; yMax: number; zMin: number; zMax: number };
  /** the hanging ceiling light (shade + cord), and the point to measure the camera's distance from */
  pendant: { group: Group; center: Vector3 };
}

/** the room's own lit material (a copy, so the Tank Light's colour can be cancelled out on the furniture without touching the tank's decor) */
const decorMat = tankDecorMat.clone();
export const roomLitMat = decorMat;

const sstep = MathUtils.smoothstep;
const clamp = MathUtils.clamp;
const col = (hex: number) => (_x: number, _y: number, _z: number, o: Color) => o.setHex(hex);
const basic = (extra: MeshBasicMaterialParameters = {}) => new MeshBasicMaterial({ vertexColors: true, fog: false, ...extra });
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** a box with a faint top-to-bottom shade so flat parts don't look like paper cut-outs */
const box = (w: number, h: number, d: number, hex: number, x: number, y: number, z: number) =>
  paint(new BoxGeometry(w, h, d), (_x, py, _z, o) => o.setHex(hex).offsetHSL(0, 0, (py / Math.max(h, 0.6)) * 0.05)).translate(x, y, z);

const WARM = new Color(0xffb878);
const CREAM = 0xfbf4e4;

/** Soft darkening toward the edges and the floor. */
function lit(o: Color, x: number, y: number, lamps: [number, number][]) {
  let g = 0;
  for (const [lx, ly] of lamps) g = Math.max(g, Math.exp(-(((x - lx) / 4.2) ** 2 + ((y - ly) / 4.6) ** 2)));
  o.lerp(WARM, g * 0.2);
  o.multiplyScalar(1 - 0.2 * sstep(Math.hypot(x * 0.7, (y - 3) * 0.6), 7, 18));
}

export function createRoom(): Room {
  const group = new Group();
  const D = TANK.d;
  const wallZ = -D / 2 - 0.5; // the sideboard sits flush against the wall
  const floorY = -6.7;
  const wallTop = 22;
  const wainH = 0.6;
  // props beside the tank were laid out for the Medium tank (8 wide): a wider tank pushes them outward so they don't poke into it
  const sh = Math.max(0, TANK.w / 2 - 4);
  const lamps: [number, number][] = []; // no lamps in the room: the Tank Light is the light source

  // ------------------------------------------------------------------ wall (plain pale walls, like the reference cutaway room)
  const wallW = 70;
  const wallH = wallTop - floorY;
  const wall = paint(new PlaneGeometry(51, wallH, 70, 22).translate(9.5, floorY + wallH / 2, wallZ), (x, y, _z, o) => {
    o.setHex(0xd6d9d4);
    o.multiplyScalar(0.96 + 0.04 * sstep(y, floorY, floorY + 10)); // a touch deeper near the floor
    lit(o, x, y, lamps);
  });
  // the left wall: the room's corner, with the bed along it (the room is a cutaway: no right wall, no front wall)
  const LX = -16, LLEN = 22;
  const lwall = paint(new PlaneGeometry(LLEN, wallH, 11, 22).rotateY(Math.PI / 2).translate(LX, floorY + wallH / 2, wallZ + LLEN / 2), (_x, y, _z, o) => {
    o.setHex(0xe2e4df);
    o.multiplyScalar(0.96 + 0.04 * sstep(y, floorY, floorY + 10));
  });
  group.add(new Mesh(merge([wall, lwall]), basic()));
  group.add(new Mesh(merge([
    box(51, 0.5, 0.24, 0xf1f2ee, 9.5, floorY + 0.25, wallZ + 0.12), // baseboard
    box(0.24, 0.5, LLEN, 0xf1f2ee, LX + 0.12, floorY + 0.25, wallZ + LLEN / 2),
  ]), decorMat));

  // ------------------------------------------------------------------ floor + rug
  const planks: BufferGeometry[] = [paint(new PlaneGeometry(51, 40).rotateX(-Math.PI / 2).translate(9.5, floorY - 0.01, wallZ + 20), col(0x4a3220))];
  const PW = 1.4;
  for (let k = -11; k <= 25; k++) {
    const v = hash(k + 5);
    planks.push(
      paint(new PlaneGeometry(PW - 0.04, 40, 1, 4).rotateX(-Math.PI / 2).translate(k * PW, floorY, wallZ + 20), (x, _y, z, o) => {
        o.setHex(0x6f4f2e).offsetHSL((v - 0.5) * 0.01, (v - 0.5) * 0.05, (v - 0.5) * 0.05);
        o.multiplyScalar(1 - 0.3 * sstep(Math.abs(x), 8, 28));
        o.multiplyScalar(1 - 0.18 * sstep(wallZ + 4 - z, 0, 4)); // darker where wall meets floor
      }),
    );
  }
  group.add(new Mesh(merge(planks), basic()));
  // concentric square rug: blue, yellow, red, green centre
  const rugLayers: BufferGeometry[] = [];
  [[8.4, 0x4f86c6], [6.9, 0xe9c13e], [5.4, 0xd95b4a], [3.0, 0x57c457]].forEach(([r, hex], i) =>
    rugLayers.push(paint(new PlaneGeometry(r * 2, r * 2), col(hex)).rotateX(-Math.PI / 2).translate(0, i * 0.004, 0)));
  const rugMesh = new Mesh(merge(rugLayers), basic());
  rugMesh.position.set(-1, floorY + 0.012, 7);
  group.add(rugMesh);

  // ------------------------------------------------------------------ dresser (the tank stands on it)
  const SBW = 19, bodyD = D + 0.8, front = bodyD / 2;
  const sb: BufferGeometry[] = [
    box(SBW + 0.4, 0.35, bodyD + 0.6, 0xe0aa72, 0, -0.55, 0), // top slab
    box(SBW, 6, bodyD, 0xc98d5a, 0, -3.7, 0), // body
    box(SBW, 0.5, bodyD - 0.2, 0x8a5a38, 0, floorY + 0.25, 0), // plinth
    box(Math.max(TANK.w + 1.6, 9), 0.1, bodyD - 0.3, 0xe9e6b4, 0, -0.33, 0), // cream mat under the tank
  ];
  const panelW = SBW / 4;
  for (let i = 0; i < 4; i++) {
    const px = -SBW / 2 + panelW * (i + 0.5);
    for (let r = 0; r < 3; r++) {
      const dy = -1.2 - r * 1.75;
      sb.push(box(panelW - 0.28, 1.5, 0.1, 0xdca36c, px, dy, front + 0.05)); // drawer front
      sb.push(box(0.9, 0.14, 0.14, 0x5a4a44, px, dy + 0.15, front + 0.14)); // drawer pull
    }
  }
  group.add(new Mesh(merge(sb), decorMat));

  // ------------------------------------------------------------------ things on the dresser
  const topY = -0.375;
  const decor: BufferGeometry[] = [];
  // stack of books (left)
  [0xe0584d, 0x3f7fc4, 0xf2c14e].forEach((c, i) => decor.push(box(1.35 - i * 0.12, 0.26, 0.95, c, -5.05 - sh + i * 0.05, topY + 0.13 + i * 0.26, 0.7)));
  group.add(new Mesh(merge(decor), decorMat));

  // ------------------------------------------------------------------ wall: poster, shelves with books, window
  const prints: BufferGeometry[] = [];
  const wz = wallZ;
  // left wall: poster + two shelves of books above the bed. Built around the origin (x along the wall), then turned onto the wall at distance U from the corner
  const onLeft = (list: BufferGeometry[], U: number, y: number, d = 0) => list.map((g) => g.rotateY(Math.PI / 2).translate(LX + d, y, wallZ + U));
  prints.push(...onLeft([
    paint(new PlaneGeometry(2.6, 3.6, 1, 4), (_x, y, _z, o) => o.setHex(0x9fd4e2).offsetHSL(0, 0, y * 0.01)).translate(0, 0, 0.05),
    paint(new CircleGeometry(0.85, 24), col(0xf6d84e)).translate(0, 0.1, 0.07),
    paint(new CircleGeometry(0.1, 8), col(0x4a4a4a)).translate(-0.3, 0.3, 0.08),
    paint(new CircleGeometry(0.1, 8), col(0x4a4a4a)).translate(0.3, 0.3, 0.08),
    paint(new CircleGeometry(0.45, 14, Math.PI, Math.PI), col(0xe0584d)).translate(0, -0.05, 0.08),
  ], 12.5, 5.6));
  const shelfBooks = (cy: number, n: number, seed: number) => {
    const g: BufferGeometry[] = [box(5.2, 0.14, 0.9, 0xd9a566, 0, 0, 0.55)];
    const cols = [0xe0584d, 0xf2c14e, 0x4aa3a0, 0x8e5bb5, 0xe8789a, 0x5aa86b, 0x3f7fc4];
    let x = -2.3;
    for (let i = 0; i < n; i++) {
      const h = 0.7 + hash(seed + i) * 0.45, w = 0.28 + hash(seed * 3 + i) * 0.12;
      g.push(box(w, h, 0.6, cols[(i + seed) % cols.length], x + w / 2, 0.07 + h / 2, 0.5));
      x += w + 0.04;
    }
    prints.push(...onLeft(g, 6, cy));
  };
  shelfBooks(7.4, 12, 2);
  shelfBooks(4.9, 11, 5);
  // window (bright white light), right of the tank
  const winX = 15 + sh * 0.5, winY = 6.2, winW = 4.2, winH = 5.4;
  prints.push(box(winW + 0.6, winH + 0.6, 0.14, 0xf3f0e6, winX, winY, wz + 0.07));
  prints.push(paint(new PlaneGeometry(winW, winH, 1, 6).translate(winX, winY, wz + 0.16), (_x, y, _z, o) => o.setHex(0xffffff).lerp(new Color(0xdceaf0), sstep(y, -winH / 2, winH / 2) * 0.4)));
  prints.push(box(0.16, winH, 0.1, 0xf3f0e6, winX, winY, wz + 0.2), box(winW, 0.16, 0.1, 0xf3f0e6, winX, winY, wz + 0.2));
  group.add(new Mesh(merge(prints), decorMat));

  // ------------------------------------------------------------------ bedroom furniture: bed, desk + chair, wardrobe
  const sofa: BufferGeometry[] = [];
  // bed along the left wall, head toward the back wall
  const bx = LX + 2.6, bz = wallZ + 5.2;
  sofa.push(
    box(4.8, 1.1, 9.8, 0xe9ebe6, bx, floorY + 0.85, bz), // frame
    box(4.5, 0.7, 9.4, 0x9fd0b8, bx, floorY + 1.55, bz + 0.2), // mattress + cover
    box(3.0, 0.5, 1.8, 0xb7ddc8, bx, floorY + 2.1, bz - 3.6), // pillow
  );
  // desk (right, under the window) with a chair, a paper and a little lamp
  const dx = 15 + sh * 0.5, dz = wallZ + 1.6;
  sofa.push(
    box(6.4, 0.28, 2.8, 0xd9a566, dx, floorY + 4.3, dz), // top
    box(0.18, 4.2, 0.18, 0xeeeeee, dx - 3.0, floorY + 2.15, dz + 1.2), box(0.18, 4.2, 0.18, 0xeeeeee, dx + 3.0, floorY + 2.15, dz + 1.2),
    box(0.18, 4.2, 0.18, 0xeeeeee, dx - 3.0, floorY + 2.15, dz - 1.2), box(0.18, 4.2, 0.18, 0xeeeeee, dx + 3.0, floorY + 2.15, dz - 1.2),
    box(1.0, 0.04, 0.8, 0xffffff, dx - 0.6, floorY + 4.46, dz + 0.2),
    paint(new CylinderGeometry(0.3, 0.35, 0.3, 10), col(0x3f6fc4)).translate(dx + 2, floorY + 4.6, dz - 0.7),
    // red chair
    paint(new CylinderGeometry(1.0, 1.0, 0.3, 14), col(0xd9442f)).translate(dx + 0.2, floorY + 2.6, dz + 3.2),
    box(1.9, 1.6, 0.3, 0xd9442f, dx + 0.2, floorY + 3.5, dz + 4.3),
    paint(new CylinderGeometry(0.1, 0.1, 2.4, 8), col(0x3a3a3a)).translate(dx + 0.2, floorY + 1.3, dz + 3.2),
    paint(new CylinderGeometry(0.8, 0.8, 0.12, 12), col(0x3a3a3a)).translate(dx + 0.2, floorY + 0.06, dz + 3.2),
  );
  // wardrobe (far right): two olive doors, wood trim, two drawers underneath
  const wx = 22.4 + sh * 0.5, wd = 3.4, wz2 = wallZ + wd / 2;
  sofa.push(
    box(5.6, 0.5, wd + 0.3, 0xd9a566, wx, floorY + 13.1, wz2), // top cap
    box(5.4, 13, wd, 0xd9b074, wx, floorY + 6.5, wz2), // body
    box(2.5, 9.2, 0.12, 0xcdc98a, wx - 1.3, floorY + 8.4, wz2 + wd / 2 + 0.06), // doors
    box(2.5, 9.2, 0.12, 0xcdc98a, wx + 1.3, floorY + 8.4, wz2 + wd / 2 + 0.06),
    box(0.14, 1.0, 0.16, 0x4a4a4a, wx - 0.2, floorY + 8.2, wz2 + wd / 2 + 0.15), box(0.14, 1.0, 0.16, 0x4a4a4a, wx + 0.2, floorY + 8.2, wz2 + wd / 2 + 0.15),
    box(5.0, 1.3, 0.12, 0xe6b88a, wx, floorY + 2.7, wz2 + wd / 2 + 0.06), box(5.0, 1.3, 0.12, 0xe6b88a, wx, floorY + 1.2, wz2 + wd / 2 + 0.06), // drawers
    box(0.8, 0.14, 0.14, 0x4a4a4a, wx, floorY + 2.7, wz2 + wd / 2 + 0.15), box(0.8, 0.14, 0.14, 0x4a4a4a, wx, floorY + 1.2, wz2 + wd / 2 + 0.15),
  );
  group.add(new Mesh(merge(sofa), decorMat));

  // ------------------------------------------------------------------ the rest of the room (3D fish cam only)
  // Looking out of the tank you see the far wall, the side walls and the floor between: a big picture window
  // with an outdoor view, a bookshelf, a door, prints, an armchair, plants and a ceiling lamp, so it reads as a
  // real living room (not a plain box).
  const povOnly = new Group();
  const frontZ = wallZ + 38, sideX = 28, ceilY = 24;
  const zf = frontZ; // the far wall; things stand in front of it (toward the tank, smaller z)
  // (painted before a plane is moved, so x / y are local: y is shifted to world height here)
  const midY = (ceilY + floorY) / 2;
  const paper = (x: number, ly: number, _z: number, o: Color) => {
    const y = ly + midY;
    o.setHex(0xd6d9d4);
    o.multiplyScalar(MathUtils.lerp(0.8, 1, clamp((y - floorY) / 14, 0, 1)));
  };
  // lit materials here must not fog (the fish cam's water fog would wash far furniture out)
  const shellMat = basic();
  const litMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, fog: false });
  const addShell = (list: BufferGeometry[], m: Material) => povOnly.add(new Mesh(merge(list), m));

  const frontW = paint(new PlaneGeometry(sideX * 2, ceilY - floorY, 60, 1), paper);
  frontW.rotateY(Math.PI).translate(0, midY, zf);
  povOnly.add(new Mesh(frontW, shellMat));
  for (const s of [-1, 1]) {
    const sw = paint(new PlaneGeometry(zf - wallZ, ceilY - floorY, 20, 1), paper);
    sw.rotateY(-s * Math.PI / 2).translate(s * sideX, midY, (zf + wallZ) / 2);
    povOnly.add(new Mesh(sw, shellMat));
  }
  const ceil = paint(new PlaneGeometry(sideX * 2, zf - wallZ), col(0xc9dcdf));
  ceil.rotateX(Math.PI / 2).translate(0, ceilY, (zf + wallZ) / 2);
  povOnly.add(new Mesh(ceil, shellMat));

  // trim: baseboard, chair rail and crown moulding on the far and side walls
  const trim2: BufferGeometry[] = [
    box(sideX * 2, 0.6, 0.3, CREAM, 0, floorY + 0.3, zf - 0.15),
    box(sideX * 2, 0.3, 0.4, CREAM, 0, floorY + wainH + 0.1, zf - 0.2),
    box(sideX * 2, 0.7, 0.6, CREAM, 0, ceilY - 0.35, zf - 0.3),
  ];
  for (const s of [-1, 1]) {
    trim2.push(box(0.3, 0.6, zf - wallZ, CREAM, s * (sideX - 0.15), floorY + 0.3, (zf + wallZ) / 2));
    trim2.push(box(0.4, 0.3, zf - wallZ, CREAM, s * (sideX - 0.2), floorY + wainH + 0.1, (zf + wallZ) / 2));
    trim2.push(box(0.6, 0.7, zf - wallZ, CREAM, s * (sideX - 0.3), ceilY - 0.35, (zf + wallZ) / 2));
  }
  addShell(trim2, litMat);

  // a window: outdoor view (sky, sun, clouds, hills, trees) behind a white frame with mullions and curtains
  const windowOn = (face: "far" | "left" | "right", cx: number, cy: number, ww: number, wh: number, along: number) => {
    // `along` is the position along the wall (x for the far wall, z for the side walls)
    const parts: BufferGeometry[] = [];
    const deco: BufferGeometry[] = [];
    const place = (g: BufferGeometry, u: number, v: number, d: number) => {
      // u: along the wall, v: height, d: how far in front of the wall
      if (face === "far") return g.translate(u, v, zf - d);
      const sx = face === "left" ? -1 : 1;
      return g.rotateY(-sx * Math.PI / 2).translate(sx * (sideX - d), v, u);
    };
    const faceFar = (g: BufferGeometry) => (face === "far" ? g.rotateY(Math.PI) : g);
    void cx;
    // sky
    parts.push(place(faceFar(paint(new PlaneGeometry(ww, wh, 1, 10), (_x, y, _z, o) => o.setHex(0x6fc2f0).lerp(new Color(0xfff0c8), sstep(wh / 2 - y, 0.1, wh)))), along, cy, 0.04));
    // sun + clouds
    parts.push(place(faceFar(paint(new CircleGeometry(wh * 0.09, 24), col(0xfff3ae))), along + ww * 0.22, cy + wh * 0.2, 0.06));
    parts.push(place(faceFar(paint(new CircleGeometry(wh * 0.08, 16).scale(2.6, 0.8, 1), col(0xffffff))), along - ww * 0.2, cy + wh * 0.25, 0.06));
    parts.push(place(faceFar(paint(new CircleGeometry(wh * 0.06, 16).scale(2.4, 0.8, 1), col(0xffffff))), along + ww * 0.05, cy + wh * 0.05, 0.06));
    // hills (two layers) + a few round trees
    const hill = (r: number, sy: number, hex: number, u: number, d: number) =>
      parts.push(place(faceFar(paint(new CircleGeometry(r, 36, 0, Math.PI).scale(1, sy, 1), (_x, y, _z, o) => o.setHex(hex).offsetHSL(0, 0, y * 0.015))), along + u, cy - wh / 2, d));
    hill(ww * 0.42, 0.34, 0x93d3a0, -ww * 0.22, 0.07);
    hill(ww * 0.5, 0.26, 0x6fb783, ww * 0.2, 0.08);
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * ww * 0.2;
      parts.push(place(faceFar(paint(new CircleGeometry(wh * 0.07, 14), col(i % 2 ? 0x4f9a68 : 0x3f8758))), along + u, cy - wh * 0.28 + (i % 2) * 0.12 * wh, 0.1));
      deco.push(place(box(wh * 0.025, wh * 0.14, 0.05, 0x7a5236, 0, 0, 0), along + u, cy - wh * 0.39 + (i % 2) * 0.12 * wh, 0.09));
    }
    // frame, mullions, sill
    const t = 0.35;
    deco.push(
      place(box(ww + t * 2, t, 0.35, CREAM, 0, 0, 0), along, cy + wh / 2 + t / 2, 0.18),
      place(box(ww + t * 2, t, 0.35, CREAM, 0, 0, 0), along, cy - wh / 2 - t / 2, 0.18),
      place(box(t, wh, 0.35, CREAM, 0, 0, 0), along - ww / 2 - t / 2, cy, 0.18),
      place(box(t, wh, 0.35, CREAM, 0, 0, 0), along + ww / 2 + t / 2, cy, 0.18),
      place(box(ww + t * 3, 0.3, 0.9, CREAM, 0, 0, 0), along, cy - wh / 2 - t - 0.1, 0.45),
    );
    for (const f of [-1 / 3, 1 / 3]) deco.push(place(box(0.2, wh, 0.2, CREAM, 0, 0, 0), along + f * ww, cy, 0.14));
    deco.push(place(box(ww, 0.2, 0.2, CREAM, 0, 0, 0), along, cy + wh * 0.1, 0.14));
    // curtains
    for (const s of [-1, 1]) {
      const c = paint(new PlaneGeometry(ww * 0.14, wh + 1.6, 8, 4), (x, _y, _z, o) => o.setHex(0xf09a85).offsetHSL(0, 0, Math.sin(x * 4) * 0.04));
      const cp = c.getAttribute("position") as BufferAttribute;
      for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 4) * 0.12);
      c.computeVertexNormals();
      parts.push(place(faceFar(c), along + s * (ww / 2 + ww * 0.1), cy - 0.2, 0.55));
    }
    deco.push(place(box(ww * 1.5, 0.12, 0.12, 0x8a5a38, 0, 0, 0), along, cy + wh / 2 + 1.0, 0.7));
    addShell(parts, new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide }));
    addShell(deco, litMat);
  };
  windowOn("far", 0, 5, 14, 8, 0);
  windowOn("left", 0, 4, 9, 6, (zf + wallZ) / 2 + 4);
  windowOn("right", 0, 4, 9, 6, (zf + wallZ) / 2 + 4);

  // bookshelf (far wall, left of the window)
  const shelfX = -15.5;
  const bs: BufferGeometry[] = [box(5.4, 11, 1.4, 0xb98550, shelfX, floorY + 5.5, zf - 0.7)];
  const bookCols = [0xe0584d, 0x3f7fc4, 0xf2c14e, 0x5aa86b, 0x8e5bb5, 0xf2793a, 0x4aa3a0, 0xd9a0b8];
  for (let r = 0; r < 4; r++) {
    const ry = floorY + 0.4 + r * 2.7;
    bs.push(box(5.0, 0.18, 1.2, 0xd7a96e, shelfX, ry + 2.5, zf - 0.75)); // shelf board
    let x = shelfX - 2.2;
    for (let i = 0; i < 9 && x < shelfX + 2.1; i++) {
      const h = 1.5 + hash(r * 17 + i) * 0.8, w = 0.28 + hash(r * 31 + i) * 0.2;
      bs.push(box(w, h, 0.9, bookCols[(r * 3 + i) % bookCols.length], x + w / 2, ry + 0.1 + h / 2, zf - 0.8));
      x += w + 0.04;
    }
  }
  addShell(bs, litMat);

  // door (far wall, right of the window)
  const doorX = 15.5;
  addShell([
    box(4.9, 9.9, 0.3, CREAM, doorX, floorY + 4.95, zf - 0.15),
    box(4.2, 9.4, 0.25, 0xb27a4c, doorX, floorY + 4.7, zf - 0.3),
    box(3.2, 3.6, 0.1, 0x9c6a43, doorX, floorY + 6.6, zf - 0.45),
    box(3.2, 3.6, 0.1, 0x9c6a43, doorX, floorY + 2.7, zf - 0.45),
    paint(new SphereGeometry(0.2, 10, 8), col(0xf0cf7a)).translate(doorX - 1.5, floorY + 4.7, zf - 0.55),
  ], litMat);

  // prints on the far wall either side of the window
  const farPrints: BufferGeometry[] = [];
  for (const [px, bg] of [[-8.6, 0x5fb4c9], [8.6, 0xf4b6a0]] as const) {
    farPrints.push(box(2.9, 3.7, 0.12, CREAM, px, 5.4, zf - 0.1));
    farPrints.push(paint(new PlaneGeometry(2.55, 3.35, 1, 4).rotateY(Math.PI).translate(px, 5.4, zf - 0.18), (_x, y, _z, o) => o.setHex(bg).offsetHSL(0, 0, y * 0.025)));
  }
  farPrints.push(paint(new CircleGeometry(0.6, 20).rotateY(Math.PI).translate(8.9, 6.4, zf - 0.2), col(0xfff2a8)));
  farPrints.push(paint(new CircleGeometry(1.5, 28, 0, Math.PI).scale(1, 0.55, 1).rotateY(Math.PI).translate(8.6, 4.0, zf - 0.2), col(0x7cc58a)));
  farPrints.push(paint(new CircleGeometry(0.9, 20).scale(1.35, 0.85, 1).rotateY(Math.PI).translate(-8.4, 5.7, zf - 0.2), col(0xf2793a)));
  farPrints.push(paint(new CircleGeometry(0.6, 3).rotateZ(0).rotateY(Math.PI).translate(-9.55, 5.7, zf - 0.2), col(0xf2793a)));
  addShell(farPrints, basic());

  // armchair + plants near the far wall, a plant by each side wall, a pendant light
  const chair: BufferGeometry[] = [];
  const ax = -6.5, az = zf - 4.5;
  chair.push(box(3.6, 1.2, 3.2, 0xf2793a, ax, floorY + 1.0, az), box(3.6, 2.6, 0.8, 0xd9622a, ax, floorY + 2.2, az + 1.2));
  for (const s of [-1, 1]) chair.push(box(0.7, 1.9, 3.2, 0xd9622a, ax + s * 1.65, floorY + 1.6, az));
  chair.push(box(2.4, 0.5, 2.5, 0xf79458, ax, floorY + 1.8, az - 0.1));
  for (const dx of [-1.5, 1.5]) for (const dz of [-1.2, 1.2]) chair.push(paint(new CylinderGeometry(0.14, 0.1, 0.5, 8), col(0x5a3b26)).translate(ax + dx, floorY + 0.25, az + dz));
  const plantAt = (x: number, z: number, h: number, pot: number) => {
    chair.push(paint(new CylinderGeometry(pot, pot * 0.7, pot * 1.5, 14), col(0xd8714a)).translate(x, floorY + pot * 0.75, z));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const leaf = paint(new SphereGeometry(0.55, 8, 6), col(i % 2 ? 0x4fa36a : 0x3f8f58)).scale(0.5, h / 2.4, 0.25);
      leaf.rotateZ(Math.cos(a) * 0.5).rotateX(Math.sin(a) * 0.5).translate(x + Math.cos(a) * pot * 0.8, floorY + pot * 1.5 + h * 0.4, z + Math.sin(a) * pot * 0.8);
      chair.push(leaf);
    }
  };
  plantAt(5.5, zf - 1.8, 5, 0.9);
  plantAt(-sideX + 1.8, (zf + wallZ) / 2 + 10, 4.5, 0.8);
  plantAt(sideX - 1.8, (zf + wallZ) / 2 - 2, 4.5, 0.8);
  // side tables with books under the side windows' view
  chair.push(box(4, 0.25, 2.2, 0xc99560, sideX - 2.2, floorY + 2.6, (zf + wallZ) / 2 + 4), box(0.3, 2.6, 2, 0x8a5a38, sideX - 1.2, floorY + 1.3, (zf + wallZ) / 2 + 4), box(0.3, 2.6, 2, 0x8a5a38, sideX - 3.2, floorY + 1.3, (zf + wallZ) / 2 + 4));
  addShell(chair, litMat);
  const glow = [new Mesh(paint(new CylinderGeometry(1.0, 1.7, 1.5, 20, 1, true), col(0xffe9b5)), basic({ side: DoubleSide }))];
  glow[0].position.set(0, ceilY - 3.6, (zf + wallZ) / 2 + 4); // pendant shade
  // the pendant (shade + cord) is its own group so it can be hidden when the orbiting camera gets close to it
  const pendant = new Group();
  pendant.add(glow[0], new Mesh(merge([paint(new CylinderGeometry(0.05, 0.05, 2.6, 6), col(0x3a3a40)).translate(0, ceilY - 1.3, (zf + wallZ) / 2 + 4)]), litMat));
  povOnly.add(pendant);
  return {
    group, povOnly, frontZ, bounds: { x: sideX, yMin: floorY, yMax: ceilY, zMin: wallZ, zMax: zf },
    pendant: { group: pendant, center: new Vector3(0, ceilY - 2.5, (zf + wallZ) / 2 + 4) },
  };
}
