// The room around the tank, redone: a bright striped-wallpaper wall with a mint wainscot, a wide
// sideboard the tank stands on (lamp, books, plant and a photo on top), framed prints, a wood floor, a rug, and (for the 3D fish cam) a sofa, side lamp and a
// distant room shell. All flat vertex-colored geometry built in code, merged into a few meshes.
import type { MeshBasicMaterialParameters } from "three";
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, IcosahedronGeometry, Material, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, PlaneGeometry, Shape, SphereGeometry, SRGBColorSpace, Texture, TextureLoader, Vector3 } from "three";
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
  /** the picture frame's window, for holding it (never drawn) */
  photoHit: Mesh;
  /** show the player's own picture (a data URL) in the frame, or the fish drawing again */
  setPhoto(url: string | undefined): void;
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

/** A hand-drawn fish: one looping line for the body and tail, a dot eye and a little smile. Centred, facing +z. */
function fishDoodle(): BufferGeometry[] {
  const INK = 0x1c1a1a, S = 0.0096;
  // points are traced off the drawing in its own pixels (y down)
  const at = (x: number, y: number) => new Vector3((x - 42) * S, (35 - y) * S, 0);
  const out: BufferGeometry[] = [];
  const dot = (p: Vector3, r: number) => out.push(paint(new CircleGeometry(r, 10), col(INK)).translate(p.x, p.y, p.z));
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
  const material = new MeshStandardMaterial({ roughness: 0.8 });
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

export function createRoom(): Room {
  const group = new Group();
  const D = TANK.d;
  const wallZ = -D / 2 - 0.5; // the sideboard sits flush against the wall
  const floorY = -6.7;
  const wallTop = 22;
  const wainH = 4.2;
  // props beside the tank were laid out for the Medium tank (8 wide): a wider tank pushes them outward so they don't poke into it
  const sh = Math.max(0, TANK.w / 2 - 4);
  const lamps: [number, number][] = []; // no lamps in the room: the Tank Light is the light source

  // ------------------------------------------------------------------ wall
  const wallW = 70;
  const wallH = wallTop - floorY;
  const wall = paint(new PlaneGeometry(wallW, wallH, 234, 22).translate(0, floorY + wallH / 2, wallZ), (x, y, _z, o) => {
    const i = Math.round((x + wallW / 2) / 0.3);
    o.setHex(Math.floor(i / 6) % 2 === 0 ? 0x2f6b80 : 0x285d72); // wide soft stripes
    o.multiplyScalar(0.95 + 0.05 * sstep(y, floorY + wainH, floorY + wainH + 8)); // a touch deeper near the floor
    lit(o, x, y, lamps);
  });
  const wain = paint(new PlaneGeometry(wallW, wainH, 234, 3).translate(0, floorY + wainH / 2, wallZ + 0.03), (x, y, _z, o) => {
    const i = Math.round((x + wallW / 2) / 0.3);
    o.setHex(i % 2 === 0 ? 0x2c8576 : 0x35957f); // beadboard grooves
    o.multiplyScalar(0.9 + 0.1 * sstep(y, floorY, floorY + wainH));
    lit(o, x, y, lamps);
  });
  group.add(new Mesh(merge([wall, wain]), basic()));
  group.add(new Mesh(merge([
    box(wallW, 0.28, 0.34, CREAM, 0, floorY + wainH + 0.1, wallZ + 0.17), // chair rail
    box(wallW, 0.6, 0.24, CREAM, 0, floorY + 0.3, wallZ + 0.12), // baseboard
  ]), decorMat));

  // ------------------------------------------------------------------ floor + rug
  const planks: BufferGeometry[] = [paint(new PlaneGeometry(wallW, 40).rotateX(-Math.PI / 2).translate(0, floorY - 0.01, wallZ + 20), col(0x4a2c18))];
  const PW = 1.4;
  for (let k = -25; k <= 25; k++) {
    const v = hash(k + 5);
    planks.push(
      paint(new PlaneGeometry(PW - 0.06, 40, 1, 4).rotateX(-Math.PI / 2).translate(k * PW, floorY, wallZ + 20), (x, _y, z, o) => {
        o.setHex(0xb87444).offsetHSL((v - 0.5) * 0.02, (v - 0.5) * 0.1, (v - 0.5) * 0.12);
        o.multiplyScalar(1 - 0.3 * sstep(Math.abs(x), 6, 26));
        o.multiplyScalar(1 - 0.22 * sstep(wallZ + 4 - z, 0, 4)); // darker where wall meets floor
      }),
    );
  }
  group.add(new Mesh(merge(planks), basic()));
  const rug = paint(new CircleGeometry(11, 48), (x, y, _z, o) => {
    const r = Math.hypot(x, y) / 11;
    o.setHex(r > 0.9 ? 0xe9c36c : r > 0.78 ? 0x2f5d79 : r > 0.7 ? 0xf1e6cc : 0xd8654a);
  });
  rug.rotateX(-Math.PI / 2).scale(1.35, 1, 0.55);
  const rugMesh = new Mesh(rug, basic());
  rugMesh.position.set(0, floorY + 0.012, 1.4);
  group.add(rugMesh);

  // ------------------------------------------------------------------ sideboard (the tank stands on it)
  const SBW = 19, bodyD = D + 0.8, front = bodyD / 2;
  const sb: BufferGeometry[] = [
    box(SBW + 0.6, 0.35, bodyD + 0.8, 0xd9a566, 0, -0.55, 0), // top slab
    box(SBW, 6, bodyD, 0x9a6540, 0, -3.7, 0), // body
    box(SBW, 0.5, bodyD - 0.2, 0x5a3a24, 0, floorY + 0.25, 0), // plinth
  ];
  const panelW = SBW / 4;
  for (let i = 0; i < 4; i++) {
    const px = -SBW / 2 + panelW * (i + 0.5);
    sb.push(box(panelW - 0.28, 1.0, 0.1, 0xb27a4c, px, -1.4, front + 0.05)); // drawer front
    sb.push(box(0.5, 0.12, 0.14, 0xf0cf7a, px, -1.4, front + 0.14)); // drawer pull
    sb.push(box(panelW - 0.28, 3.95, 0.1, 0xb27a4c, px, -4.2, front + 0.05)); // door
    sb.push(box(panelW - 0.9, 3.3, 0.05, 0x9c6a43, px, -4.2, front + 0.11)); // raised panel
    const hx = px + (i % 2 === 0 ? 1 : -1) * (panelW / 2 - 0.5);
    sb.push(paint(new SphereGeometry(0.16, 10, 8), col(0xf0cf7a)).translate(hx, -3.2, front + 0.2)); // knob
  }
  group.add(new Mesh(merge(sb), decorMat));

  // ------------------------------------------------------------------ things on the sideboard
  const topY = -0.375;
  const decor: BufferGeometry[] = [];
  // stack of books (left)
  [0xe0584d, 0x3f7fc4, 0xf2c14e].forEach((c, i) => decor.push(box(1.35 - i * 0.12, 0.26, 0.95, c, -5.05 - sh + i * 0.05, topY + 0.13 + i * 0.26, 0.7)));
  // plant in a pot (right)
  decor.push(paint(new CylinderGeometry(0.62, 0.44, 0.85, 16), (_x, y, _z, o) => o.setHex(0xd8714a).offsetHSL(0, 0, y * 0.08)).translate(6.2 + sh, topY + 0.43, -0.2));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const leaf = paint(new IcosahedronGeometry(0.34, 1), (_x, y, _z, o) => o.setHex(i % 2 ? 0x4fa36a : 0x76c585).offsetHSL(0, 0, y * 0.12));
    leaf.scale(0.62, 1.9, 0.62).rotateZ(Math.cos(a) * 0.5).rotateX(Math.sin(a) * 0.5);
    leaf.translate(6.2 + sh + Math.cos(a) * 0.3, topY + 1.55 + (i % 3) * 0.12, -0.2 + Math.sin(a) * 0.22);
    decor.push(leaf);
  }
  // photo stand (right, in front of the plant), turned a little toward the tank
  // it stands just off the tank's right side, near enough to see (and hold) on a narrow screen
  const photoX = TANK.w / 2 + 1.05;
  for (const g of photoStand()) decor.push(g.rotateY(STAND.TURN).translate(photoX, topY, 0.9));
  const photo = photoWindow();
  photo.stand.position.set(photoX, topY, 0.9);
  group.add(photo.stand);
  group.add(new Mesh(merge(decor), decorMat));
  // ------------------------------------------------------------------ prints on the wall either side of the tank
  const prints: BufferGeometry[] = [];
  const frame = (cx: number, cy: number, w: number, h: number, bg: number) => {
    prints.push(box(w + 0.34, h + 0.34, 0.12, CREAM, cx, cy, wallZ + 0.1));
    prints.push(paint(new PlaneGeometry(w, h, 1, 4).translate(cx, cy, wallZ + 0.17), (_x, y, _z, o) => o.setHex(bg).offsetHSL(0, 0, (y - cy) * 0.025)));
  };
  frame(-6.2 - sh, 4.3, 1.7, 2.3, 0x5fb4c9);
  const fish = (cx: number, cy: number, s: number, hex: number) => {
    prints.push(paint(new CircleGeometry(0.5 * s, 20).scale(1.35, 0.85, 1).translate(cx, cy, wallZ + 0.18), col(hex)));
    prints.push(paint(new CircleGeometry(0.4 * s, 3).rotateZ(Math.PI).translate(cx - 0.8 * s, cy, wallZ + 0.18), col(hex)));
    prints.push(paint(new CircleGeometry(0.07 * s, 10).translate(cx + 0.38 * s, cy + 0.1 * s, wallZ + 0.19), col(0x16303a)));
  };
  fish(-5.95 - sh, 4.6, 0.75, 0xf2793a);
  fish(-6.1 - sh, 3.7, 0.45, 0xf6c34a);
  frame(6.2 + sh, 4.3, 1.7, 2.3, 0xf4b6a0);
  prints.push(paint(new CircleGeometry(0.36, 20).translate(6.3 + sh, 4.95, wallZ + 0.18), col(0xfff2a8)));
  prints.push(paint(new CircleGeometry(0.6, 28, 0, Math.PI).scale(1, 0.9, 1).translate(5.95 + sh, 3.15, wallZ + 0.18), col(0x7cc58a)));
  prints.push(paint(new CircleGeometry(0.5, 28, 0, Math.PI).scale(1, 0.8, 1).translate(6.55 + sh, 3.15, wallZ + 0.19), col(0x5aa874)));
  group.add(new Mesh(merge(prints), decorMat));

  // ------------------------------------------------------------------ living-room furniture (visible from the 3D fish cam)
  const sofa: BufferGeometry[] = [];
  const sfx = 13, sfz = wallZ + 3.2;
  sofa.push(box(7.2, 1.2, 3, 0x4f8fa3, sfx, floorY + 0.9, sfz));
  sofa.push(box(7.2, 2.6, 0.9, 0x3f7488, sfx, floorY + 2.1, sfz - 1.05));
  for (const s of [-1, 1]) sofa.push(box(0.9, 1.9, 3, 0x3f7488, sfx + s * 3.15, floorY + 1.45, sfz));
  for (const dx of [-1.55, 1.55]) sofa.push(box(2.8, 0.55, 2.2, 0x62a1b4, sfx + dx, floorY + 1.7, sfz + 0.1));
  sofa.push(box(1.1, 1.1, 0.4, 0xf2c14e, sfx - 2.2, floorY + 2.6, sfz + 0.2).rotateZ(0.2));
  for (const dx of [-3.2, 3.2]) for (const dz of [-1.2, 1.2]) sofa.push(paint(new CylinderGeometry(0.14, 0.1, 0.4, 8), col(0x5a3b26)).translate(sfx + dx, floorY + 0.2, sfz + dz));
  const tx = -12.5, tz = wallZ + 3;
  sofa.push(
    paint(new CylinderGeometry(1.5, 1.5, 0.2, 20), col(0xc99560)).translate(tx, floorY + 3.1, tz),
    paint(new CylinderGeometry(0.14, 0.2, 3, 8), col(0x5a3b26)).translate(tx, floorY + 1.5, tz),
    paint(new CylinderGeometry(0.8, 0.9, 0.12, 14), col(0x5a3b26)).translate(tx, floorY + 0.06, tz),
  );
  sofa.push(paint(new CylinderGeometry(0.9, 0.65, 1.4, 14), col(0xd8714a)).translate(-16, floorY + 0.7, wallZ + 1.2));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const leaf = paint(new SphereGeometry(0.5, 8, 6), col(i % 2 ? 0x4fa36a : 0x3f8f58)).scale(0.5, 2.6, 0.25);
    leaf.rotateZ(Math.cos(a) * 0.55).rotateX(Math.sin(a) * 0.55).translate(-16 + Math.cos(a) * 0.6, floorY + 2.7, wallZ + 1.2 + Math.sin(a) * 0.6);
    sofa.push(leaf);
  }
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
    o.setHex(Math.floor((x + 40) / 1.8) % 2 === 0 ? 0x2f6b80 : 0x285d72);
    if (y < floorY + wainH) o.setHex(0x2f8a79);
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
    photoHit: photo.hit,
    setPhoto: photo.setPhoto,
  };
}
