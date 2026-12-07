// A simple low-detail room around the tank so the 3D fish view isn't looking into a void.
// Everything is flat-colored boxes/cylinders merged into a couple of meshes.
import * as THREE from "three";
import { TANK } from "../config";
import { paint, solid, merge } from "../models/geo";
import { decorMat } from "./materials";

const FLOOR_Y = -6.7; // underside of the stand
const BACK_Z = -TANK.d / 2 - 6;
const SIDE_X = 16;
const FRONT_Z = 14;
const CEIL_Y = 14;

const box = (w: number, h: number, d: number, hex: number, x: number, y: number, z: number) =>
  solid(new THREE.BoxGeometry(w, h, d), hex).translate(x, y, z);
const cyl = (rt: number, rb: number, h: number, hex: number, x: number, y: number, z: number, seg = 10) =>
  solid(new THREE.CylinderGeometry(rt, rb, h, seg), hex).translate(x, y, z);
const ball = (r: number, hex: number, x: number, y: number, z: number) =>
  solid(new THREE.SphereGeometry(r, 10, 8), hex).translate(x, y, z);

function pottedPlant(x: number, z: number, scale = 1): THREE.BufferGeometry[] {
  const y0 = FLOOR_Y;
  return [
    cyl(0.7 * scale, 0.55 * scale, 1.2 * scale, 0xc9774d, x, y0 + 0.6 * scale, z),
    ball(1.0 * scale, 0x4f9a55, x, y0 + 2.0 * scale, z),
    ball(0.7 * scale, 0x6ab86b, x + 0.5 * scale, y0 + 2.6 * scale, z + 0.2 * scale),
    ball(0.65 * scale, 0x3f8a4c, x - 0.5 * scale, y0 + 2.5 * scale, z - 0.2 * scale),
  ];
}

export interface Room {
  /** always visible (back + side walls, floor, ceiling and their furniture) */
  group: THREE.Group;
  /** only needed while looking out from inside the tank (front wall + sofa etc.) */
  povOnly: THREE.Group;
}

export function createRoom(): Room {
  const group = new THREE.Group();
  const povOnly = new THREE.Group();
  const H = FRONT_Z - BACK_Z;

  // ---- shell ----
  const wallCol = (top: number, bottom: number) => (_x: number, y: number, _z: number, o: THREE.Color) =>
    o.setHex(top).lerp(new THREE.Color(bottom), THREE.MathUtils.clamp((CEIL_Y - y) / (CEIL_Y - FLOOR_Y), 0, 1));
  const shellMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const wallH = CEIL_Y - FLOOR_Y;
  const wallY = (CEIL_Y + FLOOR_Y) / 2;

  // back wall keeps the original dark-teal look (a plain gradient is all the front view needs)
  const back = new THREE.Mesh(paint(new THREE.PlaneGeometry(SIDE_X * 2, wallH, 1, 8), wallCol(0x2a5560, 0x1b3d48)), shellMat);
  back.geometry.translate(0, wallY, BACK_Z);
  group.add(back);
  for (const s of [-1, 1]) {
    const g = paint(new THREE.PlaneGeometry(H, wallH, 1, 8), wallCol(0x2d5a66, 0x1d424d));
    g.rotateY(-s * Math.PI / 2).translate(s * SIDE_X, wallY, (BACK_Z + FRONT_Z) / 2);
    group.add(new THREE.Mesh(g, shellMat));
  }
  const ceil = paint(new THREE.PlaneGeometry(SIDE_X * 2, H), (_x, _y, _z, o) => o.setHex(0xcfe3e6));
  ceil.rotateX(Math.PI / 2).translate(0, CEIL_Y, (BACK_Z + FRONT_Z) / 2);
  group.add(new THREE.Mesh(ceil, new THREE.MeshBasicMaterial({ vertexColors: true })));

  const floor = paint(new THREE.PlaneGeometry(SIDE_X * 2, H, 16, 1), (x, _y, _z, o) => {
    o.setHex(Math.floor((x + SIDE_X) / 2) % 2 ? 0xb98a5d : 0xa97b50);
  });
  floor.rotateX(-Math.PI / 2).translate(0, FLOOR_Y, (BACK_Z + FRONT_Z) / 2);
  group.add(new THREE.Mesh(floor, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));

  // front wall: only matters when the fish turns around (camera sits outside it in the 2D view)
  const frontWall = paint(new THREE.PlaneGeometry(SIDE_X * 2, wallH, 1, 8), wallCol(0x2d5a66, 0x1d424d));
  frontWall.rotateY(Math.PI).translate(0, wallY, FRONT_Z);
  povOnly.add(new THREE.Mesh(frontWall, shellMat));

  // ---- furniture / props ----
  const parts: THREE.BufferGeometry[] = [];
  const pov: THREE.BufferGeometry[] = [];

  // baseboards
  parts.push(box(SIDE_X * 2, 0.5, 0.15, 0xe8e2d4, 0, FLOOR_Y + 0.25, BACK_Z + 0.08));
  for (const s of [-1, 1]) parts.push(box(0.15, 0.5, H, 0xe8e2d4, s * (SIDE_X - 0.08), FLOOR_Y + 0.25, (BACK_Z + FRONT_Z) / 2));

  // round rug in front of the stand
  parts.push(cyl(6, 6, 0.06, 0xd9695f, 0, FLOOR_Y + 0.03, 1.5, 24));
  parts.push(cyl(4.4, 4.4, 0.08, 0xf2d9a0, 0, FLOOR_Y + 0.04, 1.5, 24));

  // plants either side of the stand
  parts.push(...pottedPlant(-8.5, -4.5, 1.3), ...pottedPlant(9.5, -3.5, 1.0));

  // shelf on the back wall (right) with books + a jar
  const shelfY = 3.2, shelfX = 9.5;
  parts.push(box(6, 0.25, 1.2, 0x8a5a3a, shelfX, shelfY, BACK_Z + 0.7));
  parts.push(box(0.3, 0.35, 0.2, 0x5a3a28, shelfX - 2.4, shelfY - 0.3, BACK_Z + 0.3));
  parts.push(box(0.3, 0.35, 0.2, 0x5a3a28, shelfX + 2.4, shelfY - 0.3, BACK_Z + 0.3));
  const books = [0xd9695f, 0x4a87b8, 0xe0b94f, 0x5aa36b, 0x8d6bb5];
  books.forEach((c, i) => parts.push(box(0.35, 1.2 + (i % 3) * 0.25, 0.9, c, shelfX - 2.4 + i * 0.4, shelfY + 0.62 + (i % 3) * 0.12, BACK_Z + 0.7)));
  parts.push(cyl(0.45, 0.45, 1.0, 0xcfeaf2, shelfX + 1.2, shelfY + 0.62, BACK_Z + 0.7));
  parts.push(ball(0.35, 0x5aa36b, shelfX + 1.2, shelfY + 1.35, BACK_Z + 0.7));
  parts.push(cyl(0.5, 0.4, 0.7, 0xc9774d, shelfX + 2.3, shelfY + 0.48, BACK_Z + 0.7));
  parts.push(ball(0.5, 0x6ab86b, shelfX + 2.3, shelfY + 1.0, BACK_Z + 0.7));

  // picture frames
  parts.push(box(2.6, 1.9, 0.12, 0xe8e2d4, -3.5, 7.5, BACK_Z + 0.07));
  parts.push(box(2.2, 1.5, 0.14, 0xf2c97d, -3.5, 7.5, BACK_Z + 0.08));
  parts.push(box(1.6, 2.2, 0.12, 0x23313a, 3.5, 8.2, BACK_Z + 0.07));
  parts.push(box(1.3, 1.9, 0.14, 0x7fb6c9, 3.5, 8.2, BACK_Z + 0.08));
  parts.push(box(0.12, 2.4, 3.2, 0xe8e2d4, -SIDE_X + 0.07, 6.5, -1));
  parts.push(box(0.14, 2.0, 2.8, 0xd9a4b5, -SIDE_X + 0.08, 6.5, -1));

  // side table + lamp on the right
  parts.push(box(2.6, 0.2, 2.6, 0x8a5a3a, SIDE_X - 2.2, FLOOR_Y + 2.3, 1));
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) parts.push(box(0.2, 2.3, 0.2, 0x6f4a30, SIDE_X - 2.2 + dx * 1.1, FLOOR_Y + 1.15, 1 + dz * 1.1));
  parts.push(cyl(0.12, 0.3, 1.4, 0x23313a, SIDE_X - 2.2, FLOOR_Y + 3.1, 1));

  // sofa against the front wall + big pillow cushions (only seen when the fish turns around)
  const sofaZ = FRONT_Z - 1.6;
  pov.push(box(10, 1.6, 3, 0x4a7f94, 0, FLOOR_Y + 0.8, sofaZ));
  pov.push(box(10, 2.2, 0.9, 0x3d6d82, 0, FLOOR_Y + 2.2, sofaZ + 1.0));
  for (const s of [-1, 1]) pov.push(box(0.9, 2.4, 3, 0x3d6d82, s * 4.8, FLOOR_Y + 1.3, sofaZ));
  pov.push(box(1.6, 1.4, 0.5, 0xe0b94f, -2.5, FLOOR_Y + 2.1, sofaZ + 0.1));
  pov.push(box(1.6, 1.4, 0.5, 0xd9695f, 2.5, FLOOR_Y + 2.1, sofaZ + 0.1));
  pov.push(box(2.8, 1.8, 0.12, 0xe8e2d4, 0, 3, FRONT_Z - 0.08));
  pov.push(box(2.4, 1.4, 0.14, 0xf2c97d, 0, 3, FRONT_Z - 0.1));
  pov.push(...pottedPlant(-9, FRONT_Z - 2.5, 1.2), ...pottedPlant(9, FRONT_Z - 2.5, 1.2));

  group.add(new THREE.Mesh(merge(parts), decorMat));
  povOnly.add(new THREE.Mesh(merge(pov), decorMat));

  // ---- window with a soft daylight glow on the back wall (left) ----
  const wx = -10, wy = 5.5, wz = BACK_Z + 0.05;
  const glow = paint(new THREE.PlaneGeometry(4.2, 5.2), (_x, y, _z, o) => o.setHex(0xdff3ff).lerp(new THREE.Color(0xa7d8f0), THREE.MathUtils.clamp((5.2 / 2 - y) / 5.2, 0, 1)));
  glow.translate(wx, wy, wz);
  group.add(new THREE.Mesh(glow, new THREE.MeshBasicMaterial({ vertexColors: true })));
  const frame = [
    box(4.8, 0.3, 0.2, 0xe8e2d4, wx, wy + 2.7, wz + 0.1),
    box(4.8, 0.3, 0.2, 0xe8e2d4, wx, wy - 2.7, wz + 0.1),
    box(0.3, 5.7, 0.2, 0xe8e2d4, wx - 2.25, wy, wz + 0.1),
    box(0.3, 5.7, 0.2, 0xe8e2d4, wx + 2.25, wy, wz + 0.1),
    box(0.15, 5.2, 0.15, 0xe8e2d4, wx, wy, wz + 0.1),
    box(4.2, 0.15, 0.15, 0xe8e2d4, wx, wy, wz + 0.1),
    // curtains
    box(1.0, 5.8, 0.4, 0xf2c97d, wx - 3.1, wy, wz + 0.25),
    box(1.0, 5.8, 0.4, 0xf2c97d, wx + 3.1, wy, wz + 0.25),
  ];
  group.add(new THREE.Mesh(merge(frame), decorMat));

  return { group, povOnly };
}
