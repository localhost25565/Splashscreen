// Places plants, decor and gear in the tank from saved state; provides obstacles & drag-to-move.
import * as THREE from "three";
import { catalogById, TANK } from "../config";
import { decorGeometry, gearGeometry, plantGeometry } from "../models/items";
import type { Obstacle } from "../entities/fish";
import { decorMat, plantMat } from "../scene/materials";
import { floorHeight } from "../scene/stage";
import type { GameState, ItemSave } from "../save";

const geoCache = new Map<string, THREE.BufferGeometry>();
function geometryFor(id: string) {
  let g = geoCache.get(id);
  if (!g) {
    const c = catalogById(id);
    g = c.kind === "plant" ? plantGeometry(id) : c.kind === "decor" ? decorGeometry(id) : gearGeometry(id);
    g.computeBoundingSphere();
    geoCache.set(id, g);
  }
  return g;
}

/** Fresh mesh for a catalog item (used by the tank and by shop thumbnails). */
export function meshFor(id: string) {
  const c = catalogById(id);
  return new THREE.Mesh(geometryFor(id), c.kind === "plant" ? plantMat : decorMat);
}

export const GEAR_SPOTS: Record<string, THREE.Vector3> = {
  filter: new THREE.Vector3(TANK.w / 2 - 0.6, TANK.h + 0.05, -TANK.d / 2 + 0.3),
  heater: new THREE.Vector3(-TANK.w / 2 + 0.35, TANK.sand + 0.05, -TANK.d / 2 + 0.3),
  chiller: new THREE.Vector3(-TANK.w / 2 + 0.75, TANK.sand + 0.05, -TANK.d / 2 + 0.3),
  bubbler: new THREE.Vector3(TANK.w / 2 - 1.6, 0, -TANK.d / 2 + 0.55),
  light: new THREE.Vector3(0, TANK.h + 0.14, 0),
};

export class ItemSystem {
  readonly group = new THREE.Group();
  readonly obstacles: Obstacle[] = [];
  private meshes = new Map<number, THREE.Mesh>();
  private gearMeshes = new Map<string, THREE.Mesh>();
  private ray = new THREE.Raycaster();

  constructor(private s: GameState) {
    this.rebuild();
  }

  rebuild() {
    for (const m of this.meshes.values()) m.removeFromParent();
    for (const m of this.gearMeshes.values()) m.removeFromParent();
    this.meshes.clear();
    this.gearMeshes.clear();
    for (const it of this.s.items) this.addMesh(it);
    this.rebuildGear();
    this.refreshObstacles();
  }

  private addMesh(it: ItemSave) {
    const m = meshFor(it.id);
    m.position.set(it.x, floorHeight(it.x, it.z) - 0.05, it.z);
    m.rotation.order = "YXZ";
    m.rotation.y = it.rot;
    m.userData.uid = it.uid;
    this.poseUproot(it, m);
    this.group.add(m);
    this.meshes.set(it.uid, m);
  }

  /** lay an uprooted plant over and lift it off the gravel; an upright one stands normally */
  private poseUproot(it: ItemSave, m: THREE.Mesh) {
    m.rotation.z = it.up ? 1.35 : 0;
    m.position.y = floorHeight(it.x, it.z) - 0.05 + (it.up ? 0.22 : 0);
  }

  /** A fish digs up the nearest standing plant within r of p. */
  uprootNear(p: THREE.Vector3, r: number): ItemSave | null {
    let best: ItemSave | null = null, bd = r * r;
    for (const it of this.s.items) {
      if (it.up || catalogById(it.id).kind !== "plant") continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return null;
    best.up = true;
    this.poseUproot(best, this.meshes.get(best.uid)!);
    return best;
  }

  replant(it: ItemSave) {
    it.up = false;
    this.poseUproot(it, this.meshes.get(it.uid)!);
  }

  rebuildGear() {
    for (const m of this.gearMeshes.values()) m.removeFromParent();
    this.gearMeshes.clear();
    const has = (g: string) => this.s.gear.includes(g);
    const filterId = has("filter3") ? "filter3" : has("filter2") ? "filter2" : has("filter1") ? "filter1" : null;
    const add = (key: string, geoId: string, spot: THREE.Vector3) => {
      const m = new THREE.Mesh(gearGeometry(geoId), decorMat);
      m.position.copy(spot);
      this.group.add(m);
      this.gearMeshes.set(key, m);
    };
    if (filterId) add("filter", filterId, GEAR_SPOTS.filter);
    for (const g of ["heater", "chiller", "bubbler", "light"]) {
      if (this.s.gear.includes(g)) {
        const spot = GEAR_SPOTS[g].clone();
        if (g === "bubbler") spot.y = floorHeight(spot.x, spot.z) - 0.04;
        add(g, g, spot);
      }
    }
  }

  refreshObstacles() {
    this.obstacles.length = 0;
    for (const it of this.s.items) {
      const c = catalogById(it.id);
      if (c.kind !== "decor" && c.id !== "sword") continue; // fish swim through grass & ferns
      this.obstacles.push({ x: it.x, z: it.z, r: c.radius ?? 0.4, h: c.height ?? 1 });
    }
  }

  /** Nearest plant to p (a resting spot among its leaves); writes it to `out`. */
  nearestPlant(p: THREE.Vector3, out: THREE.Vector3): boolean {
    let best: ItemSave | null = null, bd = 1e9;
    for (const it of this.s.items) {
      if (it.up || catalogById(it.id).kind !== "plant") continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    out.set(best.x, floorHeight(best.x, best.z) + 0.6, best.z);
    return true;
  }

  /** Find a free floor spot for a new item. */
  freeSpot(radius: number): { x: number; z: number } {
    let best = { x: 0, z: 0 }, bestScore = -1;
    for (let k = 0; k < 40; k++) {
      const x = (Math.random() - 0.5) * (TANK.w - 1.2);
      const z = -TANK.d / 2 + 0.6 + Math.random() * (TANK.d * 0.6);
      let minD = 99;
      for (const it of this.s.items) minD = Math.min(minD, Math.hypot(it.x - x, it.z - z) - (catalogById(it.id).radius ?? 0.4));
      if (minD - radius > bestScore) {
        bestScore = minD - radius;
        best = { x, z };
      }
    }
    return best;
  }

  add(id: string) {
    const c = catalogById(id);
    const spot = this.freeSpot(c.radius ?? 0.4);
    const it: ItemSave = { uid: this.s.nextId++, id, x: +spot.x.toFixed(2), z: +spot.z.toFixed(2), rot: +(Math.random() * 6.28).toFixed(2) };
    this.s.items.push(it);
    this.addMesh(it);
    this.refreshObstacles();
    return it;
  }

  // ---- drag to move (2D "Move" tool) ----
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private hit = new THREE.Vector3();
  dragging: { it: ItemSave; mesh: THREE.Mesh; offX: number; startZ: number; startY: number; ext: { x0: number; x1: number; z0: number; z1: number } } | null = null;

  pick(ndc: THREE.Vector2, camera: THREE.Camera) {
    this.ray.setFromCamera(ndc, camera);
    const hits = this.ray.intersectObjects([...this.meshes.values()], false);
    if (!hits.length) return null;
    const uid = hits[0].object.userData.uid as number;
    const it = this.s.items.find((i) => i.uid === uid);
    if (!it) return null;
    return { it, mesh: this.meshes.get(uid)!, point: hits[0].point };
  }

  beginDrag(ndc: THREE.Vector2, camera: THREE.Camera, screenY: number) {
    const p = this.pick(ndc, camera);
    if (!p) return false;
    this.plane.constant = -p.it.z;
    // real model extents relative to its origin, so wide decor never pokes through the glass
    const box = new THREE.Box3().setFromObject(p.mesh);
    const ext = { x0: box.min.x - p.mesh.position.x, x1: box.max.x - p.mesh.position.x, z0: box.min.z - p.mesh.position.z, z1: box.max.z - p.mesh.position.z };
    this.dragging = { it: p.it, mesh: p.mesh, offX: p.it.x - p.point.x, startZ: p.it.z, startY: screenY, ext };
    return true;
  }

  drag(ndc: THREE.Vector2, camera: THREE.Camera, screenY: number) {
    const d = this.dragging;
    if (!d) return;
    this.ray.setFromCamera(ndc, camera);
    if (!this.ray.ray.intersectPlane(this.plane, this.hit)) return;
    const e = d.ext;
    const pad = 0.04;
    d.it.x = THREE.MathUtils.clamp(this.hit.x + d.offX, -TANK.w / 2 - e.x0 + pad, TANK.w / 2 - e.x1 - pad);
    // dragging up pushes the item toward the back, down brings it forward
    d.it.z = THREE.MathUtils.clamp(d.startZ + (screenY - d.startY) * 0.012, -TANK.d / 2 - e.z0 + pad, TANK.d / 2 - e.z1 - pad);
    d.mesh.position.set(d.it.x, floorHeight(d.it.x, d.it.z) - 0.05 + (d.it.up ? 0.22 : 0), d.it.z);
  }

  endDrag() {
    if (!this.dragging) return;
    const it = this.dragging.it;
    it.x = +it.x.toFixed(2);
    it.z = +it.z.toFixed(2);
    this.dragging = null;
    this.refreshObstacles();
  }

  /** Remove a placed item (returns it) */
  remove(uid: number) {
    const i = this.s.items.findIndex((x) => x.uid === uid);
    if (i < 0) return;
    this.s.items.splice(i, 1);
    this.meshes.get(uid)?.removeFromParent();
    this.meshes.delete(uid);
    this.refreshObstacles();
  }

  /** world position of the bubbler stone (or null) */
  bubblerPos() {
    return this.gearMeshes.get("bubbler")?.position ?? null;
  }
  /** world position of the filter, or null before one is bought */
  filterPos() {
    return this.gearMeshes.get("filter")?.position ?? null;
  }
  gearMesh(id: string) {
    return this.gearMeshes.get(id);
  }
}
