// The room around the tank, redone: a bright striped-wallpaper wall with a mint wainscot, a wide
// sideboard the tank stands on (lamp, books, plant and a photo on top), framed prints, a wood floor, a rug, and (for the 3D fish cam) a sofa, side lamp and a
// distant room shell. All flat vertex-colored geometry built in code, merged into a few meshes.
import * as THREE from "three";
import { TANK } from "../config";
import { paint, merge } from "../models/geo";
import { decorMat } from "./materials";

export interface Room {
  /** everything in the room (always visible) */
  group: THREE.Group;
  /** distant room shell, only drawn while the 3D fish cam is active */
  povOnly: THREE.Group;
}

const sstep = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;
const col = (hex: number) => (_x: number, _y: number, _z: number, o: THREE.Color) => o.setHex(hex);
const basic = (extra: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, ...extra });
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** a box with a faint top-to-bottom shade so flat parts don't look like paper cut-outs */
const box = (w: number, h: number, d: number, hex: number, x: number, y: number, z: number) =>
  paint(new THREE.BoxGeometry(w, h, d), (_x, py, _z, o) => o.setHex(hex).offsetHSL(0, 0, (py / Math.max(h, 0.6)) * 0.05)).translate(x, y, z);

const WARM = new THREE.Color(0xfff1cf);
const CREAM = 0xfbf4e4;

/** Glow of a lamp on the wall + soft darkening toward the edges and the floor. */
function lit(o: THREE.Color, x: number, y: number, lamps: [number, number][]) {
  let g = 0;
  for (const [lx, ly] of lamps) g = Math.max(g, Math.exp(-(((x - lx) / 4.2) ** 2 + ((y - ly) / 4.6) ** 2)));
  o.lerp(WARM, g * 0.5);
  o.multiplyScalar(1 - 0.2 * sstep(Math.hypot(x * 0.7, (y - 3) * 0.6), 7, 18));
}

export function createRoom(): Room {
  const group = new THREE.Group();
  const D = TANK.d;
  const wallZ = -D / 2 - 0.5; // the sideboard sits flush against the wall
  const floorY = -6.7;
  const wallTop = 22;
  const wainH = 4.2;
  const lampX = -6.4;
  const lampTop = -0.35 + 2.3;
  const lamps: [number, number][] = [[lampX, lampTop]];

  // ------------------------------------------------------------------ wall
  const wallW = 70;
  const wallH = wallTop - floorY;
  const wall = paint(new THREE.PlaneGeometry(wallW, wallH, 234, 22).translate(0, floorY + wallH / 2, wallZ), (x, y, _z, o) => {
    const i = Math.round((x + wallW / 2) / 0.3);
    o.setHex(Math.floor(i / 6) % 2 === 0 ? 0xfbeccb : 0xf3dcab); // wide soft stripes
    o.multiplyScalar(0.95 + 0.05 * sstep(y, floorY + wainH, floorY + wainH + 8)); // a touch deeper near the floor
    lit(o, x, y, lamps);
  });
  const wain = paint(new THREE.PlaneGeometry(wallW, wainH, 234, 3).translate(0, floorY + wainH / 2, wallZ + 0.03), (x, y, _z, o) => {
    const i = Math.round((x + wallW / 2) / 0.3);
    o.setHex(i % 2 === 0 ? 0x74b09d : 0x8cc6b2); // beadboard grooves
    o.multiplyScalar(0.9 + 0.1 * sstep(y, floorY, floorY + wainH));
    lit(o, x, y, lamps);
  });
  group.add(new THREE.Mesh(merge([wall, wain]), basic()));
  group.add(new THREE.Mesh(merge([
    box(wallW, 0.28, 0.34, CREAM, 0, floorY + wainH + 0.1, wallZ + 0.17), // chair rail
    box(wallW, 0.6, 0.24, CREAM, 0, floorY + 0.3, wallZ + 0.12), // baseboard
  ]), decorMat));

  // ------------------------------------------------------------------ floor + rug
  const planks: THREE.BufferGeometry[] = [paint(new THREE.PlaneGeometry(wallW, 40).rotateX(-Math.PI / 2).translate(0, floorY - 0.01, wallZ + 20), col(0x6a452a))];
  const PW = 1.4;
  for (let k = -25; k <= 25; k++) {
    const v = hash(k + 5);
    planks.push(
      paint(new THREE.PlaneGeometry(PW - 0.06, 40, 1, 4).rotateX(-Math.PI / 2).translate(k * PW, floorY, wallZ + 20), (x, _y, z, o) => {
        o.setHex(0xcf9a66).offsetHSL((v - 0.5) * 0.02, (v - 0.5) * 0.1, (v - 0.5) * 0.12);
        o.multiplyScalar(1 - 0.3 * sstep(Math.abs(x), 6, 26));
        o.multiplyScalar(1 - 0.22 * sstep(wallZ + 4 - z, 0, 4)); // darker where wall meets floor
      }),
    );
  }
  group.add(new THREE.Mesh(merge(planks), basic()));
  const rug = paint(new THREE.CircleGeometry(11, 48), (x, y, _z, o) => {
    const r = Math.hypot(x, y) / 11;
    o.setHex(r > 0.9 ? 0xe9c36c : r > 0.78 ? 0x2f5d79 : r > 0.7 ? 0xf1e6cc : 0xd8654a);
  });
  rug.rotateX(-Math.PI / 2).scale(1.35, 1, 0.55);
  const rugMesh = new THREE.Mesh(rug, basic());
  rugMesh.position.set(0, floorY + 0.012, 1.4);
  group.add(rugMesh);

  // ------------------------------------------------------------------ sideboard (the tank stands on it)
  const SBW = 19, bodyD = D + 0.8, front = bodyD / 2;
  const sb: THREE.BufferGeometry[] = [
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
    sb.push(paint(new THREE.SphereGeometry(0.16, 10, 8), col(0xf0cf7a)).translate(hx, -3.2, front + 0.2)); // knob
  }
  group.add(new THREE.Mesh(merge(sb), decorMat));

  // ------------------------------------------------------------------ things on the sideboard
  const topY = -0.375;
  const decor: THREE.BufferGeometry[] = [];
  // table lamp (left)
  decor.push(
    paint(new THREE.CylinderGeometry(0.55, 0.65, 0.16, 18), col(0x5a3b26)).translate(lampX, topY + 0.08, -0.3),
    paint(new THREE.CylinderGeometry(0.28, 0.4, 1.0, 14), col(0x4aa3a0)).translate(lampX, topY + 0.66, -0.3),
    paint(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8), col(0xd8b25a)).translate(lampX, topY + 1.5, -0.3),
  );
  // stack of books (left, next to the lamp)
  [0xe0584d, 0x3f7fc4, 0xf2c14e].forEach((c, i) => decor.push(box(1.35 - i * 0.12, 0.26, 0.95, c, -5.05 + i * 0.05, topY + 0.13 + i * 0.26, 0.7)));
  // plant in a pot (right)
  decor.push(paint(new THREE.CylinderGeometry(0.62, 0.44, 0.85, 16), (_x, y, _z, o) => o.setHex(0xd8714a).offsetHSL(0, 0, y * 0.08)).translate(6.2, topY + 0.43, -0.2));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const leaf = paint(new THREE.IcosahedronGeometry(0.34, 1), (_x, y, _z, o) => o.setHex(i % 2 ? 0x4fa36a : 0x76c585).offsetHSL(0, 0, y * 0.12));
    leaf.scale(0.62, 1.9, 0.62).rotateZ(Math.cos(a) * 0.5).rotateX(Math.sin(a) * 0.5);
    leaf.translate(6.2 + Math.cos(a) * 0.3, topY + 1.55 + (i % 3) * 0.12, -0.2 + Math.sin(a) * 0.22);
    decor.push(leaf);
  }
  // little framed photo (right, in front of the plant)
  decor.push(
    box(1.15, 1.35, 0.07, CREAM, 5.05, topY + 0.7, 0.9),
    paint(new THREE.PlaneGeometry(0.9, 1.1), (_x, y, _z, o) => o.setHex(0x8fd0e6).lerp(new THREE.Color(0xf6e7b4), sstep(y, -0.3, 0.55))).translate(5.05, topY + 0.7, 0.95),
    paint(new THREE.CircleGeometry(0.22, 18, 0, Math.PI), col(0x6bbf7a)).translate(4.9, topY + 0.42, 0.96),
  );
  group.add(new THREE.Mesh(merge(decor), decorMat));
  // lamp shade (glowing) + soft halo on the wall behind it
  const shade = new THREE.Mesh(paint(new THREE.CylinderGeometry(0.62, 0.98, 0.95, 20, 1, true), (_x, y, _z, o) => o.setHex(0xffe3a0).offsetHSL(0, 0, y * 0.06)), basic({ side: THREE.DoubleSide }));
  shade.position.set(lampX, topY + 1.9, -0.3);
  group.add(shade);
  const halo = new THREE.Mesh(
    paint(new THREE.CircleGeometry(3.4, 36), (x, y, _z, o) => o.setHex(0xffd88a).multiplyScalar(Math.max(0, 1 - Math.hypot(x, y) / 3.4) ** 1.5)),
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  halo.position.set(lampX, lampTop, wallZ + 0.05);
  group.add(halo);

  // ------------------------------------------------------------------ prints on the wall either side of the tank
  const prints: THREE.BufferGeometry[] = [];
  const frame = (cx: number, cy: number, w: number, h: number, bg: number) => {
    prints.push(box(w + 0.34, h + 0.34, 0.12, CREAM, cx, cy, wallZ + 0.1));
    prints.push(paint(new THREE.PlaneGeometry(w, h, 1, 4).translate(cx, cy, wallZ + 0.17), (_x, y, _z, o) => o.setHex(bg).offsetHSL(0, 0, (y - cy) * 0.025)));
  };
  frame(-6.2, 4.3, 1.7, 2.3, 0x5fb4c9);
  const fish = (cx: number, cy: number, s: number, hex: number) => {
    prints.push(paint(new THREE.CircleGeometry(0.5 * s, 20).scale(1.35, 0.85, 1).translate(cx, cy, wallZ + 0.18), col(hex)));
    prints.push(paint(new THREE.CircleGeometry(0.4 * s, 3).rotateZ(Math.PI).translate(cx - 0.8 * s, cy, wallZ + 0.18), col(hex)));
    prints.push(paint(new THREE.CircleGeometry(0.07 * s, 10).translate(cx + 0.38 * s, cy + 0.1 * s, wallZ + 0.19), col(0x16303a)));
  };
  fish(-6.1, 4.6, 0.85, 0xf2793a);
  fish(-6.35, 3.7, 0.5, 0xf6c34a);
  frame(6.2, 4.3, 1.7, 2.3, 0xf4b6a0);
  prints.push(paint(new THREE.CircleGeometry(0.36, 20).translate(6.3, 4.95, wallZ + 0.18), col(0xfff2a8)));
  prints.push(paint(new THREE.CircleGeometry(0.6, 28, 0, Math.PI).scale(1, 0.9, 1).translate(5.95, 3.15, wallZ + 0.18), col(0x7cc58a)));
  prints.push(paint(new THREE.CircleGeometry(0.5, 28, 0, Math.PI).scale(1, 0.8, 1).translate(6.55, 3.15, wallZ + 0.19), col(0x5aa874)));
  group.add(new THREE.Mesh(merge(prints), decorMat));

  // ------------------------------------------------------------------ living-room furniture (visible from the 3D fish cam)
  const sofa: THREE.BufferGeometry[] = [];
  const sfx = 13, sfz = wallZ + 3.2;
  sofa.push(box(7.2, 1.2, 3, 0x4f8fa3, sfx, floorY + 0.9, sfz));
  sofa.push(box(7.2, 2.6, 0.9, 0x3f7488, sfx, floorY + 2.1, sfz - 1.05));
  for (const s of [-1, 1]) sofa.push(box(0.9, 1.9, 3, 0x3f7488, sfx + s * 3.15, floorY + 1.45, sfz));
  for (const dx of [-1.55, 1.55]) sofa.push(box(2.8, 0.55, 2.2, 0x62a1b4, sfx + dx, floorY + 1.7, sfz + 0.1));
  sofa.push(box(1.1, 1.1, 0.4, 0xf2c14e, sfx - 2.2, floorY + 2.6, sfz + 0.2).rotateZ(0.2));
  for (const dx of [-3.2, 3.2]) for (const dz of [-1.2, 1.2]) sofa.push(paint(new THREE.CylinderGeometry(0.14, 0.1, 0.4, 8), col(0x5a3b26)).translate(sfx + dx, floorY + 0.2, sfz + dz));
  const tx = -12.5, tz = wallZ + 3;
  sofa.push(
    paint(new THREE.CylinderGeometry(1.5, 1.5, 0.2, 20), col(0xc99560)).translate(tx, floorY + 3.1, tz),
    paint(new THREE.CylinderGeometry(0.14, 0.2, 3, 8), col(0x5a3b26)).translate(tx, floorY + 1.5, tz),
    paint(new THREE.CylinderGeometry(0.8, 0.9, 0.12, 14), col(0x5a3b26)).translate(tx, floorY + 0.06, tz),
    paint(new THREE.CylinderGeometry(0.4, 0.5, 0.7, 12), col(0xf1e6cc)).translate(tx, floorY + 3.65, tz),
    paint(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 6), col(0x2a2f36)).translate(tx, floorY + 4.3, tz),
  );
  sofa.push(paint(new THREE.CylinderGeometry(0.9, 0.65, 1.4, 14), col(0xd8714a)).translate(-16, floorY + 0.7, wallZ + 1.2));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const leaf = paint(new THREE.SphereGeometry(0.5, 8, 6), col(i % 2 ? 0x4fa36a : 0x3f8f58)).scale(0.5, 2.6, 0.25);
    leaf.rotateZ(Math.cos(a) * 0.55).rotateX(Math.sin(a) * 0.55).translate(-16 + Math.cos(a) * 0.6, floorY + 2.7, wallZ + 1.2 + Math.sin(a) * 0.6);
    sofa.push(leaf);
  }
  group.add(new THREE.Mesh(merge(sofa), decorMat));
  const sideShade = new THREE.Mesh(paint(new THREE.CylinderGeometry(0.7, 1.05, 1.1, 18, 1, true), col(0xffe2a0)), basic({ side: THREE.DoubleSide }));
  sideShade.position.set(tx, floorY + 4.9, tz);
  group.add(sideShade);

  // ------------------------------------------------------------------ distant room shell (3D fish cam only)
  const povOnly = new THREE.Group();
  const frontZ = wallZ + 34, sideX = 26, ceilY = 22;
  // (painted before the plane is moved, so x / y are local: y is shifted to world height here)
  const midY = (ceilY + floorY) / 2;
  const paper = (x: number, ly: number, _z: number, o: THREE.Color) => {
    const y = ly + midY;
    o.setHex(Math.floor((x + 40) / 1.8) % 2 === 0 ? 0xfbeccb : 0xf3dcab);
    if (y < floorY + wainH) o.setHex(0x80bba7);
    o.multiplyScalar(THREE.MathUtils.lerp(0.78, 1, clamp((y - floorY) / 14, 0, 1)));
  };
  const shellMat = basic();
  const frontW = paint(new THREE.PlaneGeometry(sideX * 2, ceilY - floorY, 60, 1), paper);
  frontW.rotateY(Math.PI).translate(0, (ceilY + floorY) / 2, frontZ);
  povOnly.add(new THREE.Mesh(frontW, shellMat));
  for (const s of [-1, 1]) {
    const sw = paint(new THREE.PlaneGeometry(frontZ - wallZ, ceilY - floorY, 20, 1), paper);
    sw.rotateY(-s * Math.PI / 2).translate(s * sideX, (ceilY + floorY) / 2, (frontZ + wallZ) / 2);
    povOnly.add(new THREE.Mesh(sw, shellMat));
  }
  const ceil = paint(new THREE.PlaneGeometry(sideX * 2, frontZ - wallZ), col(0xfff7e6));
  ceil.rotateX(Math.PI / 2).translate(0, ceilY, (frontZ + wallZ) / 2);
  povOnly.add(new THREE.Mesh(ceil, shellMat));
  return { group, povOnly };
}
