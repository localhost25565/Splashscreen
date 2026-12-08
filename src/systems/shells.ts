// Empty shells left behind when a snail dies. They sink to the gravel, foul the water like waste,
// and the player scrubs them up with the cleaning tool for a little pocket money.
import { Camera, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import type { SpeciesId } from "../config";
import { buildEmptyShell } from "../models/critters/snail";
import { floorHeight } from "../scene/stage";

export interface ShellSave {
  s: SpeciesId;
  v: string;
  x: number;
  z: number;
  k: number;
  r: number;
}

interface Shell extends ShellSave {
  mesh: Mesh;
  y: number;
  vy: number;
  settled: boolean;
  /** resting height above the gravel (the shell lies on its side) */
  rest: number;
}

const _v = new Vector3();
/** cones lie on their side; a ramshorn's flat coil rests on its edge, leaning a little */
const rollFor = (s: SpeciesId) => (s === "ramshorn" ? 0.3 : 1.35);

export class ShellSystem {
  readonly group = new Group();
  private list: Shell[] = [];
  private mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 });

  get count() {
    return this.list.length;
  }

  /** drop a shell at (x, y, z); k is the snail's model scale, r its heading */
  add(s: SpeciesId, v: string, x: number, y: number, z: number, k: number, r = Math.random() * Math.PI * 2) {
    const g = buildEmptyShell(s, v);
    const mesh = new Mesh(g, this.mat);
    mesh.scale.setScalar(k);
    const roll = rollFor(s);
    mesh.rotation.set(0, r, roll, "YXZ");
    mesh.castShadow = false;
    const box = g.boundingBox!;
    // after rolling onto its side, half the shell's sideways width is roughly its height off the ground
    const rest = (Math.abs(Math.cos(roll)) * (box.max.y - box.min.y) + Math.sin(roll) * (box.max.x - box.min.x)) * 0.5 * k * 0.85;
    const sh: Shell = { s, v, x, z, k, r, mesh, y, vy: 0, settled: false, rest };
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.list.push(sh);
  }

  /** restore a saved shell straight onto the gravel */
  load(s: ShellSave) {
    this.add(s.s, s.v, s.x, 99, s.z, s.k, s.r);
    const sh = this.list[this.list.length - 1];
    sh.y = floorHeight(s.x, s.z) + sh.rest;
    sh.settled = true;
    sh.mesh.position.y = sh.y;
  }

  update(dt: number) {
    for (const sh of this.list) {
      if (sh.settled) continue;
      sh.vy = Math.min(sh.vy + dt * 0.6, 0.45);
      sh.y -= sh.vy * dt;
      // tumble a little on the way down, then come to rest on its side
      sh.mesh.rotation.y += dt * 0.6;
      const fy = floorHeight(sh.x, sh.z) + sh.rest;
      if (sh.y <= fy) {
        sh.y = fy;
        sh.settled = true;
        sh.r = sh.mesh.rotation.y;
      }
      sh.mesh.position.y = sh.y;
    }
  }

  /** remove shells under a screen point; returns how many */
  scrub(px: number, py: number, radius: number, camera: Camera, w: number, h: number) {
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const sh = this.list[i];
      _v.set(sh.x, sh.y, sh.z).project(camera);
      const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
      const rr = radius + 18;
      if ((sx - px) ** 2 + (sy - py) ** 2 < rr * rr) {
        this.group.remove(sh.mesh);
        this.list.splice(i, 1);
        n++;
      }
    }
    return n;
  }

  toSave(): ShellSave[] {
    return this.list.map((sh) => ({ s: sh.s, v: sh.v, x: +sh.x.toFixed(2), z: +sh.z.toFixed(2), k: +sh.k.toFixed(3), r: +sh.r.toFixed(2) }));
  }

  clear() {
    for (const sh of this.list) this.group.remove(sh.mesh);
    this.list.length = 0;
  }
}
