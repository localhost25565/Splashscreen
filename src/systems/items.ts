// Places plants, decor and gear in the tank from saved state; provides obstacles & drag-to-move.
import { Box3, BoxGeometry, BufferGeometry, Camera, Color, Group, MathUtils, Mesh, MeshBasicMaterial, Plane, Quaternion, Raycaster, Vector2, Vector3 } from "three";
import { catalogById, TANK } from "../config";
import { decorGeometry, gearGeometry, plantGeometry } from "../models/items";
import { baskingLayout } from "../models/decor/baskingPlatform";
import type { BaskDeck, Obstacle } from "../entities/pets";
import { decorMat, plantMat } from "../scene/materials";
import { castShadows, floorHeight, surfaceWave } from "../scene/stage";
import type { GameState, ItemSave } from "../save";

const geoCache = new Map<string, BufferGeometry>();
function geometryFor(id: string) {
  const key = id === "basking" ? `${id}@${TANK.h}:${TANK.w}` : id; // the platform's height follows the tank
  let g = geoCache.get(key);
  if (!g) {
    const c = catalogById(id);
    g = c.kind === "plant" ? plantGeometry(id) : c.kind === "decor" ? decorGeometry(id) : gearGeometry(id);
    g.computeBoundingSphere();
    geoCache.set(key, g);
  }
  return g;
}

/** Fresh mesh for a catalog item (used by the tank and by shop thumbnails). */
export function meshFor(id: string) {
  const c = catalogById(id);
  return new Mesh(geometryFor(id), c.kind === "plant" ? plantMat : decorMat);
}

export const GEAR_SPOTS: Record<string, Vector3> = {
  filter: new Vector3(), heater: new Vector3(), chiller: new Vector3(), bubbler: new Vector3(), light: new Vector3(), feeder: new Vector3(),
};
/** where each piece of gear sits by default, from the current tank size (again whenever the gear is rebuilt, as the
 *  size can change without a reload) */
function placeGearSpots() {
  // the filter hooks over the rim (rim top = TANK.h + TANK.head + 0.35) and hangs down into the water
  GEAR_SPOTS.filter.set(TANK.w / 2 - 0.6, TANK.h + TANK.head + 0.2, -TANK.d / 2 + 0.3);
  GEAR_SPOTS.heater.set(-TANK.w / 2 + 0.35, TANK.sand + 0.05, -TANK.d / 2 + 0.3);
  GEAR_SPOTS.chiller.set(-TANK.w / 2 + 0.75, TANK.sand + 0.05, -TANK.d / 2 + 0.3);
  GEAR_SPOTS.bubbler.set(TANK.w / 2 - 1.6, 0, -TANK.d / 2 + 0.55);
  // hangs in the air gap above the water, clear of the surface and under the lid
  GEAR_SPOTS.light.set(0, TANK.h + 0.66, 0);
  GEAR_SPOTS.feeder.set(-TANK.w / 2 + 1.1, TANK.h + TANK.head + 0.3, -TANK.d / 2 + 0.45); // sits on the rim
}
placeGearSpots();

/** gear the Move tool can drag: `free` moves over the gravel, otherwise it slides left/right along the back */
const MOVABLE_GEAR: Record<string, { free: boolean }> = {
  filter: { free: false },
  heater: { free: false },
  chiller: { free: false },
  bubbler: { free: true },
  feeder: { free: false }, // slides along the rim
};

/** items turn in 45° steps: 8 directions, north to north-east and so on all the way round */
const ROT_STEPS = 8;
const ROT_STEP = (Math.PI * 2) / ROT_STEPS;

/** never drawn, only hit by the Move tool's ray */
const GRAB_MAT = new MeshBasicMaterial({ visible: false });

/** something the Move tool is dragging: a placed item, or a piece of gear (its saved spot) */
interface DragTarget {
  x: number;
  z: number;
  up?: boolean;
}

const _up = new Vector3(0, 1, 0);
const _n = new Vector3();
const _tilt = new Quaternion();

/** the Basking Platform hangs on the left (-1) or right (+1) end glass; this is where its origin sits */
const GLASS_X = (side: number) => side * (TANK.w / 2 - 0.05);
const glassSide = (x: number) => (x >= 0 ? 1 : -1);

export class ItemSystem {
  readonly group = new Group();
  readonly obstacles: Obstacle[] = [];
  private meshes = new Map<number, Mesh>();
  private gearMeshes = new Map<string, Mesh>();
  private ray = new Raycaster();

  constructor(private s: GameState) {
    this.rebuild();
  }

  /** take a gear mesh out of the scene and free its private grab-box geometry (the model geometry is shared) */
  private dropGear(m: Mesh) {
    m.removeFromParent();
    for (const c of m.children) if ((c as Mesh).material === GRAB_MAT) (c as Mesh).geometry.dispose();
  }

  rebuild() {
    for (const m of this.meshes.values()) m.removeFromParent();
    for (const m of this.gearMeshes.values()) this.dropGear(m);
    this.meshes.clear();
    this.gearMeshes.clear();
    for (const it of this.s.items) this.addMesh(it);
    this.rebuildGear();
    this.refreshObstacles();
  }

  /** where an item's mesh origin sits: on the gravel, or at the water line for floating plants */
  private baseY(it: ItemSave) {
    if (catalogById(it.id).floating || it.id === "basking") return TANK.h;
    return floorHeight(it.x, it.z) - 0.05 + (it.up ? 0.22 : 0);
  }

  private addMesh(it: ItemSave) {
    if (it.id === "basking") { const side = glassSide(it.x); it.x = GLASS_X(side); it.rot = side > 0 ? Math.PI : 0; } // hangs on an end glass, facing in
    const m = meshFor(it.id);
    m.position.set(it.x, this.baseY(it), it.z);
    m.rotation.order = "YXZ";
    m.rotation.y = it.rot;
    m.userData.uid = it.uid;
    m.userData.floating = !!catalogById(it.id).floating || it.id === "basking"; // both ride at the water line
    m.userData.glass = it.id === "basking"; // hangs on an end glass: it only slides along it
    this.poseUproot(it, m);
    this.applySize(it, m);
    castShadows(m);
    this.group.add(m);
    this.meshes.set(it.uid, m);
  }

  /** lay an uprooted plant over and lift it off the gravel; an upright one stands normally */
  private poseUproot(it: ItemSave, m: Mesh) {
    m.rotation.z = it.up ? 1.35 : 0;
    m.position.y = this.baseY(it);
  }

  /** A fish digs up the nearest standing plant within r of p. */
  uprootNear(p: Vector3, r: number): ItemSave | null {
    let best: ItemSave | null = null, bd = r * r;
    for (const it of this.s.items) {
      if (it.up || catalogById(it.id).kind !== "plant" || catalogById(it.id).floating) continue;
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
    placeGearSpots();
    for (const m of this.gearMeshes.values()) this.dropGear(m);
    this.gearMeshes.clear();
    const has = (g: string) => this.s.gear.includes(g);
    const lightId = has("light3") ? "light3" : has("light2") ? "light2" : has("light") ? "light" : null;
    this.lightFace = null;
    const filterId = has("filter3") ? "filter3" : has("filter2") ? "filter2" : has("filter1") ? "filter1" : null;
    const add = (key: string, geoId: string, spot: Vector3) => {
      const m = new Mesh(gearGeometry(geoId), decorMat);
      m.position.copy(spot);
      const moved = this.s.gearPos?.[key];
      if (moved && MOVABLE_GEAR[key]) {
        m.position.x = moved.x;
        if (MOVABLE_GEAR[key].free) m.position.z = moved.z;
        if (key === "bubbler") m.position.y = floorHeight(m.position.x, m.position.z) - 0.04;
      }
      m.userData.gear = key;
      if (MOVABLE_GEAR[key]) {
        // a wider invisible grab area, so thin parts (the bubbler's airline) are easy to pick up
        m.geometry.computeBoundingBox();
        const bb = m.geometry.boundingBox!, size = bb.getSize(new Vector3()), mid = bb.getCenter(new Vector3());
        const grab = new Mesh(new BoxGeometry(Math.max(size.x, 0.45), size.y, Math.max(size.z, 0.45)), GRAB_MAT);
        grab.position.copy(mid);
        m.add(grab);
      }
      castShadows(m);
      this.group.add(m);
      this.gearMeshes.set(key, m);
    };
    if (filterId) add("filter", filterId, GEAR_SPOTS.filter);
    if (lightId) {
      add("light", lightId, GEAR_SPOTS.light);
      // the bar is 5.6 wide: on a narrower tank it would poke into the side frame, so shrink it to fit
      this.gearMeshes.get("light")!.scale.x = Math.min(1, (TANK.w - 0.6) / 5.6);
      // a glowing face just under the bar that takes the light's colour. It is a hair smaller and lower than the
      // bar's strip so no faces share a plane (they flickered against each other when the view moved).
      const face = new Mesh(new BoxGeometry(5.28, 0.03, 0.28), new MeshBasicMaterial({ color: 0x2a3840, fog: false }));
      face.position.y = -0.185;
      this.gearMeshes.get("light")!.add(face);
      this.lightFace = face;
    }
    for (const g of ["heater", "chiller", "bubbler", "feeder"]) {
      if (this.s.gear.includes(g)) {
        const spot = GEAR_SPOTS[g].clone();
        if (g === "bubbler") spot.y = floorHeight(spot.x, spot.z) - 0.04;
        add(g, g, spot);
      }
    }
  }

  /** the rounded tops crawling pets can walk up onto (see surfaceAt) */
  private surface: { x: number; z: number; r: number; h: number; base: number }[] = [];

  refreshObstacles() {
    this.obstacles.length = 0;
    this.surface.length = 0;
    for (const it of this.s.items) {
      const c = catalogById(it.id);
      const parts = it.id === "basking" ? [] : c.parts ?? (c.kind === "decor" ? [{ x: 0, z: 0, r: c.radius ?? 0.4, h: c.height ?? 1 }] : []); // fish swim through grass & ferns
      if (!parts.length || (it.up && c.kind === "plant")) continue;
      const cs = Math.cos(it.rot), sn = Math.sin(it.rot);
      const base = floorHeight(it.x, it.z) - 0.05;
      parts.forEach((pt, i) => {
        // turn each part with the item (same convention as mesh.rotation.y)
        const x = it.x + pt.x * cs + pt.z * sn, z = it.z - pt.x * sn + pt.z * cs;
        if (pt.walk) this.surface.push({ x, z, r: pt.r, h: pt.h, base });
        if (c.soft) return;
        const o: Obstacle = { x, z, r: pt.r, h: pt.h, walk: pt.walk };
        const hw = c.hollow;
        if (hw && i === 0 && !it.up) {
          const dlx = Math.sin(hw.door), dlz = Math.cos(hw.door);
          o.hollow = {
            x: it.x + hw.cx * cs + hw.cz * sn,
            z: it.z - hw.cx * sn + hw.cz * cs,
            r: hw.r,
            h: hw.h,
            dx: dlx * cs + dlz * sn,
            dz: -dlx * sn + dlz * cs,
            w: hw.doorW,
            dh: hw.doorH,
          };
        }
        this.obstacles.push(o);
      });
    }
  }

  /** Height of the ground at (x, z): the gravel, or the top of a rock, log, chest... a snail can climb onto. */
  surfaceAt(x: number, z: number): number {
    let y = floorHeight(x, z);
    for (const s of this.surface) {
      const dx = x - s.x, dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= s.r * s.r) continue;
      const k = Math.min(1, (1 - Math.sqrt(d2) / s.r) / 0.5); // a rounded shoulder over the outer half of the radius
      y = Math.max(y, s.base + s.h * k * k * (3 - 2 * k));
    }
    return y;
  }

  /** Nearest plant to p (a resting spot among its leaves); writes it to `out`. */
  nearestPlant(p: Vector3, out: Vector3): boolean {
    let best: ItemSave | null = null, bd = 1e9;
    for (const it of this.s.items) {
      if (it.up || catalogById(it.id).kind !== "plant" || catalogById(it.id).floating) continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    out.set(best.x, floorHeight(best.x, best.z) + 0.6, best.z);
    return true;
  }

  /**
   * The nearest Basking Platform: writes the middle of its deck to `out` and, if asked, the way up for a walker
   * (world positions: the foot of the ramp underwater, points up the ramp, then the deck's edge).
   */
  baskingSpot(p: Vector3, out: Vector3, path?: Vector3[]): boolean {
    let best: ItemSave | null = null, bd = 1e9;
    for (const it of this.s.items) {
      if (it.id !== "basking") continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    const L = baskingLayout();
    const cs = Math.cos(best.rot), sn = Math.sin(best.rot); // out from the glass: +x on the left glass, -x on the right
    const at = (v: Vector3, lx: number, y: number) => v.set(best!.x + lx * cs, TANK.h + y, best!.z - lx * sn);
    at(out, L.deckL * 0.55, L.deckTop);
    if (path) {
      const pts: [number, number][] = [[L.footX, L.footY]];
      for (let k = 1; k <= 3; k++) pts.push([L.deckL + L.rampRun * (1 - k / 4), L.deckTop - L.rampDrop * (1 - k / 4)]); // up the ramp
      pts.push([L.deckL - 0.3, L.deckTop]);
      pts.forEach(([lx, y], i) => at((path[i] ??= new Vector3()), lx, y));
      path.length = pts.length;
    }
    return true;
  }

  /** The nearest Basking Platform's deck as pets see it (see BaskDeck); false when there is none. */
  baskingDeck(p: Vector3, out: BaskDeck): boolean {
    let best: ItemSave | null = null, bd = 1e9;
    for (const it of this.s.items) {
      if (it.id !== "basking") continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    const L = baskingLayout();
    out.x0 = best.x;
    out.z0 = best.z;
    out.dir = Math.cos(best.rot) >= 0 ? 1 : -1; // +1 on the left glass (out is +x), -1 on the right
    out.y = TANK.h + L.deckTop;
    out.len = L.deckL;
    out.hw = L.deckW / 2;
    return true;
  }

  private applySize(it: ItemSave, m: Mesh) {
    if (!catalogById(it.id).floating) return;
    const k = it.size ?? 1;
    m.scale.set(k, 1, k);
  }

  private floaters() {
    return this.s.items.filter((it) => catalogById(it.id).floating);
  }

  /** Floating plants ride the water: they bob with the rippling surface, tilt along the wave and drift a little with it. */
  updateFloaters(t: number) {
    for (const it of this.floaters()) {
      const m = this.meshes.get(it.uid);
      if (!m || this.dragging?.mesh === m) continue;
      const k = it.size ?? 1;
      const x = it.x + Math.sin(t * 0.6 + it.uid) * 0.05 * k, z = it.z + Math.cos(t * 0.5 + it.uid * 1.7) * 0.04 * k;
      const w = surfaceWave(x, z, t);
      m.position.set(x - w.dx * 0.8, TANK.h + w.h, z - w.dz * 0.8); // slides down each swell
      _tilt.setFromUnitVectors(_up, _n.set(-w.dx, 1, -w.dz).normalize());
      m.quaternion.setFromAxisAngle(_up, it.rot).premultiply(_tilt);
    }
  }

  /** how much of the surface floating plants cover (sum of raft sizes) */
  surfaceCover() {
    let c = 0;
    for (const it of this.floaters()) c += it.size ?? 1;
    return c;
  }

  /**
   * Duckweed grows: `rate` (0..1+) scales how fast. A raft that reaches full size buds a small new one nearby (while
   * there is room), and keeps swelling up to 1.6 when there isn't. Returns a new raft when one buds.
   */
  growFloaters(dt: number, rate: number, maxRafts: number, maxItems: number): ItemSave | null {
    let born: ItemSave | null = null;
    for (const it of this.floaters()) {
      const m = this.meshes.get(it.uid);
      if (!m) continue;
      const size = it.size ?? 1;
      const next = Math.min(1.6, size + (dt / 360) * rate);
      if (next >= 1 && size < 1 && !born && this.floaters().length < maxRafts && this.s.items.length < maxItems) {
        // bud: parent shrinks back a bit, a small new raft appears beside it
        const a = Math.random() * Math.PI * 2;
        const nx = MathUtils.clamp(it.x + Math.cos(a) * 0.9, -TANK.w / 2 + 0.6, TANK.w / 2 - 0.6);
        const nz = MathUtils.clamp(it.z + Math.sin(a) * 0.7, -TANK.d / 2 + 0.5, TANK.d / 2 - 0.5);
        born = { uid: this.s.nextId++, id: it.id, x: +nx.toFixed(2), z: +nz.toFixed(2), rot: +(Math.random() * 6.28).toFixed(2), size: 0.35 };
        this.s.items.push(born);
        this.addMesh(born);
        it.size = 0.7;
      } else {
        it.size = next;
      }
      this.applySize(it, m);
    }
    return born;
  }

  /** a fish takes a bite out of the nearest raft within r of p; a raft that is eaten up disappears (returns true then) */
  nibbleFloater(p: Vector3, r: number): boolean {
    let best: ItemSave | null = null, bd = r * r;
    for (const it of this.floaters()) {
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    return this.shrinkRaft(best, 0.07);
  }

  /** skim rafts under a screen point with the brush; returns how many rafts it touched (and whether any vanished) */
  skim(px: number, py: number, radius: number, camera: Camera, w: number, h: number): { touched: number; removed: boolean; amount: number } {
    let touched = 0, removed = false, amount = 0;
    for (const it of [...this.floaters()]) {
      const m = this.meshes.get(it.uid);
      if (!m) continue;
      this.tmpV.copy(m.position).project(camera);
      const sx = (this.tmpV.x * 0.5 + 0.5) * w, sy = (-this.tmpV.y * 0.5 + 0.5) * h;
      const rr = radius + 40 * (it.size ?? 1);
      if ((sx - px) ** 2 + (sy - py) ** 2 < rr * rr) {
        touched++;
        amount += Math.min(0.1, (it.size ?? 1) - 0.1); // what actually comes off (a raft near the end gives less)
        if (this.shrinkRaft(it, 0.1)) removed = true;
      }
    }
    return { touched, removed, amount: Math.max(0, amount) };
  }

  private tmpV = new Vector3();

  private shrinkRaft(it: ItemSave, by: number): boolean {
    const next = (it.size ?? 1) - by;
    if (next < 0.2) {
      this.remove(it.uid);
      return true;
    }
    it.size = next;
    const m = this.meshes.get(it.uid);
    if (m) this.applySize(it, m);
    return false;
  }

  private lightFace: Mesh | null = null;
  private _lc = new Color();

  /** slide the light bar front/back so it hangs over the lamp's vertex (Lv 2 Position) */
  setLightBarZ(z: number) {
    const m = this.gearMeshes.get("light");
    if (m) m.position.z = GEAR_SPOTS.light.z + z;
  }

  /** the light bar's face: dark when off, glowing in the light's colour when on (brighter on High) */
  setLightGlow(color: number, k: number, power: number) {
    const f = this.lightFace;
    if (!f) return;
    const mat = f.material as MeshBasicMaterial;
    mat.color.setHex(0x2a3840).lerp(this._lc.setHex(color), k).multiplyScalar(0.65 + 0.35 * Math.min(1.4, power) * (k > 0 ? 1 : 0));
  }

  /** Nearest floating plant (duckweed); writes a spot just under it to `out`. */
  nearestFloater(p: Vector3, out: Vector3): boolean {
    let best: ItemSave | null = null, bd = 1e9;
    for (const it of this.s.items) {
      if (!catalogById(it.id).floating) continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    out.set(best.x, TANK.h - 0.35, best.z);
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
    if (id === "basking") { const side = Math.random() < 0.5 ? -1 : 1; it.x = GLASS_X(side); it.rot = side > 0 ? Math.PI : 0; it.z = +((Math.random() - 0.5) * (TANK.d - 1.8)).toFixed(2); }
    this.s.items.push(it);
    this.addMesh(it);
    this.refreshObstacles();
    return it;
  }

  // ---- drag to move (2D "Move" tool) ----
  private plane = new Plane(new Vector3(0, 0, 1), 0);
  private hit = new Vector3();
  dragging: {
    it: DragTarget;
    mesh: Mesh;
    offX: number;
    startZ: number;
    startY: number;
    ext: { x0: number; x1: number; z0: number; z1: number };
    /** gear: its key, and whether it may leave the back glass */
    gear?: { key: string; free: boolean };
  } | null = null;

  pick(ndc: Vector2, camera: Camera) {
    this.ray.setFromCamera(ndc, camera);
    const hits = this.ray.intersectObjects([...this.meshes.values()], false);
    if (!hits.length) return null;
    const uid = hits[0].object.userData.uid as number;
    const it = this.s.items.find((i) => i.uid === uid);
    if (!it) return null;
    return { it, mesh: this.meshes.get(uid)!, point: hits[0].point };
  }

  /** movable gear under the pointer (the light stays on the lid) */
  pickGear(ndc: Vector2, camera: Camera) {
    this.ray.setFromCamera(ndc, camera);
    const movable = [...this.gearMeshes.entries()].filter(([k]) => MOVABLE_GEAR[k]).map(([, m]) => m);
    const hits = this.ray.intersectObjects(movable, true);
    if (!hits.length) return null;
    const o = hits[0].object;
    const mesh = (o.userData.gear ? o : o.parent) as Mesh;
    return { key: mesh.userData.gear as string, mesh, point: hits[0].point, dist: hits[0].distance };
  }

  beginDrag(ndc: Vector2, camera: Camera, screenY: number) {
    const p = this.pick(ndc, camera);
    const g = this.pickGear(ndc, camera);
    // the nearer of a placed item and a piece of gear
    const useGear = g && (!p || g.dist < p.point.distanceTo(this.ray.ray.origin));
    if (!p && !useGear) return false;
    const mesh = useGear ? g.mesh : p!.mesh;
    let it: DragTarget;
    if (useGear) {
      this.s.gearPos ??= {};
      it = this.s.gearPos[g.key] ??= { x: mesh.position.x, z: mesh.position.z };
      it.x = mesh.position.x;
      it.z = mesh.position.z;
    } else it = p!.it;
    const point = useGear ? g.point : p!.point;
    this.plane.constant = -it.z;
    this.dragging = { it, mesh, offX: it.x - point.x, startZ: it.z, startY: screenY, ext: this.extents(mesh), gear: useGear ? { key: g.key, free: MOVABLE_GEAR[g.key].free } : undefined };
    return true;
  }

  /** real model extents relative to its origin, so wide decor never pokes through the glass */
  private extents(mesh: Mesh) {
    const box = new Box3().setFromObject(mesh);
    return { x0: box.min.x - mesh.position.x, x1: box.max.x - mesh.position.x, z0: box.min.z - mesh.position.z, z1: box.max.z - mesh.position.z };
  }

  drag(ndc: Vector2, camera: Camera, screenY: number) {
    const d = this.dragging;
    if (!d) return;
    this.ray.setFromCamera(ndc, camera);
    if (!this.ray.ray.intersectPlane(this.plane, this.hit)) return;
    const e = d.ext;
    const pad = 0.04;
    if (d.mesh.userData.glass) {
      // the platform stays on an end glass: dragging to the other half of the tank moves it over to the other glass
      const side = glassSide(this.hit.x);
      d.it.x = GLASS_X(side);
      const rot = side > 0 ? Math.PI : 0;
      (d.it as ItemSave).rot = rot;
      d.mesh.rotation.y = rot;
      d.it.z = MathUtils.clamp(d.startZ + (screenY - d.startY) * 0.012, -TANK.d / 2 + 0.6, TANK.d / 2 - 0.6);
      d.mesh.position.set(d.it.x, TANK.h, d.it.z);
      return;
    }
    d.it.x = MathUtils.clamp(this.hit.x + d.offX, -TANK.w / 2 - e.x0 + pad, TANK.w / 2 - e.x1 - pad);
    if (d.gear && !d.gear.free) {
      // filter, heater, chiller and feeder stay on the back glass / rim: they only slide sideways
      d.mesh.position.x = d.it.x;
      return;
    }
    // dragging up pushes the item toward the back, down brings it forward
    d.it.z = MathUtils.clamp(d.startZ + (screenY - d.startY) * 0.012, -TANK.d / 2 - e.z0 + pad, TANK.d / 2 - e.z1 - pad);
    if (d.gear) d.mesh.position.set(d.it.x, floorHeight(d.it.x, d.it.z) - 0.04, d.it.z); // the bubbler stone
    else d.mesh.position.set(d.it.x, d.mesh.userData.floating ? TANK.h : floorHeight(d.it.x, d.it.z) - 0.05 + (d.it.up ? 0.22 : 0), d.it.z);
  }

  endDrag() {
    if (!this.dragging) return;
    const it = this.dragging.it;
    it.x = +it.x.toFixed(2);
    it.z = +it.z.toFixed(2);
    this.dragging = null;
    this.refreshObstacles();
  }

  /** Turn a placed item by whole 45° steps (+1 = clockwise seen from above), snapping to the 8 compass directions. */
  rotate(it: ItemSave, steps: number) {
    const m = this.meshes.get(it.uid);
    if (!m || it.id === "basking") return; // it can't turn: it hangs on an end glass
    const n = ((Math.round(it.rot / ROT_STEP) - steps) % ROT_STEPS + ROT_STEPS) % ROT_STEPS;
    it.rot = +(n * ROT_STEP).toFixed(4);
    m.rotation.y = it.rot;
    // a wide piece turned side-on must not poke through the glass
    const box = new Box3().setFromObject(m);
    const pad = 0.04;
    const x0 = box.min.x - m.position.x, x1 = box.max.x - m.position.x;
    const z0 = box.min.z - m.position.z, z1 = box.max.z - m.position.z;
    it.x = +MathUtils.clamp(it.x, -TANK.w / 2 - x0 + pad, TANK.w / 2 - x1 - pad).toFixed(2);
    it.z = +MathUtils.clamp(it.z, -TANK.d / 2 - z0 + pad, TANK.d / 2 - z1 - pad).toFixed(2);
    m.position.set(it.x, this.baseY(it), it.z);
    this.refreshObstacles();
  }

  /** where a placed item stands (its mesh position), or null */
  posOf(it: ItemSave) {
    return this.meshes.get(it.uid)?.position ?? null;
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

  /** world position of the auto feeder (or null) */
  feederPos() {
    return this.gearMeshes.get("feeder")?.position ?? null;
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
