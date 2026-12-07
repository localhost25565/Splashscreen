// The room around the tank: striped wallpaper, wainscot, wood floor, window, shelf, picture frames, rug, lamp.
// All flat vertex-colored geometry built in code (no textures).
import * as THREE from "three";
import { TANK } from "../config";
import { paint, merge } from "../models/geo";
import { decorMat } from "./materials";

const col = (hex: number) => (_x: number, _y: number, _z: number, o: THREE.Color) => o.setHex(hex);
const basic = (extra: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, ...extra });

export interface Room {
  /** everything in the room (always visible) */
  group: THREE.Group;
  /** kept for the stage API: nothing is POV-only in the open living room */
  povOnly: THREE.Group;
}

export function createRoom(): Room {
  const scene = new THREE.Group();
  const wallZ = -TANK.d / 2 - 0.5; // tank stand sits flush against the wall
  const floorY = -6.7;
  const wallTop = 22;

  // ---- wallpaper: soft vertical stripes, darker toward the floor ----
  const wallW = 70, wallBottom = floorY, wallH = wallTop - wallBottom;
  const wall = paint(new THREE.PlaneGeometry(wallW, wallH, 70, 1), (x, y, _z, o) => {
    const stripe = Math.floor((x + 40) / 1.6) % 2 === 0;
    o.setHex(stripe ? 0xcdbb98 : 0xc4b28f);
    o.multiplyScalar(THREE.MathUtils.lerp(0.55, 0.9, THREE.MathUtils.clamp((y - wallBottom) / 14, 0, 1)));
  });
  const wallMesh = new THREE.Mesh(wall, basic());
  wallMesh.position.set(0, (wallTop + wallBottom) / 2, wallZ);
  scene.add(wallMesh);

  // ---- wainscot panel + baseboard + chair rail ----
  const wainH = 4.2;
  const wain = paint(new THREE.PlaneGeometry(wallW, wainH, 1, 1), (_x, y, _z, o) => o.setHex(0x8fb09a).multiplyScalar(0.8 + 0.12 * (y / wainH + 0.5)));
  const wainMesh = new THREE.Mesh(wain, basic());
  wainMesh.position.set(0, floorY + wainH / 2, wallZ + 0.01);
  scene.add(wainMesh);
  const trimParts: THREE.BufferGeometry[] = [
    paint(new THREE.BoxGeometry(wallW, 0.5, 0.25), col(0xf1e8d4)).translate(0, floorY + 0.25, wallZ + 0.12),
    paint(new THREE.BoxGeometry(wallW, 0.28, 0.3), col(0xf1e8d4)).translate(0, floorY + wainH + 0.1, wallZ + 0.15),
  ];
  // wainscot panel grooves
  for (let x = -32; x <= 32; x += 4.4) trimParts.push(paint(new THREE.BoxGeometry(0.1, wainH - 1.4, 0.06), col(0xcfc2a6)).translate(x, floorY + wainH / 2 + 0.1, wallZ + 0.04));
  scene.add(new THREE.Mesh(merge(trimParts), decorMat));

  // ---- wooden floor planks (the stand sits on it) ----
  const floor = paint(new THREE.PlaneGeometry(70, 26, 70, 1), (x, _y, z, o) => {
    const plank = Math.floor((x + 40) / 1.3);
    const v = ((plank * 7919) % 13) / 13;
    o.setHex(0x8a5f3c).lerp(new THREE.Color(0xa87a50), v * 0.8);
    o.multiplyScalar(THREE.MathUtils.lerp(1, 0.55, THREE.MathUtils.clamp((-z + 8) / 22, 0, 1) * 0.5));
    if (Math.abs(((x + 40) / 1.3) % 1) < 0.03) o.multiplyScalar(0.6);
  });
  floor.rotateX(-Math.PI / 2);
  const floorMesh = new THREE.Mesh(floor, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  floorMesh.position.set(0, floorY - 0.01, wallZ + 12);
  scene.add(floorMesh);

  // ---- rug under the stand ----
  const rug = paint(new THREE.CircleGeometry(11, 48), (x, y, _z, o) => {
    const r = Math.hypot(x, y) / 11;
    o.setHex(r > 0.9 ? 0xd9b66a : r > 0.78 ? 0x2d4f6b : r > 0.7 ? 0xe8dcc4 : 0xb5523f);
  });
  rug.rotateX(-Math.PI / 2).scale(1.35, 1, 0.55);
  const rugMesh = new THREE.Mesh(rug, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  rugMesh.position.set(0, floorY + 0.01, 1.2);
  scene.add(rugMesh);

  // ---- window with daylight (right side of the wall) ----
  const wx = 0, wy = 9.4, ww = 3.4, wh = 3.0;
  const sky = paint(new THREE.PlaneGeometry(ww, wh, 1, 6), (_x, y, _z, o) => {
    o.setHex(0xffe9b0).lerp(new THREE.Color(0x86c9ee), THREE.MathUtils.clamp((y + wh / 2) / wh, 0, 1) * 1.0);
  });
  const skyMesh = new THREE.Mesh(sky, basic());
  skyMesh.position.set(wx, wy, wallZ + 0.03);
  scene.add(skyMesh);
  const winParts: THREE.BufferGeometry[] = [];
  const t = 0.28, fz = wallZ + 0.1;
  winParts.push(paint(new THREE.BoxGeometry(ww + t * 2, t, 0.3), col(0xf1e8d4)).translate(wx, wy + wh / 2 + t / 2, fz));
  winParts.push(paint(new THREE.BoxGeometry(ww + t * 2, t * 1.4, 0.45), col(0xf1e8d4)).translate(wx, wy - wh / 2 - t * 0.7, fz + 0.1));
  winParts.push(paint(new THREE.BoxGeometry(t, wh, 0.3), col(0xf1e8d4)).translate(wx - ww / 2 - t / 2, wy, fz));
  winParts.push(paint(new THREE.BoxGeometry(t, wh, 0.3), col(0xf1e8d4)).translate(wx + ww / 2 + t / 2, wy, fz));
  winParts.push(paint(new THREE.BoxGeometry(t * 0.6, wh, 0.2), col(0xf1e8d4)).translate(wx, wy, fz));
  winParts.push(paint(new THREE.BoxGeometry(ww, t * 0.6, 0.2), col(0xf1e8d4)).translate(wx, wy + 0.4, fz));
  scene.add(new THREE.Mesh(merge(winParts), decorMat));
  // curtains + rod
  const curtains: THREE.BufferGeometry[] = [paint(new THREE.CylinderGeometry(0.1, 0.1, ww + 2.6, 8), col(0x5a3b26)).rotateZ(Math.PI / 2).translate(wx, wy + wh / 2 + 0.9, fz + 0.5)];
  for (const sx of [-1, 1]) {
    const c = paint(new THREE.PlaneGeometry(1.0, wh + 1.0, 6, 1), (x, y, _z, o) => {
      o.setHex(0xd9855a).multiplyScalar(0.85 + 0.15 * Math.sin(x * 9));
    });
    const cp = c.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 9) * 0.1);
    c.computeVertexNormals();
    c.translate(wx + sx * (ww / 2 + 0.55), wy - 0.1, fz + 0.4);
    curtains.push(c);
  }
  scene.add(new THREE.Mesh(merge(curtains), decorMat));
  // little clouds in the sky
  const clouds = merge([
    paint(new THREE.CircleGeometry(0.55, 14), col(0xffffff)).scale(1.6, 0.7, 1).translate(wx - 1.2, wy + 1.9, 0),
    paint(new THREE.CircleGeometry(0.4, 14), col(0xffffff)).scale(1.7, 0.7, 1).translate(wx + 1.2, wy + 0.9, 0),
  ]);
  const cloudMesh = new THREE.Mesh(clouds, basic({ opacity: 0.9, transparent: true }));
  cloudMesh.position.z = wallZ + 0.05;
  scene.add(cloudMesh);
  // light shaft on the floor under the window
  const shaft = paint(new THREE.PlaneGeometry(4.2, 7, 1, 1), (_x, y, _z, o) => o.setHex(0xfff2c8).multiplyScalar(THREE.MathUtils.clamp((y + 3.5) / 7, 0.2, 1)));
  shaft.rotateX(-Math.PI / 2).translate(wx - 4.2, 0, 0);
  const shaftMesh = new THREE.Mesh(shaft, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.12, depthWrite: false }));
  shaftMesh.position.set(0, floorY + 0.02, wallZ + 4);
  scene.add(shaftMesh);

  // ---- wall shelf with a potted plant, books and a small frame (left side) ----
  const sx = -11, sy = 6.6;
  const shelf: THREE.BufferGeometry[] = [
    paint(new THREE.BoxGeometry(6.6, 0.28, 1.1), col(0xa87a50)).translate(sx, sy, wallZ + 0.6),
    paint(new THREE.BoxGeometry(0.2, 0.7, 0.8), col(0x7a5236)).translate(sx - 2.6, sy - 0.45, wallZ + 0.45),
    paint(new THREE.BoxGeometry(0.2, 0.7, 0.8), col(0x7a5236)).translate(sx + 2.6, sy - 0.45, wallZ + 0.45),
  ];
  // books
  const bookCols = [0xc9503f, 0xe8b64a, 0x3f7fa8, 0x5f9a5a, 0xd98a5a];
  bookCols.forEach((c, i) => shelf.push(paint(new THREE.BoxGeometry(0.32, 1.1 + (i % 3) * 0.25, 0.8), col(c)).translate(sx - 2.4 + i * 0.36, sy + 0.14 + (0.55 + (i % 3) * 0.125), wallZ + 0.6)));
  // pot + leaves
  shelf.push(paint(new THREE.CylinderGeometry(0.55, 0.4, 0.8, 12), col(0xd2744e)).translate(sx + 1.4, sy + 0.54, wallZ + 0.6));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const leaf = paint(new THREE.SphereGeometry(0.4, 8, 6), col(i % 2 ? 0x4f9a55 : 0x3f8548)).scale(0.5, 1.5, 0.3);
    leaf.rotateZ(Math.cos(a) * 0.7).rotateX(Math.sin(a) * 0.5).translate(sx + 1.4 + Math.cos(a) * 0.4, sy + 1.45, wallZ + 0.6 + Math.sin(a) * 0.3);
    shelf.push(leaf);
  }
  // framed picture leaning on the shelf
  shelf.push(paint(new THREE.BoxGeometry(1.5, 1.2, 0.1), col(0xf1e8d4)).translate(sx + 0.1, sy + 0.9, wallZ + 0.3));
  shelf.push(paint(new THREE.BoxGeometry(1.2, 0.9, 0.12), col(0x86c9ee)).translate(sx + 0.1, sy + 0.9, wallZ + 0.32));
  shelf.push(paint(new THREE.ConeGeometry(0.35, 0.5, 4), col(0x4f9a55)).translate(sx - 0.1, sy + 0.8, wallZ + 0.4));
  scene.add(new THREE.Mesh(merge(shelf), decorMat));

  // ---- two framed prints on the wall (a fish and a wave) ----
  const frames: THREE.BufferGeometry[] = [];
  for (const [fx, fy, w, h] of [[-5.2, 12.2, 2.4, 3.2], [-1.2, 12.8, 3.6, 2.4], [3.6, 12.2, 2.4, 3.2]] as const) {
    frames.push(paint(new THREE.BoxGeometry(w + 0.35, h + 0.35, 0.12), col(0x5a3b26)).translate(fx, fy, wallZ + 0.1));
    frames.push(paint(new THREE.BoxGeometry(w, h, 0.14), col(0xf3ead6)).translate(fx, fy, wallZ + 0.11));
  }
  frames.push(paint(new THREE.SphereGeometry(0.7, 12, 8), col(0xe8734a)).scale(1.5, 0.8, 0.1).translate(-5.2, 12.2, wallZ + 0.2));
  frames.push(paint(new THREE.ConeGeometry(0.4, 0.7, 3), col(0xe8734a)).rotateZ(Math.PI / 2).translate(-3.9, 12.2, wallZ + 0.2));
  frames.push(paint(new THREE.CircleGeometry(0.9, 24), col(0xf0c24a)).translate(3.6, 12.6, wallZ + 0.2));
  frames.push(paint(new THREE.PlaneGeometry(2.0, 0.9), col(0x4f9ec4)).translate(3.6, 11.4, wallZ + 0.2));
  frames.push(paint(new THREE.PlaneGeometry(3.2, 0.9), col(0x3f7fa8)).translate(-1.2, 12.1, wallZ + 0.2));
  frames.push(paint(new THREE.PlaneGeometry(3.2, 0.9), col(0xa9d8ec)).translate(-1.2, 13.1, wallZ + 0.2));
  const framesMesh = new THREE.Mesh(merge(frames), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  framesMesh.position.set(9.5, -3.2, 0);
  scene.add(framesMesh);

  // ---- living-room furniture at different depths, so the room reads as a home, not a box ----
  const sofaCol = 0x4f7f8f, sofaDark = 0x3f6a79;
  const sofa: THREE.BufferGeometry[] = [];
  const sfx = 13, sfz = wallZ + 3.2;
  sofa.push(paint(new THREE.BoxGeometry(7.2, 1.2, 3), col(sofaCol)).translate(sfx, floorY + 0.9, sfz));            // seat base
  sofa.push(paint(new THREE.BoxGeometry(7.2, 2.6, 0.9), col(sofaDark)).translate(sfx, floorY + 2.1, sfz - 1.05));   // back
  for (const sx of [-1, 1]) sofa.push(paint(new THREE.BoxGeometry(0.9, 1.9, 3), col(sofaDark)).translate(sfx + sx * 3.15, floorY + 1.45, sfz)); // arms
  for (const dx of [-1.55, 1.55]) sofa.push(paint(new THREE.BoxGeometry(2.8, 0.55, 2.2), col(0x5d93a4)).translate(sfx + dx, floorY + 1.7, sfz + 0.1)); // cushions
  sofa.push(paint(new THREE.BoxGeometry(1.1, 1.1, 0.4), col(0xe8b64a)).rotateZ(0.2).translate(sfx - 2.2, floorY + 2.6, sfz + 0.2)); // pillow
  for (const dx of [-3.2, 3.2]) for (const dz of [-1.2, 1.2]) sofa.push(paint(new THREE.CylinderGeometry(0.14, 0.1, 0.4, 8), col(0x5a3b26)).translate(sfx + dx, floorY + 0.2, sfz + dz));
  scene.add(new THREE.Mesh(merge(sofa), decorMat));

  // side table + table lamp (left)
  const tx = -12.5, tz = wallZ + 3;
  const table: THREE.BufferGeometry[] = [
    paint(new THREE.CylinderGeometry(1.5, 1.5, 0.2, 20), col(0xa87a50)).translate(tx, floorY + 3.1, tz),
    paint(new THREE.CylinderGeometry(0.14, 0.2, 3, 8), col(0x5a3b26)).translate(tx, floorY + 1.5, tz),
    paint(new THREE.CylinderGeometry(0.8, 0.9, 0.12, 14), col(0x5a3b26)).translate(tx, floorY + 0.06, tz),
    paint(new THREE.CylinderGeometry(0.4, 0.5, 0.7, 12), col(0xe8dcc4)).translate(tx, floorY + 3.65, tz),
    paint(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 6), col(0x2a2f36)).translate(tx, floorY + 4.3, tz),
  ];
  scene.add(new THREE.Mesh(merge(table), decorMat));
  const shade = new THREE.Mesh(
    paint(new THREE.CylinderGeometry(0.7, 1.05, 1.1, 18, 1, true), col(0xffe2a0)),
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
  );
  shade.position.set(tx, floorY + 4.9, tz);
  scene.add(shade);
  const glow = new THREE.Mesh(
    paint(new THREE.CircleGeometry(2.6, 32), (x, y, _z, o) => o.setHex(0xffd88a).multiplyScalar(Math.max(0, 1 - Math.hypot(x, y) / 2.6))),
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  glow.position.set(tx, floorY + 4.9, tz - 0.5);
  scene.add(glow);

  // big floor plant in a pot (right of the window)
  const plant: THREE.BufferGeometry[] = [paint(new THREE.CylinderGeometry(0.9, 0.65, 1.4, 14), col(0xd2744e)).translate(-16, floorY + 0.7, wallZ + 1.2)];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const leaf = paint(new THREE.SphereGeometry(0.5, 8, 6), col(i % 2 ? 0x4f9a55 : 0x3f8548)).scale(0.5, 2.6, 0.25);
    leaf.rotateZ(Math.cos(a) * 0.55).rotateX(Math.sin(a) * 0.55).translate(-16 + Math.cos(a) * 0.6, floorY + 2.7, wallZ + 1.2 + Math.sin(a) * 0.6);
    plant.push(leaf);
  }
  scene.add(new THREE.Mesh(merge(plant), decorMat));

  // cabinet doors + handles on the tank stand
  const dz = TANK.d / 2 + 0.4 + 0.04;
  const doors: THREE.BufferGeometry[] = [];
  for (const dx of [-2.05, 2.05]) {
    doors.push(paint(new THREE.BoxGeometry(3.8, 4.6, 0.1), (_x, y, _z, o) => o.setHex(0x9a6a44).offsetHSL(0, 0, y * 0.008)).translate(dx, floorY + 3.0, dz));
    doors.push(paint(new THREE.BoxGeometry(3.2, 4.0, 0.06), col(0x84583a)).translate(dx, floorY + 3.0, dz + 0.05));
    doors.push(paint(new THREE.SphereGeometry(0.17, 10, 8), col(0xe6c36a)).translate(dx > 0 ? dx - 1.5 : dx + 1.5, floorY + 3.3, dz + 0.16));
  }
  scene.add(new THREE.Mesh(merge(doors), decorMat));
  // distant room shell, only drawn from inside the tank (3D view) so looking out the front shows a room, not a void
  const povOnly = new THREE.Group();
  const frontZ = wallZ + 34, sideX = 26, ceilY = 22;
  const paper = (_x: number, y: number, _z: number, o: THREE.Color) => o.setHex(0xc4b28f).multiplyScalar(THREE.MathUtils.lerp(0.6, 0.95, THREE.MathUtils.clamp((y - floorY) / 14, 0, 1)));
  const shellMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const frontW = paint(new THREE.PlaneGeometry(sideX * 2, ceilY - floorY), paper);
  frontW.rotateY(Math.PI).translate(0, (ceilY + floorY) / 2, frontZ);
  povOnly.add(new THREE.Mesh(frontW, shellMat));
  for (const sx of [-1, 1]) {
    const sw = paint(new THREE.PlaneGeometry(frontZ - wallZ, ceilY - floorY), paper);
    sw.rotateY(-sx * Math.PI / 2).translate(sx * sideX, (ceilY + floorY) / 2, (frontZ + wallZ) / 2);
    povOnly.add(new THREE.Mesh(sw, shellMat));
  }
  const ceil = paint(new THREE.PlaneGeometry(sideX * 2, frontZ - wallZ), col(0xeee4d0));
  ceil.rotateX(Math.PI / 2).translate(0, ceilY, (frontZ + wallZ) / 2);
  povOnly.add(new THREE.Mesh(ceil, shellMat));
  return { group: scene, povOnly };
}
